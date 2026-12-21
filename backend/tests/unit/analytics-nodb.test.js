// Route-level checks for analytics, feedback and error reports with only the database stubbed.
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const env = require('../../src/config/env');
const User = require('../../src/models/User');
const { AnalyticsEvent, Feedback, ErrorLog } = require('../../src/models/Analytics');
const { signToken } = require('../../src/services/auth.service');

const EDITOR = 'editor@procuredesk.test';
let current;
const as = (role, email) => {
  current = { _id: new mongoose.Types.ObjectId(), organizationId: new mongoose.Types.ObjectId(), role, email, isActive: true, name: 'u' };
  return { Authorization: `Bearer ${signToken(current)}` };
};
beforeEach(() => {
  env.siteEditorEmails.splice(0, env.siteEditorEmails.length, EDITOR);
  jest.spyOn(User, 'findById').mockImplementation(async () => current);
});
afterEach(() => jest.restoreAllMocks());

const view = { type: 'pageview', visitorId: 'abcd1234-ef56', path: '/about', referrer: 'https://www.google.com/search?q=x' };

describe('page-view tracking', () => {
  it('records a view with the referring site as its source', async () => {
    const create = jest.spyOn(AnalyticsEvent, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/track').set('User-Agent', 'Mozilla/5.0 Chrome').send(view);
    expect(res.status).toBe(204);
    expect(create).toHaveBeenCalledWith({ type: 'pageview', visitorId: 'abcd1234-ef56', path: '/about', source: 'google.com' });
  });
  it('prefers utm_source and falls back to direct', async () => {
    const create = jest.spyOn(AnalyticsEvent, 'create').mockResolvedValue({});
    await request(app).post('/api/v1/cms/public/track').set('User-Agent', 'Chrome').send({ ...view, utmSource: 'LinkedIn' });
    await request(app).post('/api/v1/cms/public/track').set('User-Agent', 'Chrome').send({ type: 'pageview', visitorId: 'abcd1234-ef56' });
    expect(create.mock.calls[0][0].source).toBe('linkedin');
    expect(create.mock.calls[1][0].source).toBe('direct');
  });
  it('ignores bots and monitors', async () => {
    const create = jest.spyOn(AnalyticsEvent, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/track').set('User-Agent', 'Googlebot/2.1').send(view);
    expect(res.status).toBe(204);
    expect(create).not.toHaveBeenCalled();
  });
  it('rejects bad input', async () => {
    expect((await request(app).post('/api/v1/cms/public/track').send({ ...view, type: 'hack' })).status).toBe(400);
    expect((await request(app).post('/api/v1/cms/public/track').send({ ...view, visitorId: '<script>' })).status).toBe(400);
    expect((await request(app).post('/api/v1/cms/public/track').send({ ...view, path: 'no-slash' })).status).toBe(400);
  });
});

describe('feedback', () => {
  it('saves a rating with a comment', async () => {
    const create = jest.spyOn(Feedback, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/feedback').send({ rating: 4, comment: 'Clear and fast', page: '/about' });
    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledWith({ rating: 4, comment: 'Clear and fast', email: '', page: '/about' });
  });
  it('rejects ratings outside 1 to 5 and bad emails', async () => {
    expect((await request(app).post('/api/v1/cms/public/feedback').send({ rating: 9 })).status).toBe(400);
    expect((await request(app).post('/api/v1/cms/public/feedback').send({ rating: 3, email: 'nope' })).status).toBe(400);
  });
  it('drops honeypot submissions silently', async () => {
    const create = jest.spyOn(Feedback, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/feedback').send({ rating: 5, website: 'http://spam' });
    expect(res.status).toBe(201);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('browser error reports', () => {
  it('stores a short message', async () => {
    const create = jest.spyOn(ErrorLog, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/client-errors').send({ message: 'x is undefined', path: '/services' });
    expect(res.status).toBe(204);
    expect(create).toHaveBeenCalledWith({ source: 'browser', message: 'x is undefined', route: '/services', status: undefined });
  });
});

describe('admin reports are limited to site editors', () => {
  it('401 without sign-in, 403 for a non-editor admin and for a viewer', async () => {
    expect((await request(app).get('/api/v1/cms/admin/analytics')).status).toBe(401);
    expect((await request(app).get('/api/v1/cms/admin/analytics').set(as('admin', 'other@x.com'))).status).toBe(403);
    expect((await request(app).get('/api/v1/cms/admin/feedback').set(as('viewer', EDITOR))).status).toBe(403);
  });
  it('rejects a silly range for an editor', async () => {
    const res = await request(app).get('/api/v1/cms/admin/analytics?days=9999').set(as('admin', EDITOR));
    expect(res.status).toBe(400);
  });
});
