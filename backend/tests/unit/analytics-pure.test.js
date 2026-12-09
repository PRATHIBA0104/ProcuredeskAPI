const { compareQuotes, TRANSITIONS } = require('../../src/services/procurement.compare');
const { computeSpend } = require('../../src/services/spend.compute');
const { findOpportunities, compareNegotiations } = require('../../src/services/optimization.rules');
const { buildReport, toCsv, csvCell } = require('../../src/services/reports.build');

const now = new Date('2026-12-01T00:00:00Z');
const DAY = 86400000;
const inDays = (n) => new Date(now.getTime() + n * DAY);

describe('compareQuotes', () => {
  const quotes = [
    { _id: 'a', amount: 120000, deliveryDays: 10 },
    { _id: 'b', amount: 90000, deliveryDays: 30, validUntil: '2026-01-01' },
    { _id: 'c', amount: 100000, deliveryDays: 5 },
  ];
  test('ranks cheapest first and marks the lowest price and the fastest delivery', () => {
    const r = compareQuotes(quotes, 110000, now);
    expect(r.rows.map((q) => q._id)).toEqual(['b', 'c', 'a']);
    expect(r.rows.find((q) => q.isLowest)._id).toBe('b');
    expect(r.rows.find((q) => q.isFastest)._id).toBe('c');
    expect(r.spread).toBe(30000);
    expect(r.rows.map((q) => q.withinBudget)).toEqual([true, true, false]);
    expect(r.rows[1].vsLowest).toBe(10000);
    expect(r.rows[2].vsEstimate).toBe(10000);
  });
  test('flags a quote whose validity has passed', () => {
    expect(compareQuotes(quotes, 1, now).rows.find((q) => q._id === 'b').expired).toBe(true);
  });
  test('no quotes, and quotes without delivery days, are handled', () => {
    expect(compareQuotes([], 100)).toEqual({ rows: [], lowest: null, fastest: null, spread: 0 });
    expect(compareQuotes([{ _id: 'x', amount: 5 }], 10).rows[0].isFastest).toBe(false);
  });
  test('workflow: ordering and closing are not manual moves', () => {
    expect(TRANSITIONS.approved).not.toContain('ordered');
    expect(TRANSITIONS.ordered).toEqual([]);
  });
});

describe('computeSpend', () => {
  const vendors = [
    { _id: 'v1', name: 'Slack', category: 'software' },
    { _id: 'v2', name: 'AWS', category: 'cloud_infrastructure' },
  ];
  // 365 000 a year = exactly 1 000 a day; runs the whole of 2026
  const full2026 = { _id: 'c1', title: 'Chat', vendorId: 'v1', status: 'active', annualValue: 365000, startDate: '2026-01-01', endDate: '2026-12-31' };

  test('spreads a full-year contract by days in each month', () => {
    const s = computeSpend({ vendors, contracts: [full2026], purchaseOrders: [] }, 2026);
    expect(s.months[0].contracts).toBe(31000); // January: 31 days
    expect(s.months[1].contracts).toBe(28000); // February 2026: 28 days
    expect(s.totals.contracts).toBe(365000);
    expect(s.byVendor[0]).toMatchObject({ name: 'Slack', total: 365000, share: 100 });
    expect(s.comparison.changePercent).toBeNull(); // nothing in 2025 to compare with
  });

  test('a contract spanning two years is split between them, and the comparison uses the previous year', () => {
    const c = { ...full2026, startDate: '2025-07-01', endDate: '2026-06-30' }; // 365 days, 184 in 2025 and 181 in 2026
    const s = computeSpend({ vendors, contracts: [c], purchaseOrders: [] }, 2026);
    expect(s.totals.contracts).toBe(181000);
    expect(s.previousYear.total).toBe(184000);
    expect(s.comparison.change).toBe(-3000);
    expect(s.comparison.changePercent).toBe(-1.63);
  });

  test('draft contracts are ignored and a terminated contract stops at its termination date', () => {
    const draft = { ...full2026, _id: 'd', status: 'draft' };
    const terminated = { ...full2026, _id: 't', status: 'terminated', terminatedAt: '2026-01-10' };
    const s = computeSpend({ vendors, contracts: [draft, terminated], purchaseOrders: [] }, 2026);
    expect(s.totals.contracts).toBe(10000); // 1 to 10 January inclusive
  });

  test('purchase orders count in the month ordered, at the invoiced amount when there is one', () => {
    const pos = [
      { vendorId: 'v2', amount: 50000, orderedAt: '2026-03-15T10:00:00Z' },
      { vendorId: 'v2', amount: 70000, invoiceAmount: 65000, orderedAt: '2026-03-20T10:00:00Z' },
      { vendorId: 'v2', amount: 99999, orderedAt: '2025-03-20T10:00:00Z' },
    ];
    const s = computeSpend({ vendors, contracts: [], purchaseOrders: pos }, 2026);
    expect(s.months[2].purchases).toBe(115000);
    expect(s.totals.total).toBe(115000);
    expect(s.previousYear.total).toBe(99999);
    expect(s.byCategory[0].category).toBe('cloud_infrastructure');
  });

  test('empty data gives zeros for every month', () => {
    const s = computeSpend({ vendors: [], contracts: [], purchaseOrders: [] }, 2026);
    expect(s.months).toHaveLength(12);
    expect(s.totals).toEqual({ contracts: 0, purchases: 0, total: 0 });
    expect(s.byVendor).toEqual([]);
  });
});

