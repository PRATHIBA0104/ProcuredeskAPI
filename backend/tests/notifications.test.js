// Integration tests against a real MongoDB (see README for TEST_MONGODB_URI).
const request = require('supertest');
const app = require('../src/app');
const Vendor = require('../src/models/Vendor');
const Contract = require('../src/models/Contract');
const Notification = require('../src/models/Notification');
const notificationService = require('../src/services/notification.service');
const db = require('./helpers/db');
const { registerOrg, addUser, bearer } = require('./helpers/auth');

const DAY = 86400000;
const iso = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
let orgA, orgB, viewer;

beforeAll(async () => {
  await db.connect();
  await Vendor.init();
  await Notification.init();
}, 300000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear();
  orgA = await registerOrg('Acme Ltd', 'admin@acme.com');
  orgB = await registerOrg('Globex Pvt', 'admin@globex.com');
  viewer = await addUser(orgA.organizationId, 'viewer', 'v@acme.com');
});

const api = (method, path, token, body) => {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set(bearer(token));
  return body ? r.send(body) : r;
};

async function contractEnding(token, days, extra = {}) {
  const vendor = (await api('post', '/vendors', token, { name: `V${Math.random()}`, category: 'software' })).body.vendor;
  return (
    await api('post', '/contracts', token, {
      vendorId: vendor._id, title: 'CRM licences', startDate: iso(-300), endDate: iso(days), totalValue: 100000, status: 'active', noticePeriodDays: 30, ...extra,
    })
  ).body.contract;
}

describe('notifications', () => {
  test('require authentication', async () => {
    expect((await api('get', '/notifications')).status).toBe(401);
    expect((await api('get', '/notifications/unread-count')).status).toBe(401);
  });

  test('a new organization has none', async () => {
    const res = await api('get', '/notifications', orgA.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], unreadCount: 0 });
  });

  test('a contract near its notice deadline raises an alert that every user in the organization sees', async () => {
    await contractEnding(orgA.token, 40); // deadline in about 10 days
    const admin = await api('get', '/notifications', orgA.token);
    expect(admin.body.items.length).toBeGreaterThanOrEqual(1);
    expect(admin.body.items[0]).toMatchObject({ type: 'notice_deadline', read: false });
    expect(admin.body.items[0].link).toMatch(/^\/contracts\//);
    expect((await api('get', '/notifications', viewer.token)).body.unreadCount).toBe(admin.body.unreadCount);
    expect(admin.body.items[0].readBy).toBeUndefined(); // other users' read state is never exposed
  });

  test('syncing twice never duplicates an alert', async () => {
    await contractEnding(orgA.token, 40);
    await notificationService.syncContractAlerts(orgA.organizationId, { force: true });
    await notificationService.syncContractAlerts(orgA.organizationId, { force: true });
    const keys = (await Notification.find({ organizationId: orgA.organizationId })).map((n) => n.dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('a contract far from any deadline raises nothing', async () => {
    await contractEnding(orgA.token, 400);
    expect((await api('get', '/notifications', orgA.token)).body.items).toEqual([]);
  });

  test('reading is per user: one user reading does not mark it read for another', async () => {
    await contractEnding(orgA.token, 20, { noticePeriodDays: 0 });
    const list = (await api('get', '/notifications', orgA.token)).body;
    const id = list.items[0]._id;
    expect((await api('post', `/notifications/${id}/read`, orgA.token)).status).toBe(200);
    expect((await api('get', '/notifications', orgA.token)).body.items.find((n) => n._id === id).read).toBe(true);
    expect((await api('get', '/notifications', viewer.token)).body.items.find((n) => n._id === id).read).toBe(false);
    expect((await api('get', '/notifications/unread-count', orgA.token)).body.unreadCount).toBe(list.unreadCount - 1);
  });

  test('read-all clears the count for this user only', async () => {
    await contractEnding(orgA.token, 20, { noticePeriodDays: 0 });
    expect((await api('get', '/notifications/unread-count', orgA.token)).body.unreadCount).toBeGreaterThan(0);
    expect((await api('post', '/notifications/read-all', orgA.token)).status).toBe(200);
    expect((await api('get', '/notifications/unread-count', orgA.token)).body.unreadCount).toBe(0);
    expect((await api('get', '/notifications/unread-count', viewer.token)).body.unreadCount).toBeGreaterThan(0);
  });

  test('tenant isolation: another organization neither sees nor can mark these', async () => {
    await contractEnding(orgA.token, 20, { noticePeriodDays: 0 });
    const id = (await api('get', '/notifications', orgA.token)).body.items[0]._id;
    expect((await api('get', '/notifications', orgB.token)).body.items).toEqual([]);
    expect((await api('post', `/notifications/${id}/read`, orgB.token)).status).toBe(404);
    expect((await api('post', '/notifications/not-an-id/read', orgA.token)).status).toBe(400);
  });
});
