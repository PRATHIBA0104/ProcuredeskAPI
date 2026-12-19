const Vendor = require('../models/Vendor');
const Contract = require('../models/Contract');
const Negotiation = require('../models/Negotiation');
const PurchaseOrder = require('../models/PurchaseOrder');
const { computeSpend } = require('./spend.compute');
const { findOpportunities, compareNegotiations, RULES } = require('./optimization.rules');
const { summarizeSavings, computeSavings } = require('./negotiation.savings');
const { buildReport, toCsv } = require('./reports.build');

// Every query is scoped to the caller's organization. Data is read once and calculated in memory,
// the same approach as the dashboard (see docs/FUTURE_SCOPE.md for scaling notes).
async function load(organizationId) {
  const [vendors, contracts, negotiations, purchaseOrders] = await Promise.all([
    Vendor.find({ organizationId }).lean(),
    Contract.find({ organizationId }).select('-documents').lean(),
    Negotiation.find({ organizationId }).lean(),
    PurchaseOrder.find({ organizationId }).lean(),
  ]);
  return { vendors, contracts, negotiations, purchaseOrders };
}

async function getSpend(organizationId, year) {
  return computeSpend(await load(organizationId), year);
}

async function getOptimization(organizationId, now = new Date()) {
  const data = await load(organizationId);
  const opportunities = findOpportunities(data, now);
  const approved = data.negotiations.filter((n) => n.status === 'approved');
  const vendorName = (id) => data.vendors.find((v) => String(v._id) === String(id))?.name || 'Unknown vendor';
  return {
    opportunities,
    estimatedSaving: Math.round(opportunities.reduce((s, o) => s + (o.estimatedSaving || 0), 0) * 100) / 100,
    comparison: compareNegotiations(data),
    savings: summarizeSavings(data.negotiations),
    realisedItems: approved.map((n) => ({ _id: n._id, title: n.title, vendorName: vendorName(n.vendorId), realised: computeSavings(n).realised, decidedAt: n.decision?.at })),
    assumptions: {
      consolidationPercent: RULES.consolidationRate * 100,
      renewalPercent: RULES.renewalRate * 100,
      seatReviewPercent: RULES.seatReviewRate * 100,
    },
  };
}

async function getReport(organizationId, type, { year, format }, now = new Date()) {
  const data = await load(organizationId);
  const report = buildReport(type, { ...data, year }, now);
  if (format === 'csv') return { csv: toCsv(report.columns, report.rows) };
  return { ...report, generatedAt: now.toISOString() };
}

module.exports = { getSpend, getOptimization, getReport };
