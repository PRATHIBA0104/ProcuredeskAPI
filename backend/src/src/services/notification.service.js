const Notification = require('../models/Notification');
const Contract = require('../models/Contract');
const AppError = require('../utils/AppError');
const { buildContractAlerts } = require('./notification.alerts');

const LIST_LIMIT = 50;
const SYNC_EVERY_MS = 5 * 60 * 1000;
// Without a background scheduler, alerts are checked when people use the app, at most every 5 minutes
// per organization (per server process). A scheduled job is future work (see docs/FUTURE_SCOPE.md).
const lastSync = new Map();

// Creates one notification for an event. Never throws: a notification problem must not break the real request.
async function notify(organizationId, { type, severity = 'info', title, message, link, dedupeKey }) {
  try {
    await Notification.updateOne(
      { organizationId, dedupeKey },
      { $setOnInsert: { organizationId, type, severity, title, message, link, dedupeKey, readBy: [], createdAt: new Date() } },
      { upsert: true }
    );
  } catch (err) {
    console.error('Failed to create notification:', err.message);
  }
}

async function syncContractAlerts(organizationId, { force = false, now = new Date() } = {}) {
  const key = String(organizationId);
  if (!force && now.getTime() - (lastSync.get(key) || 0) < SYNC_EVERY_MS) return;
  lastSync.set(key, now.getTime());

  const contracts = await Contract.find({ organizationId, status: 'active' })
    .select('title endDate noticePeriodDays autoRenew status')
    .lean();
  const alerts = buildContractAlerts(contracts, now);
  await Promise.all(alerts.map((a) => notify(organizationId, a)));
}

function present(n, userId) {
  const { readBy = [], ...rest } = n;
  return { ...rest, read: readBy.some((id) => String(id) === String(userId)) };
}

async function list(user) {
  await syncContractAlerts(user.organizationId);
  const rows = await Notification.find({ organizationId: user.organizationId }).sort({ createdAt: -1, _id: -1 }).limit(LIST_LIMIT).lean();
  const items = rows.map((n) => present(n, user._id));
  return { items, unreadCount: items.filter((n) => !n.read).length };
}

async function unreadCount(user) {
  await syncContractAlerts(user.organizationId);
  const rows = await Notification.find({ organizationId: user.organizationId }).select('readBy').limit(200).lean();
  return rows.filter((n) => !(n.readBy || []).some((id) => String(id) === String(user._id))).length;
}

async function markRead(user, id) {
  const res = await Notification.updateOne({ _id: id, organizationId: user.organizationId }, { $addToSet: { readBy: user._id } });
  if (!res.matchedCount) throw new AppError('Notification not found', 404);
}

async function markAllRead(user) {
  await Notification.updateMany({ organizationId: user.organizationId }, { $addToSet: { readBy: user._id } });
}

module.exports = { notify, syncContractAlerts, list, unreadCount, markRead, markAllRead };
