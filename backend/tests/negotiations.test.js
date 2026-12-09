// Integration tests against a real MongoDB (see README for TEST_MONGODB_URI).
const request = require('supertest');
const app = require('../src/app');
const Vendor = require('../src/models/Vendor');
const Contract = require('../src/models/Contract');
const Notification = require('../src/models/Notification');
const db = require('./helpers/db');
const { registerOrg, addUser, bearer } = require('./helpers/auth');

const DAY = 86400000;
const iso = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
let orgA, orgB, manager, analyst, viewer, vendor, contract;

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
  manager = await addUser(orgA.organizationId, 'manager', 'm@acme.com');
  analyst = await addUser(orgA.organizationId, 'analyst', 'a@acme.com');
  viewer = await addUser(orgA.organizationId, 'viewer', 'v@acme.com');
  vendor = (await api('post', '/vendors', orgA.token, { name: 'Salesforce', category: 'software' })).body.vendor;
  contract = (
    await api('post', '/contracts', orgA.token, {
      vendorId: vendor._id, title: 'CRM licences', startDate: iso(-100), endDate: iso(265), totalValue: 1200000, annualValue: 1200000, status: 'active',
    })
  ).body.contract;
});

const api = (method, path, token, body) => {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set(bearer(token));
  return body ? r.send(body) : r;
};
const open = (token = analyst.token, extra = {}) =>
  api('post', '/negotiations', token, { vendorId: vendor._id, contractId: contract._id, title: 'CRM renewal', targetValue: 1000000, ...extra });

describe('creating negotiations', () => {
  test('requires authentication, and viewers cannot create', async () => {
    expect((await api('post', '/negotiations', null, {})).status).toBe(401);
    expect((await open(viewer.token)).status).toBe(403);
  });

  test('takes the baseline from the linked contract and starts as a draft with computed savings', async () => {
    const res = await open();
    expect(res.status).toBe(201);
    const n = res.body.negotiation;
    expect(n.status).toBe('draft');
    expect(n.baselineValue).toBe(1200000);
    expect(n.vendor.name).toBe('Salesforce');
    expect(n.contract.title).toBe('CRM licences');
    expect(n.savings).toEqual({ potential: 200000, proposed: 0, realised: 0, percent: 0 });
  });

  test('without a contract the baseline must be entered', async () => {
    const res = await api('post', '/negotiations', analyst.token, { vendorId: vendor._id, title: 'Ad hoc' });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('baselineValue');
    const ok = await api('post', '/negotiations', analyst.token, { vendorId: vendor._id, title: 'Ad hoc', baselineValue: 500000 });
    expect(ok.status).toBe(201);
  });

  test('rejects a contract that belongs to a different vendor', async () => {
    const other = (await api('post', '/vendors', orgA.token, { name: 'Zoom', category: 'software' })).body.vendor;
    const res = await api('post', '/negotiations', analyst.token, { vendorId: other._id, contractId: contract._id, title: 'Mismatch' });
    expect(res.status).toBe(400);
  });

  test('rejects negative values and a missing title', async () => {
    expect((await open(analyst.token, { targetValue: -5 })).status).toBe(400);
    expect((await api('post', '/negotiations', analyst.token, { vendorId: vendor._id })).status).toBe(400);
  });
});

