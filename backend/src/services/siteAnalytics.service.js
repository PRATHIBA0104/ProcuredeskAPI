const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const Organization = require('../models/Organization');
const M = require('../models/Cms');
const { AnalyticsEvent, Feedback, ErrorLog } = require('../models/Analytics');

// Reports group days in this time zone, so "today" matches the clock of the people reading them.
const REPORT_TZ = process.env.REPORT_TIMEZONE || 'Asia/Calcutta';
const BOT = /bot|crawl|spider|slurp|headless|preview|monitor|uptime|lighthouse/i;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: REPORT_TZ }); // YYYY-MM-DD

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').slice(0, 80);
  } catch {
    return '';
  }
}

// ---------- Collecting ----------
async function track(body, userAgent) {
  if (BOT.test(userAgent || '')) return { recorded: false };
  const source = (body.utmSource || '').toLowerCase() || hostOf(body.referrer) || 'direct';
  await AnalyticsEvent.create({ type: body.type, visitorId: body.visitorId, path: body.path || '/', source });
  return { recorded: true };
}

async function createFeedback(body) {
  if (body.website) return; // honeypot
  await Feedback.create({ rating: body.rating, comment: body.comment || '', email: body.email || '', page: body.page || '' });
}

async function logError(source, message, route, status) {
  try {
    await ErrorLog.create({ source, message: String(message || 'Unknown error').slice(0, 300), route: String(route || '').slice(0, 200), status });
  } catch {
    /* logging must never break a request */
  }
}

// ---------- Feedback inbox ----------
async function listFeedback(query) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.$or = ['comment', 'email', 'page'].map((f) => ({ [f]: new RegExp(escapeRegex(query.search), 'i') }));
  const p = Math.max(1, query.page || 1);
  const [data, total, unread, avg] = await Promise.all([
    Feedback.find(filter).sort({ createdAt: -1 }).skip((p - 1) * query.limit).limit(query.limit).lean(),
    Feedback.countDocuments(filter),
    Feedback.countDocuments({ status: 'new' }),
    Feedback.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
  ]);
  return { data, pagination: { page: p, limit: query.limit, total, pages: Math.ceil(total / query.limit) }, unread, average: avg[0] ? Math.round(avg[0].avg * 10) / 10 : null, count: avg[0]?.n || 0 };
}
async function setFeedbackStatus(id, status) {
  const doc = await Feedback.findByIdAndUpdate(id, { status }, { new: true });
  if (!doc) throw new AppError('Not found', 404);
  return doc;
}
async function deleteFeedback(id) {
  const doc = await Feedback.findByIdAndDelete(id);
  if (!doc) throw new AppError('Not found', 404);
}

// ---------- Reports ----------
const byDay = (Model, extra = {}, since) =>
  Model.aggregate([
    { $match: { createdAt: { $gte: since }, ...extra } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TZ } }, n: { $sum: 1 } } },
  ]);

async function report(days) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const keys = Array.from({ length: days }, (_, i) => dayKey(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000));

  const [views, topPages, firstTouch, signedUp, orgs, enquiries, applications, feedbackDays, feedbackAvg, recentErrors, errors24h] = await Promise.all([
    // visitors and page views per day
    AnalyticsEvent.aggregate([
      { $match: { type: 'pageview', createdAt: { $gte: since } } },
      { $group: { _id: { d: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: REPORT_TZ } }, v: '$visitorId' }, n: { $sum: 1 } } },
      { $group: { _id: '$_id.d', visitors: { $sum: 1 }, pageviews: { $sum: '$n' } } },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { type: 'pageview', createdAt: { $gte: since } } },
      { $group: { _id: '$path', views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 10 },
    ]),
    // where each visitor came from the first time we saw them in this period
    AnalyticsEvent.aggregate([
      { $match: { type: 'pageview', createdAt: { $gte: since } } },
      { $sort: { createdAt: 1 } },
      { $group: { _id: '$visitorId', source: { $first: '$source' } } },
      { $limit: 50000 },
    ]),
    AnalyticsEvent.distinct('visitorId', { type: 'signup', createdAt: { $gte: since } }),
    byDay(Organization, {}, since),
    byDay(M.Enquiry, {}, since),
    byDay(M.Application, {}, since),
    byDay(Feedback, {}, since),
    Feedback.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
    ErrorLog.find({}).sort({ createdAt: -1 }).limit(20).lean(),
    ErrorLog.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
  ]);

  const map = (rows, f = (r) => r.n) => Object.fromEntries(rows.map((r) => [r._id, f(r)]));
  const v = Object.fromEntries(views.map((r) => [r._id, r]));
  const o = map(orgs), e = map(enquiries), a = map(applications), fb = map(feedbackDays);
  const daily = keys.map((date) => ({
    date,
    visitors: v[date]?.visitors || 0,
    pageviews: v[date]?.pageviews || 0,
    registrations: o[date] || 0,
    enquiries: e[date] || 0,
    applications: a[date] || 0,
    feedback: fb[date] || 0,
  }));

  // Sources and conversion
  const signed = new Set(signedUp);
  const sourceMap = {};
  for (const f of firstTouch) {
    const s = (sourceMap[f.source] ||= { source: f.source, visitors: 0, signups: 0 });
    s.visitors += 1;
    if (signed.has(f._id)) s.signups += 1;
  }
  const sources = Object.values(sourceMap).sort((x, y) => y.visitors - x.visitors).slice(0, 10).map((s) => ({ ...s, rate: s.visitors ? Math.round((s.signups / s.visitors) * 1000) / 10 : 0 }));
  const visitors = firstTouch.length;
  const visitorsWhoSignedUp = firstTouch.filter((f) => signed.has(f._id)).length;

  const sum = (k) => daily.reduce((t, d) => t + d[k], 0);
  return {
    days,
    timezone: REPORT_TZ,
    totals: {
      visitors,
      pageviews: sum('pageviews'),
      registrations: sum('registrations'),
      enquiries: sum('enquiries'),
      applications: sum('applications'),
      feedback: feedbackAvg[0]?.n || 0,
      averageRating: feedbackAvg[0] ? Math.round(feedbackAvg[0].avg * 10) / 10 : null,
      errorsLast24h: errors24h,
    },
    conversion: { visitors, signedUp: visitorsWhoSignedUp, rate: visitors ? Math.round((visitorsWhoSignedUp / visitors) * 1000) / 10 : 0 },
    daily,
    topPages: topPages.map((p) => ({ path: p._id, views: p.views })),
    sources,
    errors: recentErrors,
    health: { api: 'up', database: mongoose.connection.readyState === 1 ? 'up' : 'down', uptimeSeconds: Math.round(process.uptime()) },
  };
}

module.exports = { track, createFeedback, logError, listFeedback, setFeedbackStatus, deleteFeedback, report };
