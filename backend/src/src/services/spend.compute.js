// Pure function (no database): spend by month, vendor, contract and category for one calendar year,
// compared with the year before.
//
// HOW SPEND IS MEASURED (stated plainly, because it is an assumption, not an accounting ledger):
//  - Contract spend: each contract's annual value is spread evenly over the days it runs
//    (annualValue / 365 per day). Draft contracts are ignored. A terminated contract stops on its
//    termination date. Future months show COMMITTED spend, not money already paid.
//  - Purchase spend: each purchase order counts in the month it was ordered, at its invoiced amount if
//    one has been entered, otherwise its ordered amount.
const { DAY_MS } = require('./contractStatus');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const round2 = (n) => Math.round(n * 100) / 100;
const dayNumber = (d) => Math.floor(new Date(d).getTime() / DAY_MS);

function contractRange(c) {
  const start = dayNumber(c.startDate);
  let end = dayNumber(c.endDate);
  if (c.status === 'terminated') end = Math.min(end, dayNumber(c.terminatedAt || c.endDate));
  return { start, endExclusive: end + 1 }; // the end date itself is a day of the contract
}

function overlapDays(range, fromDay, toDayExclusive) {
  return Math.max(0, Math.min(range.endExclusive, toDayExclusive) - Math.max(range.start, fromDay));
}

function spendForYear({ vendors, contracts, purchaseOrders }, year) {
  const vendorById = new Map(vendors.map((v) => [String(v._id), v]));
  const months = MONTHS.map((label, i) => ({ month: i + 1, label, contracts: 0, purchases: 0, total: 0 }));
  const byVendor = new Map();
  const byContract = new Map();
  const byCategory = new Map();

  const add = (map, key, base, amount) => {
    const row = map.get(key) || { ...base, total: 0 };
    row.total += amount;
    map.set(key, row);
  };

  for (const c of contracts) {
    if (c.status === 'draft') continue;
    const daily = (c.annualValue || 0) / 365;
    if (!daily) continue;
    const range = contractRange(c);
    const vendor = vendorById.get(String(c.vendorId));
    for (let m = 0; m < 12; m += 1) {
      const days = overlapDays(range, Date.UTC(year, m, 1) / DAY_MS, Date.UTC(year, m + 1, 1) / DAY_MS);
      if (!days) continue;
      const amount = daily * days;
      months[m].contracts += amount;
      months[m].total += amount;
      add(byVendor, String(c.vendorId), { vendorId: c.vendorId, name: vendor ? vendor.name : 'Unknown vendor' }, amount);
      add(byContract, String(c._id), { contractId: c._id, title: c.title, vendorName: vendor ? vendor.name : 'Unknown vendor' }, amount);
      add(byCategory, vendor ? vendor.category : 'other', { category: vendor ? vendor.category : 'other' }, amount);
    }
  }

  for (const po of purchaseOrders) {
    const when = new Date(po.orderedAt);
    if (when.getUTCFullYear() !== year) continue;
    const amount = po.invoiceAmount != null ? po.invoiceAmount : po.amount;
    const m = when.getUTCMonth();
    months[m].purchases += amount;
    months[m].total += amount;
    const vendor = vendorById.get(String(po.vendorId));
    add(byVendor, String(po.vendorId), { vendorId: po.vendorId, name: vendor ? vendor.name : 'Unknown vendor' }, amount);
    add(byCategory, vendor ? vendor.category : 'other', { category: vendor ? vendor.category : 'other' }, amount);
  }

  const totals = {
    contracts: round2(months.reduce((s, m) => s + m.contracts, 0)),
    purchases: round2(months.reduce((s, m) => s + m.purchases, 0)),
  };
  totals.total = round2(totals.contracts + totals.purchases);
  return { months, totals, byVendor, byContract, byCategory };
}

function withShare(map, total) {
  return [...map.values()]
    .map((r) => ({ ...r, total: round2(r.total), share: total > 0 ? round2((r.total / total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

function computeSpend(data, year) {
  const current = spendForYear(data, year);
  const previous = spendForYear(data, year - 1);
  const total = current.totals.total;
  const change = round2(total - previous.totals.total);

  return {
    year,
    months: current.months.map((m) => ({ ...m, contracts: round2(m.contracts), purchases: round2(m.purchases), total: round2(m.total) })),
    totals: current.totals,
    previousYear: { year: year - 1, total: previous.totals.total, months: previous.months.map((m) => round2(m.total)) },
    comparison: {
      change,
      changePercent: previous.totals.total > 0 ? round2((change / previous.totals.total) * 100) : null, // null: nothing to compare with
    },
    byVendor: withShare(current.byVendor, total),
    byContract: withShare(current.byContract, total).slice(0, 10),
    byCategory: withShare(current.byCategory, total),
  };
}

module.exports = { computeSpend, MONTHS };