describe('findOpportunities', () => {
  const vendors = [
    { _id: 'v1', name: 'Slack', category: 'software' },
    { _id: 'v2', name: 'Teams Plus', category: 'software' },
    { _id: 'v3', name: 'AWS', category: 'cloud_infrastructure' },
  ];
  const c = (o) => ({ _id: `c${Math.random()}`, title: 'X', vendorId: 'v1', status: 'active', startDate: inDays(-200), endDate: inDays(300), noticePeriodDays: 30, annualValue: 1000000, pricingModel: 'fixed', paymentTerms: 'net_30', ...o });
  const rules = (list) => list.map((o) => o.rule);

  test('a quiet portfolio has nothing to flag', () => {
    expect(findOpportunities({ vendors, contracts: [c({})], negotiations: [] }, now)).toEqual([]);
  });

  test('two vendors in one category suggest consolidating the smaller spend (estimate)', () => {
    const list = findOpportunities({ vendors, contracts: [c({ annualValue: 1000000 }), c({ vendorId: 'v2', annualValue: 400000 })], negotiations: [] }, now);
    const o = list.find((x) => x.rule === 'consolidate_vendors');
    expect(o.estimatedSaving).toBe(40000); // 10% of the 400 000 that would move
    expect(o.detail).toContain('Slack');
  });

  test('a renewal inside 60 days with no open negotiation is flagged; opening one removes it', () => {
    const renewing = c({ _id: 'cr', endDate: inDays(60) }); // notice deadline in 30 days
    expect(rules(findOpportunities({ vendors, contracts: [renewing], negotiations: [] }, now))).toContain('renegotiate_before_renewal');
    const withNeg = findOpportunities({ vendors, contracts: [renewing], negotiations: [{ status: 'in_progress', contractId: 'cr' }] }, now);
    expect(rules(withNeg)).not.toContain('renegotiate_before_renewal');
    const cancelled = findOpportunities({ vendors, contracts: [renewing], negotiations: [{ status: 'cancelled', contractId: 'cr' }] }, now);
    expect(rules(cancelled)).toContain('renegotiate_before_renewal');
  });

  test('per-seat pricing above the threshold, and advance payment, are flagged; small ones are not', () => {
    const big = findOpportunities({ vendors, contracts: [c({ pricingModel: 'per_seat', paymentTerms: 'advance' })], negotiations: [] }, now);
    expect(rules(big).sort()).toEqual(['improve_payment_terms', 'review_usage']);
    expect(big.find((o) => o.rule === 'improve_payment_terms').estimatedSaving).toBeNull();
    const small = findOpportunities({ vendors, contracts: [c({ annualValue: 1000, pricingModel: 'per_seat', paymentTerms: 'advance' })], negotiations: [] }, now);
    expect(small).toEqual([]);
  });

  test('one vendor holding 40% or more of the spend is flagged as a concentration risk', () => {
    const list = findOpportunities({ vendors, contracts: [c({ vendorId: 'v3', annualValue: 900000 }), c({ vendorId: 'v1', annualValue: 100000 })], negotiations: [] }, now);
    expect(list.find((o) => o.rule === 'vendor_concentration').detail).toContain('90%');
    const single = findOpportunities({ vendors, contracts: [c({ vendorId: 'v3', annualValue: 900000 })], negotiations: [] }, now);
    expect(rules(single)).not.toContain('vendor_concentration');
  });

  test('expired and draft contracts are never used', () => {
    const list = findOpportunities({ vendors, contracts: [c({ status: 'draft', pricingModel: 'per_seat' }), c({ endDate: inDays(-5), pricingModel: 'per_seat' })], negotiations: [] }, now);
    expect(list).toEqual([]);
  });

  test('sorted with the largest estimated saving first', () => {
    const list = findOpportunities({ vendors, contracts: [c({ pricingModel: 'per_seat', annualValue: 600000, endDate: inDays(60) }), c({ vendorId: 'v3', annualValue: 9000000, endDate: inDays(60) })], negotiations: [] }, now);
    const savings = list.map((o) => o.estimatedSaving || 0);
    expect(savings).toEqual([...savings].sort((a, b) => b - a));
  });
});

