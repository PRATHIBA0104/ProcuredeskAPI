const { computeSavings, summarizeSavings, TRANSITIONS, latestVendorOffer } = require('../../src/services/negotiation.savings');
const { computeSummary } = require('../../src/services/dashboard.summary');

const neg = (o) => ({ status: 'in_progress', baselineValue: 1000000, offers: [], ...o });

describe('computeSavings', () => {
  test('potential is baseline minus target', () => {
    expect(computeSavings(neg({ targetValue: 800000 })).potential).toBe(200000);
  });

  test('no target means no potential, and no offers means no proposed saving', () => {
    expect(computeSavings(neg({}))).toEqual({ potential: 0, proposed: 0, realised: 0, percent: 0 });
  });

  test('proposed uses the LATEST vendor offer, ignoring our own offers', () => {
    const n = neg({
      offers: [
        { party: 'vendor', amount: 950000 },
        { party: 'us', amount: 800000 },
        { party: 'vendor', amount: 900000 },
        { party: 'us', amount: 850000 },
      ],
    });
    expect(latestVendorOffer(n.offers).amount).toBe(900000);
    const s = computeSavings(n);
    expect(s.proposed).toBe(100000);
    expect(s.realised).toBe(0); // nothing is realised until a manager approves
    expect(s.percent).toBe(10);
  });

  test('an agreed value replaces the offer-based proposal', () => {
    const s = computeSavings(neg({ status: 'agreed', finalValue: 880000, offers: [{ party: 'vendor', amount: 950000 }] }));
    expect(s.proposed).toBe(120000);
    expect(s.realised).toBe(0);
  });

  test('realised appears only after approval', () => {
    const s = computeSavings(neg({ status: 'approved', finalValue: 880000 }));
    expect(s.realised).toBe(120000);
    expect(s.percent).toBe(12);
  });

  test('a price increase is a negative saving, not hidden', () => {
    expect(computeSavings(neg({ status: 'approved', finalValue: 1100000 })).realised).toBe(-100000);
  });

  test('zero baseline never divides by zero', () => {
    expect(computeSavings(neg({ baselineValue: 0, status: 'approved', finalValue: 0 })).percent).toBe(0);
  });
});

describe('summarizeSavings', () => {
  const list = [
    neg({ status: 'draft', targetValue: 900000 }), // potential 100000
    neg({ status: 'in_progress', targetValue: 800000, offers: [{ party: 'vendor', amount: 950000 }] }), // potential 200000, proposed 50000
    neg({ status: 'agreed', targetValue: 850000, finalValue: 900000 }), // potential 150000, proposed 100000
    neg({ status: 'approved', targetValue: 700000, finalValue: 880000 }), // realised 120000 only
    neg({ status: 'rejected', targetValue: 500000 }), // nothing
    neg({ status: 'cancelled', targetValue: 500000 }), // nothing
  ];

  test('each bucket only counts the statuses it should', () => {
    expect(summarizeSavings(list)).toEqual({ potential: 450000, proposed: 150000, realised: 120000 });
  });

  test('empty list gives zeros', () => {
    expect(summarizeSavings([])).toEqual({ potential: 0, proposed: 0, realised: 0 });
  });
});

describe('status workflow', () => {
  test('approved and cancelled are final', () => {
    expect(TRANSITIONS.approved).toEqual([]);
    expect(TRANSITIONS.cancelled).toEqual([]);
  });
  test('cannot skip from draft straight to approved', () => {
    expect(TRANSITIONS.draft).not.toContain('approved');
    expect(TRANSITIONS.in_progress).not.toContain('approved');
  });
  test('an agreed outcome can be approved, rejected or reopened', () => {
    expect(TRANSITIONS.agreed.sort()).toEqual(['approved', 'in_progress', 'rejected']);
  });
});

describe('dashboard summary: negotiations and savings', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const vendors = [{ _id: 'v1', name: 'Slack', category: 'software', status: 'active' }];
  const base = { vendors, contracts: [], activity: [] };

  test('works with no negotiations (older callers)', () => {
    const s = computeSummary(base, now);
    expect(s.savings).toEqual({ potential: 0, proposed: 0, realised: 0 });
    expect(s.negotiationsInProgress).toEqual({ count: 0, awaitingApproval: 0, items: [] });
  });

  test('counts live negotiations, flags those awaiting approval, and names the vendor', () => {
    const negotiations = [
      neg({ _id: 'n1', vendorId: 'v1', title: 'Renewal', status: 'agreed', finalValue: 900000, updatedAt: '2026-11-30' }),
      neg({ _id: 'n2', vendorId: 'v1', title: 'Seats', status: 'in_progress', updatedAt: '2026-11-29' }),
      neg({ _id: 'n3', vendorId: 'v1', title: 'Old', status: 'approved', finalValue: 900000, updatedAt: '2026-10-01' }),
    ];
    const s = computeSummary({ ...base, negotiations }, now);
    expect(s.negotiationsInProgress.count).toBe(2);
    expect(s.negotiationsInProgress.awaitingApproval).toBe(1);
    expect(s.negotiationsInProgress.items.map((i) => i.title)).toEqual(['Renewal', 'Seats']);
    expect(s.negotiationsInProgress.items[0].vendorName).toBe('Slack');
    expect(s.savings.realised).toBe(100000);
  });
});
