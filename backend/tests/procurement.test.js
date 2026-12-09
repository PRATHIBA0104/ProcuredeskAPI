// Integration tests against a real MongoDB (see README for TEST_MONGODB_URI).
const request = require('supertest');
const app = require('../src/app');
const Vendor = require('../src/models/Vendor');
const Notification = require('../src/models/Notification');
const PurchaseOrder = require('../src/models/PurchaseOrder');
const db = require('./helpers/db');
const { registerOrg, addUser, bearer } = require('./helpers/auth');

let orgA, orgB, manager, analyst, viewer, v1, v2;

beforeAll(async () => {
  await db.connect();
  await Vendor.init();
  await PurchaseOrder.init();
}, 300000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear();
  orgA = await registerOrg('Acme Ltd', 'admin@acme.com');
  orgB = await registerOrg('Globex Pvt', 'admin@globex.com');
  manager = await addUser(orgA.organizationId, 'manager', 'm@acme.com');
  analyst = await addUser(orgA.organizationId, 'analyst', 'a@acme.com');
  viewer = await addUser(orgA.organizationId, 'viewer', 'v@acme.com');
  v1 = (await api('post', '/vendors', orgA.token, { name: 'Dell', category: 'hardware' })).body.vendor;
  v2 = (await api('post', '/vendors', orgA.token, { name: 'HP', category: 'hardware' })).body.vendor;
});

const api = (method, path, token, body) => {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set(bearer(token));
  return body ? r.send(body) : r;
};
const draft = async (token = analyst.token, extra = {}) =>
  (await api('post', '/procurement', token, { title: '20 laptops', category: 'hardware', estimatedCost: 1500000, ...extra })).body.request;
const quote = (token, id, vendorId, amount, extra = {}) => api('post', `/procurement/${id}/quotes`, token, { vendorId, amount, ...extra });
const move = (token, id, status, extra) => api('post', `/procurement/${id}/status`, token, { status, ...extra });

describe('purchase requests', () => {
  test('require authentication; viewers read but cannot create', async () => {
    expect((await api('get', '/procurement')).status).toBe(401);
    expect((await api('post', '/procurement', viewer.token, { title: 'x', estimatedCost: 1 })).status).toBe(403);
    expect((await api('get', '/procurement', viewer.token)).status).toBe(200);
  });

  test('creates a draft owned by the requester, and validates input', async () => {
    const r = await draft();
    expect(r).toMatchObject({ status: 'draft', requestedByName: 'analyst user', estimatedCost: 1500000 });
    expect(r.comparison.rows).toEqual([]);
    expect((await api('post', '/procurement', analyst.token, { title: 'x', estimatedCost: -1 })).status).toBe(400);
    expect((await api('post', '/procurement', analyst.token, { estimatedCost: 5 })).status).toBe(400);
    expect((await api('post', '/procurement', analyst.token, { title: 'ok', estimatedCost: 5, category: 'magic' })).status).toBe(400);
  });

  test('lists with filters, search and pagination; regex characters are plain text', async () => {
    await draft(analyst.token, { title: 'Laptops' });
    await draft(analyst.token, { title: 'Chairs' });
    await draft(analyst.token, { title: 'Monitors' });
    const page = await api('get', '/procurement?limit=2&page=2', viewer.token);
    expect(page.body.pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });
    expect((await api('get', '/procurement?search=chair', viewer.token)).body.data).toHaveLength(1);
    expect((await api('get', '/procurement?search=.*', viewer.token)).body.data).toHaveLength(0);
    expect((await api('get', '/procurement?status=approved', viewer.token)).body.data).toHaveLength(0);
  });

  test('edits are allowed only on a draft or rejected request', async () => {
    const r = await draft();
    expect((await api('patch', `/procurement/${r._id}`, analyst.token, { estimatedCost: 1400000 })).status).toBe(200);
    await quote(analyst.token, r._id, v1._id, 1000000);
    await move(analyst.token, r._id, 'submitted');
    expect((await api('patch', `/procurement/${r._id}`, analyst.token, { estimatedCost: 1 })).status).toBe(409);
  });
});

