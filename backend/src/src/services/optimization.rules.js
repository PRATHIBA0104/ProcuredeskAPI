// Pure function (no database): savings opportunities found by simple, explainable rules.
//
// IMPORTANT: the percentages below are rules of thumb for sizing an opportunity, NOT promises or
// market data. Every figure is labelled an estimate in the UI. Real savings are tracked separately,
// from approved negotiations (see negotiation.savings.js).
const { effectiveStatus, daysUntil, noticeDeadline } = require('./contractStatus');

const RULES = {
  consolidationRate: 0.1, // volume discount when spend with one vendor replaces spend with several
  renewalRate: 0.08, // typical gap between a renewal price and a renegotiated one
  seatReviewRate: 0.1, // unused seats or usage in per-seat and usage-based contracts
  renewalWindowDays: 60, // how early a renewal should be reviewed
  seatReviewMinAnnual: 500000, // below this, a review is not worth the effort
  advanceMinAnnual: 500000,
  concentrationShare: 40, // % of in-force annual spend with a single vendor
};
const OPEN_NEGOTIATION = ['draft', 'in_progress', 'agreed'];
const round2 = (n) => Math.round(n * 100) / 100;

function findOpportunities({ vendors, contracts, negotiations = [] }, now = new Date()) {
  const vendorById = new Map(vendors.map((v) => [String(v._id), v]));
  const inForce = contracts.filter((c) => ['active', 'expiring'].includes(effectiveStatus(c, now)));
  const underNegotiation = new Set(negotiations.filter((n) => OPEN_NEGOTIATION.includes(n.status) && n.contractId).map((n) => String(n.contractId)));
  const vendorName = (c) => vendorById.get(String(c.vendorId))?.name || 'Unknown vendor';
  const opportunities = [];

  // 1. Several vendors in one category: consolidate onto one.
  const byCategory = new Map();
  for (const c of inForce) {
    const v = vendorById.get(String(c.vendorId));
    if (!v) continue;
    const cat = byCategory.get(v.category) || new Map();
    const row = cat.get(String(v._id)) || { vendor: v, annual: 0 };
    row.annual += c.annualValue || 0;
    cat.set(String(v._id), row);
    byCategory.set(v.category, cat);
  }
  for (const [category, vendorsInCat] of byCategory) {
    if (vendorsInCat.size < 2) continue;
    const rows = [...vendorsInCat.values()].sort((a, b) => b.annual - a.annual);
    const moved = rows.slice(1).reduce((s, r) => s + r.annual, 0);
    opportunities.push({
      id: `consolidate:${category}`,
      rule: 'consolidate_vendors',
      title: `Consolidate ${category.replace(/_/g, ' ')} vendors`,
      detail: `You pay ${rows.length} vendors in this category (${rows.map((r) => r.vendor.name).join(', ')}).`,
      recommendation: `Ask ${rows[0].vendor.name}, your largest ${category.replace(/_/g, ' ')} vendor, to quote for the combined volume, and compare with keeping the others.`,
      estimatedSaving: round2(moved * RULES.consolidationRate),
      vendorId: rows[0].vendor._id,
      link: '/vendors',
    });
  }

  for (const c of inForce) {
    const annual = c.annualValue || 0;
    const toDeadline = daysUntil(noticeDeadline(c), now);

    // 2. A renewal is coming and nobody is negotiating it.
    if (toDeadline >= 0 && toDeadline <= RULES.renewalWindowDays && annual > 0 && !underNegotiation.has(String(c._id))) {
      opportunities.push({
        id: `renegotiate:${c._id}`,
        rule: 'renegotiate_before_renewal',
        title: `Renegotiate before renewal: ${c.title}`,
        detail: `${vendorName(c)} contract; the notice deadline is in ${toDeadline} day${toDeadline === 1 ? '' : 's'} and no negotiation is open.`,
        recommendation: 'Open a negotiation now, set a target price and get a competing quote before the deadline.',
        estimatedSaving: round2(annual * RULES.renewalRate),
        contractId: c._id,
        vendorId: c.vendorId,
        link: `/contracts/${c._id}`,
      });
    }

    // 3. Per-seat or usage pricing that has not been reviewed.
    if (['per_seat', 'usage_based'].includes(c.pricingModel) && annual >= RULES.seatReviewMinAnnual) {
      opportunities.push({
        id: `usage:${c._id}`,
        rule: 'review_usage',
        title: `Check unused ${c.pricingModel === 'per_seat' ? 'seats' : 'usage'}: ${c.title}`,
        detail: `${vendorName(c)} charges ${c.pricingModel === 'per_seat' ? 'per seat' : 'by usage'}, so paying for what is not used costs money every month.`,
        recommendation: 'Compare what you pay for with what is actually used, and reduce the plan at the next renewal.',
        estimatedSaving: round2(annual * RULES.seatReviewRate),
        contractId: c._id,
        vendorId: c.vendorId,
        link: `/contracts/${c._id}`,
      });
    }

    // 4. Paying in advance ties up cash. No saving is estimated: the benefit is cash flow.
    if (c.paymentTerms === 'advance' && annual >= RULES.advanceMinAnnual) {
      opportunities.push({
        id: `terms:${c._id}`,
        rule: 'improve_payment_terms',
        title: `Move away from advance payment: ${c.title}`,
        detail: `${vendorName(c)} is paid in advance, so cash leaves before the service is delivered.`,
        recommendation: 'Ask for net 30 or net 45 terms, or quarterly billing, at the next negotiation.',
        estimatedSaving: null,
        contractId: c._id,
        vendorId: c.vendorId,
        link: `/contracts/${c._id}`,
      });
    }
  }

  // 5. Too much spend with one vendor is a risk, not a saving.
  const total = inForce.reduce((s, c) => s + (c.annualValue || 0), 0);
  if (total > 0) {
    const perVendor = new Map();
    for (const c of inForce) perVendor.set(String(c.vendorId), (perVendor.get(String(c.vendorId)) || 0) + (c.annualValue || 0));
    if (perVendor.size >= 2) {
      const [topId, topAmount] = [...perVendor.entries()].sort((a, b) => b[1] - a[1])[0];
      const share = (topAmount / total) * 100;
      if (share >= RULES.concentrationShare) {
        const v = vendorById.get(topId);
        opportunities.push({
          id: `concentration:${topId}`,
          rule: 'vendor_concentration',
          title: `High dependence on ${v ? v.name : 'one vendor'}`,
          detail: `${Math.round(share)}% of your in-force annual spend is with this vendor.`,
          recommendation: 'Qualify a second supplier so that you keep negotiating leverage and are not exposed to one vendor.',
          estimatedSaving: null,
          vendorId: topId,
          link: `/vendors/${topId}`,
        });
      }
    }
  }

  opportunities.sort((a, b) => (b.estimatedSaving || 0) - (a.estimatedSaving || 0));
  return opportunities;
}

// Original vs proposed, per negotiation, for the comparison table.
function compareNegotiations({ vendors, negotiations }) {
  const vendorById = new Map(vendors.map((v) => [String(v._id), v]));
  return negotiations
    .filter((n) => ['in_progress', 'agreed', 'approved'].includes(n.status))
    .map((n) => {
      const lastVendor = [...(n.offers || [])].reverse().find((o) => o.party === 'vendor');
      const proposed = n.finalValue != null ? n.finalValue : lastVendor ? lastVendor.amount : null;
      return {
        _id: n._id,
        title: n.title,
        vendorName: vendorById.get(String(n.vendorId))?.name || 'Unknown vendor',
        status: n.status,
        original: n.baselineValue,
        proposed,
        saving: proposed != null ? round2(n.baselineValue - proposed) : null,
        percent: proposed != null && n.baselineValue > 0 ? round2(((n.baselineValue - proposed) / n.baselineValue) * 100) : null,
      };
    })
    .sort((a, b) => (b.saving || 0) - (a.saving || 0));
}

module.exports = { findOpportunities, compareNegotiations, RULES };