describe('compareNegotiations', () => {
  test('original against the agreed value, else the latest vendor offer; ignores drafts', () => {
    const vendors = [{ _id: 'v1', name: 'Slack' }];
    const negotiations = [
      { _id: 'n1', vendorId: 'v1', title: 'A', status: 'agreed', baselineValue: 1000, finalValue: 800, offers: [] },
      { _id: 'n2', vendorId: 'v1', title: 'B', status: 'in_progress', baselineValue: 1000, offers: [{ party: 'vendor', amount: 950 }] },
      { _id: 'n3', vendorId: 'v1', title: 'C', status: 'in_progress', baselineValue: 1000, offers: [] },
      { _id: 'n4', vendorId: 'v1', title: 'D', status: 'draft', baselineValue: 1000, offers: [] },
    ];
    const rows = compareNegotiations({ vendors, negotiations });
    expect(rows.map((r) => [r.title, r.saving, r.percent])).toEqual([['A', 200, 20], ['B', 50, 5], ['C', null, null]]);
  });
});

describe('reports and CSV', () => {
  const vendors = [{ _id: 'v1', name: 'Slack, Inc', category: 'software', status: 'active', contacts: [{ name: 'Asha', isPrimary: true }] }];
  const contracts = [{ _id: 'c1', title: '=HYPERLINK("http://evil")', vendorId: 'v1', status: 'active', startDate: '2026-01-01', endDate: inDays(100), noticePeriodDays: 30, totalValue: 1200000, annualValue: 1200000, autoRenew: true, pricingModel: 'fixed', paymentTerms: 'net_30' }];
  const base = { vendors, contracts, negotiations: [], purchaseOrders: [], year: 2026 };

  test('every report type builds with a header for each column', () => {
    for (const t of ['vendors', 'contracts', 'renewals', 'negotiations', 'spend', 'savings']) {
      const r = buildReport(t, base, now);
      expect(r.columns.length).toBeGreaterThan(2);
      expect(Array.isArray(r.rows)).toBe(true);
    }
    expect(buildReport('spend', base, now).rows).toHaveLength(12);
    expect(() => buildReport('nope', base, now)).toThrow();
  });

  test('vendor report shows the primary contact and annual value in force', () => {
    expect(buildReport('vendors', base, now).rows[0]).toMatchObject({ name: 'Slack, Inc', primaryContact: 'Asha', activeContracts: 1, annualValue: 1200000 });
  });

  test('renewal report lists only contracts in force, soonest notice deadline first', () => {
    const more = [...contracts, { ...contracts[0], _id: 'c2', title: 'Soon', endDate: inDays(40) }, { ...contracts[0], _id: 'c3', title: 'Old', endDate: inDays(-9) }];
    expect(buildReport('renewals', { ...base, contracts: more }, now).rows.map((r) => r.title)).toEqual(['Soon', '=HYPERLINK("http://evil")']);
  });

  test('CSV quotes commas and quotes, and neutralises spreadsheet formulas', () => {
    expect(csvCell('Slack, Inc')).toBe('"Slack, Inc"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell(-500)).toBe('-500'); // a negative number is data, not a formula
    expect(csvCell(null)).toBe('');
    const csv = toCsv(buildReport('contracts', base, now).columns, buildReport('contracts', base, now).rows);
    expect(csv.startsWith('﻿Contract,Vendor,Status')).toBe(true);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain('"Slack, Inc"');
    expect(csv.split('\r\n')).toHaveLength(3); // header, one row, trailing newline
  });
});