describe('quotes and comparison', () => {
  test('quotes are compared: cheapest first, lowest and fastest marked, vendor names shown', async () => {
    const r = await draft();
    await quote(analyst.token, r._id, v1._id, 1400000, { deliveryDays: 14 });
    const res = await quote(analyst.token, r._id, v2._id, 1300000, { deliveryDays: 30, notes: 'Bulk price' });
    expect(res.status).toBe(201);
    const c = res.body.request.comparison;
    expect(c.rows.map((q) => q.vendorName)).toEqual(['HP', 'Dell']);
    expect(c.rows[0]).toMatchObject({ isLowest: true, isFastest: false, withinBudget: true, vsEstimate: -200000 });
    expect(c.rows[1]).toMatchObject({ isLowest: false, isFastest: true, vsLowest: 100000 });
    expect(c.spread).toBe(100000);
  });

  test('one quote per vendor; unknown or foreign vendors are refused', async () => {
    const r = await draft();
    expect((await quote(analyst.token, r._id, v1._id, 100)).status).toBe(201);
    expect((await quote(analyst.token, r._id, v1._id, 90)).status).toBe(409);
    const foreign = (await api('post', '/vendors', orgB.token, { name: 'Other', category: 'hardware' })).body.vendor;
    expect((await quote(analyst.token, r._id, foreign._id, 100)).status).toBe(404);
    expect((await quote(analyst.token, r._id, v2._id, -5)).status).toBe(400);
    expect((await quote(viewer.token, r._id, v2._id, 5)).status).toBe(403);
  });

  test('a quote can be removed while the request is open, and then a vendor can quote again', async () => {
    const r = await draft();
    const added = await quote(analyst.token, r._id, v1._id, 100);
    const qid = added.body.request.quotes[0]._id;
    const gone = await api('delete', `/procurement/${r._id}/quotes/${qid}`, analyst.token);
    expect(gone.status).toBe(200);
    expect(gone.body.request.quotes).toEqual([]);
    expect((await quote(analyst.token, r._id, v1._id, 95)).status).toBe(201);
    expect((await api('delete', `/procurement/${r._id}/quotes/64b7f0c2a1b2c3d4e5f60718`, analyst.token)).status).toBe(404);
  });
});

