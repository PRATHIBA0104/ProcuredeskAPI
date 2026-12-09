// Integration tests against a real MongoDB (see README for TEST_MONGODB_URI).
const request = require('supertest');
const app = require('../src/app');
const Vendor = require('../src/models/Vendor');
const Contract = require('../src/models/Contract');
const db = require('./helpers/db');
const { registerOrg, addUser, bearer } = require('./helpers/auth');

const DAY = 86400000;
const iso = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
let orgA, orgB, viewer, analyst, manager;

beforeAll(async () => {
  await db.connect();
  await Vendor.init();
  await Contract.init();
}, 300000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear();
  orgA = await registerOrg('Acme Ltd', 'admin@acme.com');
  orgB = await registerOrg('Globex Pvt', 'admin@globex.com');
  viewer = await addUser(orgA.organizationId, 'viewer', 'v@acme.com');
  analyst = await addUser(orgA.organizationId, 'analyst', 'a@acme.com');
  manager = await addUser(orgA.organizationId, 'manager', 'm@acme.com');
});

const api = (method, path, token, body) => {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set(bearer(token));
  return body ? r.send(body) : r;
};
async function seedContract(token, extra = {}, vendorName = 'Salesforce', category = 'software') {
  let vendor = (await api('post', '/vendors', token, { name: vendorName, category })).body.vendor;
  const c = await api('post', '/contracts', token, {
    vendorId: vendor._id, title: 'CRM, "Pro"', startDate: iso(-200), endDate: iso(165), totalValue: 1200000, annualValue: 1200000, status: 'active', ...extra,
  });
  return { vendor, contract: c.body.contract };
}

describe('GET /analytics/spend', () => {
  test('requires authentication and a valid year', async () => {
    expect((await api('get', '/analytics/spend')).status).toBe(401);
    expect((await api('get', '/analytics/spend?year=abc', viewer.token)).status).toBe(400);
  });

  test('a new organization gets twelve zero months', async () => {
    const res = await api('get', '/analytics/spend', viewer.token);
    expect(res.status).toBe(200);
    expect(res.body.months).toHaveLength(12);
    expect(res.body.totals.total).toBe(0);
  });

  test('reflects real contracts, split by vendor and category, for the chosen year', async () => {
    await seedContract(orgA.token);
    const year = new Date().getUTCFullYear();
    const res = await api('get', `/analytics/spend?year=${year}`, viewer.token);
    expect(res.body.year).toBe(year);
    expect(res.body.totals.contracts).toBeGreaterThan(0);
    expect(res.body.byVendor[0]).toMatchObject({ name: 'Salesforce', share: 100 });
    expect(res.body.byCategory[0].category).toBe('software');
    expect((await api('get', `/analytics/spend?year=${year - 5}`, viewer.token)).body.totals.total).toBe(0);
  });

  test('tenant isolation', async () => {
    await seedContract(orgA.token);
    expect((await api('get', '/analytics/spend', orgB.token)).body.totals.total).toBe(0);
  });
});

describe('GET /analytics/optimization', () => {
  test('finds a renewal with no negotiation, and stops flagging it once one is opened', async () => {
    const { vendor, contract } = await seedContract(orgA.token, { endDate: iso(50), noticePeriodDays: 30 });
    const before = await api('get', '/analytics/optimization', viewer.token);
    expect(before.status).toBe(200);
    expect(before.body.opportunities.map((o) => o.rule)).toContain('renegotiate_before_renewal');
    expect(before.body.estimatedSaving).toBeGreaterThan(0);
    expect(before.body.assumptions.renewalPercent).toBe(8);

    const n = await api('post', '/negotiations', analyst.token, { vendorId: vendor._id, contractId: contract._id, title: 'Renewal' });
    await api('post', `/negotiations/${n.body.negotiation._id}/status`, analyst.token, { status: 'in_progress' });
    const after = await api('get', '/analytics/optimization', viewer.token);
    expect(after.body.opportunities.map((o) => o.rule)).not.toContain('renegotiate_before_renewal');
  });

  test('original vs proposed comparison, and realised savings only after approval', async () => {
    const { vendor, contract } = await seedContract(orgA.token);
    const n = (await api('post', '/negotiations', analyst.token, { vendorId: vendor._id, contractId: contract._id, title: 'Renewal', targetValue: 1000000 })).body.negotiation;
    await api('post', `/negotiations/${n._id}/status`, analyst.token, { status: 'in_progress' });
    await api('post', `/negotiations/${n._id}/offers`, analyst.token, { party: 'vendor', amount: 1100000 });
    let o = (await api('get', '/analytics/optimization', viewer.token)).body;
    expect(o.comparison[0]).toMatchObject({ original: 1200000, proposed: 1100000, saving: 100000, percent: 8.33 });
    expect(o.savings.realised).toBe(0);

    await api('post', `/negotiations/${n._id}/status`, analyst.token, { status: 'agreed', finalValue: 1050000 });
    await api('post', `/negotiations/${n._id}/status`, manager.token, { status: 'approved' });
    o = (await api('get', '/analytics/optimization', viewer.token)).body;
    expect(o.savings.realised).toBe(150000);
    expect(o.realisedItems[0]).toMatchObject({ title: 'Renewal', realised: 150000 });
  });

  test('tenant isolation', async () => {
    await seedContract(orgA.token, { endDate: iso(50) });
    expect((await api('get', '/analytics/optimization', orgB.token)).body.opportunities).toEqual([]);
  });
});

describe('GET /analytics/reports/:type', () => {
  test('requires authentication and a known type', async () => {
    expect((await api('get', '/analytics/reports/contracts')).status).toBe(401);
    expect((await api('get', '/analytics/reports/secrets', viewer.token)).status).toBe(400);
    expect((await api('get', '/analytics/reports/contracts?format=xml', viewer.token)).status).toBe(400);
  });

  test('every report type returns columns and rows as JSON, for every role', async () => {
    await seedContract(orgA.token);
    for (const type of ['vendors', 'contracts', 'renewals', 'negotiations', 'spend', 'savings']) {
      for (const t of [viewer.token, analyst.token, orgA.token]) {
        const res = await api('get', `/analytics/reports/${type}`, t);
        expect(res.status).toBe(200);
        expect(res.body.columns.length).toBeGreaterThan(2);
        expect(Array.isArray(res.body.rows)).toBe(true);
      }
    }
  });

  test('CSV download: correct headers, escaped text, own data only', async () => {
    await seedContract(orgA.token);
    const res = await api('get', '/analytics/reports/contracts?format=csv', viewer.token);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="procuredesk-contracts-\d{4}-\d{2}-\d{2}\.csv"/);
    expect(res.text).toContain('"CRM, ""Pro"""');
    expect(res.text).toContain('Salesforce');
    const other = await api('get', '/analytics/reports/contracts?format=csv', orgB.token);
    expect(other.text).not.toContain('Salesforce');
    expect(other.text.split('\r\n')).toHaveLength(2); // header only, plus the trailing newline
  });
});
