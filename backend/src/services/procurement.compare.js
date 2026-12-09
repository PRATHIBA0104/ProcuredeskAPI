// Pure functions (no database) for quotation comparison and the request workflow.

const round2 = (n) => Math.round(n * 100) / 100;

// Ranks quotes from cheapest to dearest and adds what a buyer wants to see at a glance.
// quotes: [{ _id, vendorId, amount, deliveryDays?, validUntil? }]
function compareQuotes(quotes, estimatedCost, now = new Date()) {
  if (!quotes.length) return { rows: [], lowest: null, fastest: null, spread: 0 };

  const sorted = [...quotes].sort((a, b) => a.amount - b.amount);
  const lowest = sorted[0].amount;
  const highest = sorted[sorted.length - 1].amount;
  const withDelivery = quotes.filter((q) => q.deliveryDays != null);
  const fastestDays = withDelivery.length ? Math.min(...withDelivery.map((q) => q.deliveryDays)) : null;

  const rows = sorted.map((q, i) => ({
    ...q,
    rank: i + 1,
    isLowest: q.amount === lowest,
    isFastest: fastestDays != null && q.deliveryDays === fastestDays,
    vsLowest: round2(q.amount - lowest),
    vsEstimate: round2(q.amount - estimatedCost),
    withinBudget: q.amount <= estimatedCost,
    expired: Boolean(q.validUntil) && new Date(q.validUntil) < now,
  }));
  return { rows, lowest, fastest: fastestDays, spread: round2(highest - lowest) };
}

const TRANSITIONS = {
  draft: ['submitted', 'cancelled'],
  submitted: ['approved', 'rejected', 'cancelled'],
  approved: ['cancelled'], // "ordered" is reached only by creating the purchase order
  rejected: ['draft', 'cancelled'],
  ordered: [], // "closed" is reached only by receiving the purchase order
  closed: [],
  cancelled: [],
};
const APPROVER_ONLY = ['approved', 'rejected'];
const QUOTE_EDITABLE = ['draft', 'submitted', 'approved'];

module.exports = { compareQuotes, TRANSITIONS, APPROVER_ONLY, QUOTE_EDITABLE };