describe('approval, ordering and receiving', () => {
  async function approvedWithQuote() {
    const r = await draft();
    const q = (await quote(analyst.token, r._id, v1._id, 1300000, { deliveryDays: 7 })).body.request.quotes[0];
    await move(analyst.token, r._id, 'submitted');
    await move(manager.token, r._id, 'approved', { note: 'Within budget' });
    return { r, q };
  }

  test('submitting needs at least one quote', async () => {
    const r = await draft();
    const res = await move(analyst.token, r._id, 'submitted');
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('quotes');
  });

  test('an analyst cannot approve or reject; a manager can, and the decision is recorded', async () => {
    const r = await draft();
    await quote(analyst.token, r._id, v1._id, 1);
    await move(analyst.token, r._id, 'submitted');
    expect((await move(analyst.token, r._id, 'approved')).status).toBe(403);
    expect((await move(analyst.token, r._id, 'rejected')).status).toBe(403);
    const ok = await move(manager.token, r._id, 'approved', { note: 'Fine' });
    expect(ok.status).toBe(200);
    expect(ok.body.request.decision).toMatchObject({ outcome: 'approved', byName: 'manager user', note: 'Fine' });
  });

  test('a rejected request can be reworked as a draft and resubmitted', async () => {
    const r = await draft();
    await quote(analyst.token, r._id, v1._id, 1);
    await move(analyst.token, r._id, 'submitted');
    await move(orgA.token, r._id, 'rejected', { note: 'Get another quote' });
    const back = await move(analyst.token, r._id, 'draft');
    expect(back.status).toBe(200);
    expect(back.body.request.decision).toBeUndefined();
    expect((await move(analyst.token, r._id, 'submitted')).status).toBe(200);
  });

  test('illegal moves are refused, including jumping straight to ordered or closed', async () => {
    const r = await draft();
    expect((await move(analyst.token, r._id, 'approved')).status).toBe(409);
    expect((await move(analyst.token, r._id, 'ordered')).status).toBe(409);
    expect((await move(analyst.token, r._id, 'closed')).status).toBe(409);
  });

  test('choosing the winner and ordering are manager/admin only, and need an approved request', async () => {
    const r = await draft();
    const q = (await quote(analyst.token, r._id, v1._id, 100)).body.request.quotes[0];
    expect((await api('post', `/procurement/${r._id}/select-quote`, manager.token, { quoteId: q._id })).status).toBe(409); // not approved yet
    await move(analyst.token, r._id, 'submitted');
    await move(manager.token, r._id, 'approved');
    expect((await api('post', `/procurement/${r._id}/select-quote`, analyst.token, { quoteId: q._id })).status).toBe(403);
    expect((await api('post', `/procurement/${r._id}/order`, manager.token)).status).toBe(400); // no winner chosen yet
    expect((await api('post', `/procurement/${r._id}/select-quote`, manager.token, { quoteId: '64b7f0c2a1b2c3d4e5f60718' })).status).toBe(404);
    expect((await api('post', `/procurement/${r._id}/select-quote`, manager.token, { quoteId: q._id })).status).toBe(200);
    expect((await api('post', `/procurement/${r._id}/order`, analyst.token)).status).toBe(403);
  });

  test('full path: order creates PO-0001 from the chosen quote, then receiving closes the request', async () => {
    const { r, q } = await approvedWithQuote();
    await api('post', `/procurement/${r._id}/select-quote`, manager.token, { quoteId: q._id });
    const ordered = await api('post', `/procurement/${r._id}/order`, manager.token);
    expect(ordered.status).toBe(201);
    expect(ordered.body.purchaseOrder).toMatchObject({ poNumber: 'PO-0001', amount: 1300000, status: 'ordered', title: '20 laptops' });
    expect(ordered.body.request.status).toBe('ordered');
    expect((await api('post', `/procurement/${r._id}/order`, manager.token)).status).toBe(409); // cannot order twice

    const list = await api('get', '/procurement/orders', viewer.token);
    expect(list.body.data[0]).toMatchObject({ poNumber: 'PO-0001', vendorName: 'Dell' });

    const poId = ordered.body.purchaseOrder._id;
    const received = await api('post', `/procurement/orders/${poId}/receive`, analyst.token, { invoiceNumber: 'INV-77', invoiceAmount: 1290000 });
    expect(received.status).toBe(200);
    expect(received.body.purchaseOrder).toMatchObject({ status: 'received', invoiceNumber: 'INV-77', invoiceAmount: 1290000 });
    expect((await api('get', `/procurement/${r._id}`, viewer.token)).body.request.status).toBe('closed');
    expect((await api('post', `/procurement/orders/${poId}/receive`, analyst.token, {})).status).toBe(409);
    expect((await api('post', `/procurement/orders/${poId}/receive`, viewer.token, {})).status).toBe(403);
  });

  test('PO numbers count up per organization', async () => {
    const make = async (token, vendorId) => {
      const r = (await api('post', '/procurement', token, { title: 'Thing', estimatedCost: 10 })).body.request;
      const q = (await quote(token, r._id, vendorId, 10)).body.request.quotes[0];
      await move(token, r._id, 'submitted');
      await move(token, r._id, 'approved');
      await api('post', `/procurement/${r._id}/select-quote`, token, { quoteId: q._id });
      return (await api('post', `/procurement/${r._id}/order`, token)).body.purchaseOrder.poNumber;
    };
    expect(await make(orgA.token, v1._id)).toBe('PO-0001');
    expect(await make(orgA.token, v2._id)).toBe('PO-0002');
    const other = (await api('post', '/vendors', orgB.token, { name: 'Own', category: 'hardware' })).body.vendor;
    expect(await make(orgB.token, other._id)).toBe('PO-0001');
  });

  test('submitted and decided requests notify the organization', async () => {
    await approvedWithQuote();
    const titles = (await Notification.find({ organizationId: orgA.organizationId, type: 'procurement' }).sort({ createdAt: 1 })).map((n) => n.title);
    expect(titles).toEqual(['Purchase request awaiting approval: 20 laptops', 'Purchase request approved: 20 laptops']);
  });

  test('tenant isolation: another organization cannot see or act on these records', async () => {
    const { r, q } = await approvedWithQuote();
    await api('post', `/procurement/${r._id}/select-quote`, manager.token, { quoteId: q._id });
    const po = (await api('post', `/procurement/${r._id}/order`, manager.token)).body.purchaseOrder;
    expect((await api('get', `/procurement/${r._id}`, orgB.token)).status).toBe(404);
    expect((await api('patch', `/procurement/${r._id}`, orgB.token, { title: 'xy' })).status).toBe(404);
    expect((await quote(orgB.token, r._id, v1._id, 1)).status).toBe(404);
    expect((await move(orgB.token, r._id, 'cancelled')).status).toBe(404);
    expect((await api('post', `/procurement/${r._id}/order`, orgB.token)).status).toBe(404);
    expect((await api('post', `/procurement/orders/${po._id}/receive`, orgB.token, {})).status).toBe(404);
    expect((await api('get', '/procurement', orgB.token)).body.data).toEqual([]);
    expect((await api('get', '/procurement/orders', orgB.token)).body.data).toEqual([]);
  });
});