describe('offers and the status workflow', () => {
  const move = (token, id, status, extra = {}) => api('post', `/negotiations/${id}/status`, token, { status, ...extra });

  test('offers can only be recorded while in progress, and show up in order', async () => {
    const id = (await open()).body.negotiation._id;
    expect((await api('post', `/negotiations/${id}/offers`, analyst.token, { party: 'vendor', amount: 1150000 })).status).toBe(409);
    expect((await move(analyst.token, id, 'in_progress')).status).toBe(200);
    await api('post', `/negotiations/${id}/offers`, analyst.token, { party: 'us', amount: 1000000, note: 'Opening ask' });
    const res = await api('post', `/negotiations/${id}/offers`, analyst.token, { party: 'vendor', amount: 1150000 });
    expect(res.status).toBe(201);
    expect(res.body.negotiation.offers.map((o) => `${o.party}:${o.amount}`)).toEqual(['us:1000000', 'vendor:1150000']);
    expect(res.body.negotiation.offers[0].createdByName).toBe('analyst user');
    expect(res.body.negotiation.savings.proposed).toBe(50000);
    expect((await api('post', `/negotiations/${id}/offers`, analyst.token, { party: 'robot', amount: 1 })).status).toBe(400);
  });

  test('full path: draft, in progress, agreed, approved by a manager, and realised savings appear', async () => {
    const id = (await open()).body.negotiation._id;
    await move(analyst.token, id, 'in_progress');
    expect((await move(analyst.token, id, 'agreed')).status).toBe(400); // needs the agreed value
    const agreed = await move(analyst.token, id, 'agreed', { finalValue: 1050000 });
    expect(agreed.status).toBe(200);
    expect(agreed.body.negotiation.savings.proposed).toBe(150000);
    expect(agreed.body.negotiation.savings.realised).toBe(0);

    const approved = await move(manager.token, id, 'approved', { note: 'Good result' });
    expect(approved.status).toBe(200);
    expect(approved.body.negotiation.savings.realised).toBe(150000);
    expect(approved.body.negotiation.decision).toMatchObject({ outcome: 'approved', byName: 'manager user', note: 'Good result' });
    // final: nothing moves it again
    expect((await move(manager.token, id, 'in_progress')).status).toBe(409);
  });

  test('an analyst cannot approve or reject; a manager and an admin can', async () => {
    const id = (await open()).body.negotiation._id;
    await move(analyst.token, id, 'in_progress');
    await move(analyst.token, id, 'agreed', { finalValue: 1100000 });
    expect((await move(analyst.token, id, 'approved')).status).toBe(403);
    expect((await move(analyst.token, id, 'rejected')).status).toBe(403);
    expect((await move(orgA.token, id, 'rejected', { note: 'Too high' })).status).toBe(200);
    const again = await move(manager.token, id, 'in_progress'); // rejected can be reopened
    expect(again.status).toBe(200);
    expect(again.body.negotiation.finalValue).toBeUndefined();
  });

  test('illegal jumps are refused', async () => {
    const id = (await open()).body.negotiation._id;
    expect((await move(analyst.token, id, 'approved')).status).toBe(409);
    expect((await move(analyst.token, id, 'agreed', { finalValue: 1 })).status).toBe(409);
    expect((await move(analyst.token, id, 'cancelled')).status).toBe(200);
    expect((await move(analyst.token, id, 'in_progress')).status).toBe(409);
  });

  test('editing is allowed only before the outcome; the baseline only in draft', async () => {
    const id = (await open()).body.negotiation._id;
    expect((await api('patch', `/negotiations/${id}`, analyst.token, { baselineValue: 1300000, targetValue: 1100000 })).status).toBe(200);
    await move(analyst.token, id, 'in_progress');
    expect((await api('patch', `/negotiations/${id}`, analyst.token, { baselineValue: 1 })).status).toBe(409);
    expect((await api('patch', `/negotiations/${id}`, analyst.token, { targetValue: 950000 })).status).toBe(200);
    await move(analyst.token, id, 'agreed', { finalValue: 1000000 });
    expect((await api('patch', `/negotiations/${id}`, analyst.token, { targetValue: 1 })).status).toBe(409);
    expect((await api('patch', `/negotiations/${id}`, viewer.token, { targetValue: 1 })).status).toBe(403);
  });
});

