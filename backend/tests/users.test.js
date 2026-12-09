// Integration tests against a real MongoDB (see README for TEST_MONGODB_URI).
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const db = require('./helpers/db');
const { registerOrg, addUser, bearer, PASSWORD } = require('./helpers/auth');

let orgA, orgB;
beforeAll(() => db.connect(), 300000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear();
  orgA = await registerOrg('Acme Ltd', 'admin@acme.com');
  orgB = await registerOrg('Globex Pvt', 'admin@globex.com');
});

const api = (method, path, token, body) => {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set(bearer(token));
  return body ? r.send(body) : r;
};
const newUser = { name: 'Priya Rao', email: 'priya@acme.com', role: 'analyst', password: 'Temp1234pass' };

describe('admin user management', () => {
  test('requires authentication', async () => {
    expect((await api('get', '/users')).status).toBe(401);
  });

  test('only admins can list or create users; managers and viewers get 403', async () => {
    const manager = await addUser(orgA.organizationId, 'manager', 'm@acme.com');
    const viewer = await addUser(orgA.organizationId, 'viewer', 'v@acme.com');
    for (const t of [manager.token, viewer.token]) {
      expect((await api('get', '/users', t)).status).toBe(403);
      expect((await api('post', '/users', t, newUser)).status).toBe(403);
    }
    expect(await User.countDocuments({ email: newUser.email })).toBe(0);
  });

  test('admin creates a user who can then sign in with the given password', async () => {
    const res = await api('post', '/users', orgA.token, newUser);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('analyst');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(String(res.body.user.organizationId)).toBe(String(orgA.organizationId));

    const login = await api('post', '/auth/login', null, { email: newUser.email, password: newUser.password });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('analyst');
  });

  test('rejects a duplicate email (even from another organization) and weak passwords', async () => {
    await api('post', '/users', orgA.token, newUser);
    expect((await api('post', '/users', orgA.token, newUser)).status).toBe(409);
    expect((await api('post', '/users', orgB.token, newUser)).status).toBe(409);
    expect((await api('post', '/users', orgA.token, { ...newUser, email: 'x@acme.com', password: 'short' })).status).toBe(400);
    expect((await api('post', '/users', orgA.token, { ...newUser, email: 'y@acme.com', role: 'superuser' })).status).toBe(400);
  });

  test('lists only this organization\'s users', async () => {
    await api('post', '/users', orgA.token, newUser);
    const a = await api('get', '/users', orgA.token);
    expect(a.body.users.map((u) => u.email).sort()).toEqual(['admin@acme.com', 'priya@acme.com']);
    const b = await api('get', '/users', orgB.token);
    expect(b.body.users.map((u) => u.email)).toEqual(['admin@globex.com']);
  });

  test('changes a role, and the new role applies immediately', async () => {
    const created = await api('post', '/users', orgA.token, { ...newUser, role: 'viewer' });
    const login = await api('post', '/auth/login', null, { email: newUser.email, password: newUser.password });
    const id = created.body.user._id;
    const vendor = { name: 'Slack', category: 'software' };
    expect((await api('post', '/vendors', login.body.token, vendor)).status).toBe(403);
    expect((await api('patch', `/users/${id}`, orgA.token, { role: 'analyst' })).status).toBe(200);
    expect((await api('post', '/vendors', login.body.token, vendor)).status).toBe(201);
  });

  test('a deactivated user is locked out at once, and can be reactivated', async () => {
    const created = await api('post', '/users', orgA.token, newUser);
    const login = await api('post', '/auth/login', null, { email: newUser.email, password: newUser.password });
    const id = created.body.user._id;
    expect((await api('patch', `/users/${id}`, orgA.token, { isActive: false })).status).toBe(200);
    expect((await api('get', '/dashboard/summary', login.body.token)).status).toBe(401);
    expect((await api('post', '/auth/login', null, { email: newUser.email, password: newUser.password })).status).toBe(403);
    expect((await api('patch', `/users/${id}`, orgA.token, { isActive: true })).status).toBe(200);
    expect((await api('get', '/dashboard/summary', login.body.token)).status).toBe(200);
  });

  test('an admin cannot demote or deactivate themselves', async () => {
    const id = orgA.user._id;
    expect((await api('patch', `/users/${id}`, orgA.token, { role: 'viewer' })).status).toBe(400);
    expect((await api('patch', `/users/${id}`, orgA.token, { isActive: false })).status).toBe(400);
    expect((await User.findById(id)).role).toBe('admin');
  });

  test('admin can reset a password; the old one stops working', async () => {
    const created = await api('post', '/users', orgA.token, newUser);
    const id = created.body.user._id;
    expect((await api('post', `/users/${id}/reset-password`, orgA.token, { newPassword: 'short' })).status).toBe(400);
    expect((await api('post', `/users/${id}/reset-password`, orgA.token, { newPassword: 'Another9pass' })).status).toBe(200);
    expect((await api('post', '/auth/login', null, { email: newUser.email, password: newUser.password })).status).toBe(401);
    expect((await api('post', '/auth/login', null, { email: newUser.email, password: 'Another9pass' })).status).toBe(200);
  });

  test('tenant isolation: another organization\'s user is a 404 for every action', async () => {
    const other = await addUser(orgB.organizationId, 'analyst', 'a@globex.com');
    const id = String(other.user._id);
    expect((await api('patch', `/users/${id}`, orgA.token, { role: 'admin' })).status).toBe(404);
    expect((await api('patch', `/users/${id}`, orgA.token, { isActive: false })).status).toBe(404);
    expect((await api('post', `/users/${id}/reset-password`, orgA.token, { newPassword: 'Another9pass' })).status).toBe(404);
    const stillSame = await User.findById(id).select('+passwordHash');
    expect(stillSame.role).toBe('analyst');
    expect(stillSame.isActive).toBe(true);
    expect((await api('post', '/auth/login', null, { email: 'a@globex.com', password: PASSWORD })).status).toBe(200);
  });

  test('an unknown or malformed id is handled cleanly', async () => {
    expect((await api('patch', '/users/not-an-id', orgA.token, { role: 'viewer' })).status).toBe(400);
    expect((await api('patch', '/users/64b7f0c2a1b2c3d4e5f60718', orgA.token, { role: 'viewer' })).status).toBe(404);
  });
});
