// Pure functions (no database) for negotiation savings and the status workflow.
//
// All values are annual rupee amounts. Savings = what we pay today (baseline) minus what we would pay.
//   potential : baseline - target           (what we are aiming for)
//   proposed  : baseline - latest vendor offer, or baseline - agreed final value
//   realised  : baseline - final value, counted ONLY once a manager has approved the outcome

const OPEN_STATUSES = ['draft', 'in_progress', 'agreed']; // still in the pipeline

const round2 = (n) => Math.round(n * 100) / 100;

function latestVendorOffer(offers = []) {
  for (let i = offers.length - 1; i >= 0; i -= 1) if (offers[i].party === 'vendor') return offers[i];
  return null;
}

function computeSavings(n) {
  const baseline = Number(n.baselineValue) || 0;
  const potential = n.targetValue != null ? round2(baseline - n.targetValue) : 0;

  let proposed = 0;
  if (n.finalValue != null && ['agreed', 'approved'].includes(n.status)) {
    proposed = round2(baseline - n.finalValue);
  } else {
    const offer = latestVendorOffer(n.offers);
    if (offer) proposed = round2(baseline - offer.amount);
  }

  const realised = n.status === 'approved' && n.finalValue != null ? round2(baseline - n.finalValue) : 0;
  const pct = baseline > 0 ? round2((realised ? realised : proposed) / baseline * 100) : 0;
  return { potential, proposed, realised, percent: pct };
}

// Totals across negotiations. Cancelled and rejected ones count for nothing.
function summarizeSavings(negotiations) {
  const totals = { potential: 0, proposed: 0, realised: 0 };
  for (const n of negotiations) {
    const s = computeSavings(n);
    if (OPEN_STATUSES.includes(n.status)) totals.potential += s.potential;
    if (n.status === 'in_progress' || n.status === 'agreed') totals.proposed += s.proposed;
    if (n.status === 'approved') totals.realised += s.realised;
  }
  return { potential: round2(totals.potential), proposed: round2(totals.proposed), realised: round2(totals.realised) };
}

// Allowed status changes. Approving or rejecting an agreed outcome is limited to managers/admins in the service.
const TRANSITIONS = {
  draft: ['in_progress', 'cancelled'],
  in_progress: ['agreed', 'cancelled'],
  agreed: ['approved', 'rejected', 'in_progress'],
  approved: [],
  rejected: ['in_progress', 'cancelled'],
  cancelled: [],
};
const APPROVER_ONLY = ['approved', 'rejected'];

module.exports = { OPEN_STATUSES, TRANSITIONS, APPROVER_ONLY, latestVendorOffer, computeSavings, summarizeSavings, round2 };