describe('listing, notifications and isolation', () => {
  test('lists with the vendor name and savings, filters by status, and paginates', async () => {
    for (let i = 1; i <= 3; i += 1) await open(analyst.token, { title: `Deal ${i}` });
    const first = (await api('get', '/negotiations', viewer.token)).body.data[0];
    await api('post', `/negotiations/${first._id}/status`, analyst.token, { status: 'in_progress' });

    const all = await api('get', '/negotiations?limit=2&page=2', viewer.token);
    expect(all.status).toBe(200);
    expect(all.body.pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });
    expect(all.body.data).toHaveLength(1);

    const live = await api('get', '/negotiations?status=in_progress', viewer.token);
    expect(live.body.data).toHaveLength(1);
    expect(live.body.data[0].vendor.name).toBe('Salesforce');
    expect((await api('get', '/negotiations?search=deal%202', viewer.token)).body.data).toHaveLength(1);
    expect((await api('get', '/negotiations?search=.*', viewer.token)).body.data).toHaveLength(0); // regex is plain text
  });

  test('agreed, approved and rejected outcomes notify the organization', async () => {
    const id = (await open()).body.negotiation._id;
    const post = (t, status, extra) => api('post', `/negotiations/${id}/status`, t, { status, ...extra });
    await post(analyst.token, 'in_progress');
    await post(analyst.token, 'agreed', { finalValue: 1000000 });
    await post(manager.token, 'approved');
    const titles = (await Notification.find({ organizationId: orgA.organizationId, type: 'negotiation' }).sort({ createdAt: 1 })).map((n) => n.title);
    expect(titles).toEqual(['Negotiation awaiting approval: CRM renewal', 'Negotiation approved: CRM renewal']);
    expect(await Notification.countDocuments({ organizationId: orgB.organizationId })).toBe(0);
  });

  test('tenant isolation: another organization cannot see, change or link to these records', async () => {
    const id = (await open()).body.negotiation._id;
    expect((await api('get', `/negotiations/${id}`, orgB.token)).status).toBe(404);
    expect((await api('patch', `/negotiations/${id}`, orgB.token, { title: 'Hacked' })).status).toBe(404);
    expect((await api('post', `/negotiations/${id}/offers`, orgB.token, { party: 'us', amount: 1 })).status).toBe(404);
    expect((await api('post', `/negotiations/${id}/status`, orgB.token, { status: 'in_progress' })).status).toBe(404);
    expect((await api('get', '/negotiations', orgB.token)).body.data).toEqual([]);
    // cannot open a negotiation against someone else's vendor or contract
    expect((await api('post', '/negotiations', orgB.token, { vendorId: vendor._id, title: 'Steal', baselineValue: 5 })).status).toBe(404);
    const mine = (await api('post', '/vendors', orgB.token, { name: 'Own', category: 'software' })).body.vendor;
    expect((await api('post', '/negotiations', orgB.token, { vendorId: mine._id, contractId: contract._id, title: 'Steal' })).status).toBe(404);
  });

  test('the dashboard shows negotiations in progress and the three savings figures', async () => {
    const id = (await open()).body.negotiation._id;
    await api('post', `/negotiations/${id}/status`, analyst.token, { status: 'in_progress' });
    await api('post', `/negotiations/${id}/offers`, analyst.token, { party: 'vendor', amount: 1100000 });
    const s = (await api('get', '/dashboard/summary', viewer.token)).body;
    expect(s.negotiationsInProgress.count).toBe(1);
    expect(s.negotiationsInProgress.items[0]).toMatchObject({ title: 'CRM renewal', vendorName: 'Salesforce' });
    expect(s.savings).toEqual({ potential: 200000, proposed: 100000, realised: 0 });

    await api('post', `/negotiations/${id}/status`, analyst.token, { status: 'agreed', finalValue: 1000000 });
    await api('post', `/negotiations/${id}/status`, manager.token, { status: 'approved' });
    const after = (await api('get', '/dashboard/summary', viewer.token)).body;
    expect(after.negotiationsInProgress.count).toBe(0);
    expect(after.savings).toEqual({ potential: 0, proposed: 0, realised: 200000 });
    expect((await api('get', '/dashboard/summary', orgB.token)).body.savings).toEqual({ potential: 0, proposed: 0, realised: 0 });
  });
});
