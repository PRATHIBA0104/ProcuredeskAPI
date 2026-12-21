// Route-level checks for the website CMS with only the database stubbed.
// Real: routing, role and site-editor checks, zod validation, multer, file/image content checks, headers.
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const env = require('../../src/config/env');
const User = require('../../src/models/User');
const M = require('../../src/models/Cms');
const { signToken } = require('../../src/services/auth.service');

const EDITOR_EMAIL = 'editor@procuredesk.test';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const PDF = Buffer.from('%PDF-1.7\nresume\n%%EOF');
const JOB_ID = '507f1f77bcf86cd799439011';
let current;

const as = (role, email) => {
  const user = { _id: new mongoose.Types.ObjectId(), organizationId: new mongoose.Types.ObjectId(), role, email, isActive: true, name: `${role} user` };
  current = user;
  return { Authorization: `Bearer ${signToken(user)}` };
};
const chain = (rows) => ({ sort: () => chain(rows), skip: () => chain(rows), limit: () => chain(rows), select: () => chain(rows), lean: async () => rows });

beforeEach(() => {
  env.siteEditorEmails.splice(0, env.siteEditorEmails.length, EDITOR_EMAIL);
  jest.spyOn(User, 'findById').mockImplementation(async () => current);
});
afterEach(() => jest.restoreAllMocks());

describe('public pages', () => {
  it('returns the starter content when nothing is saved yet', async () => {
    jest.spyOn(M.SitePage, 'findOne').mockReturnValue({ lean: async () => null });
    const res = await request(app).get('/api/v1/cms/public/pages/home');
    expect(res.status).toBe(200);
    expect(res.body.data.heroTitle).toMatch(/contract/i);
  });

  it('merges saved values over the defaults', async () => {
    jest.spyOn(M.SitePage, 'findOne').mockReturnValue({ lean: async () => ({ data: { heroTitle: 'Custom headline' } }) });
    const res = await request(app).get('/api/v1/cms/public/pages/home');
    expect(res.body.data.heroTitle).toBe('Custom headline');
    expect(res.body.data.usps.length).toBeGreaterThan(0);
  });

  it('rejects an unknown page key', async () => {
    expect((await request(app).get('/api/v1/cms/public/pages/secret')).status).toBe(400);
  });

  it('lists only published items through the public filter', async () => {
    const find = jest.spyOn(M.Faq, 'find').mockReturnValue(chain([{ question: 'Q?', answer: 'A.' }]));
    jest.spyOn(M.Faq, 'countDocuments').mockResolvedValue(1);
    const res = await request(app).get('/api/v1/cms/public/faqs');
    expect(res.status).toBe(200);
    expect(find.mock.calls[0][0]).toMatchObject({ published: true });
    expect(res.body.pagination.total).toBe(1);
  });

  it('only shows posts whose publish date has arrived', async () => {
    const find = jest.spyOn(M.Post, 'find').mockReturnValue(chain([]));
    jest.spyOn(M.Post, 'countDocuments').mockResolvedValue(0);
    await request(app).get('/api/v1/cms/public/posts');
    expect(find.mock.calls[0][0]).toMatchObject({ published: true, publishedAt: { $lte: expect.any(Date) } });
  });
});

describe('who may edit the website', () => {
  it('401 without a token', async () => {
    expect((await request(app).get('/api/v1/cms/admin/overview')).status).toBe(401);
  });

  it('403 for an ordinary customer admin (not on the editor list)', async () => {
    const res = await request(app).put('/api/v1/cms/admin/pages/home').set(as('admin', 'customer@other.com')).send({});
    expect(res.status).toBe(403);
    expect(res.body.errors).toBeUndefined(); // permission is checked before validation
  });

  it('403 for a viewer even when the email is on the list', async () => {
    expect((await request(app).get('/api/v1/cms/admin/overview').set(as('viewer', EDITOR_EMAIL))).status).toBe(403);
  });

  it('403 for every content write by a non-editor', async () => {
    const h = as('manager', 'manager@other.com');
    for (const [method, url] of [['post', '/api/v1/cms/admin/faqs'], ['patch', `/api/v1/cms/admin/faqs/${JOB_ID}`], ['delete', `/api/v1/cms/admin/faqs/${JOB_ID}`], ['post', '/api/v1/cms/admin/starter']]) {
      expect((await request(app)[method](url).set(h).send({ question: 'Does this work?', answer: 'Yes.' })).status).toBe(403);
    }
  });

  it('lets a listed admin through', async () => {
    jest.spyOn(M.Service, 'countDocuments').mockResolvedValue(0);
    for (const k of ['Post', 'Job', 'Client', 'Testimonial', 'Faq', 'Enquiry', 'Application']) jest.spyOn(M[k], 'countDocuments').mockResolvedValue(0);
    jest.spyOn(require('../../src/models/Analytics').Feedback, 'countDocuments').mockResolvedValue(0);
    const res = await request(app).get('/api/v1/cms/admin/overview').set(as('admin', EDITOR_EMAIL.toUpperCase()));
    expect(res.status).toBe(200);
  });
});

describe('admin validation', () => {
  const h = () => as('admin', EDITOR_EMAIL);

  it('rejects a javascript: link in a page', async () => {
    const res = await request(app).put('/api/v1/cms/admin/pages/home').set(h()).send({
      heroTitle: 'Hello world', heroSubtitle: '', heroImageUrl: 'javascript:alert(1)', videoUrl: '', vision: '', usps: [], stats: [],
    });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('heroImageUrl');
  });

  it('saves a valid page', async () => {
    const upsert = jest.spyOn(M.SitePage, 'findOneAndUpdate').mockResolvedValue({ data: { title: 'Privacy Policy' }, updatedAt: new Date() });
    const res = await request(app).put('/api/v1/cms/admin/pages/privacy').set(h()).send({ title: 'Privacy Policy', effectiveDate: '', body: 'We keep your data safe.', extra: 'dropped' });
    expect(res.status).toBe(200);
    expect(upsert.mock.calls[0][1].data).not.toHaveProperty('extra');
  });

  it('requires a question and an answer for a FAQ', async () => {
    const res = await request(app).post('/api/v1/cms/admin/faqs').set(h()).send({ question: 'Only a question here?' });
    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'answer')).toBe(true);
  });

  it('rejects an unknown collection and an out-of-range rating', async () => {
    expect((await request(app).post('/api/v1/cms/admin/users').set(h()).send({})).status).toBe(400);
    const res = await request(app).post('/api/v1/cms/admin/testimonials').set(h()).send({ authorName: 'Asha Rao', quote: 'Very helpful tool.', rating: 9 });
    expect(res.status).toBe(400);
  });

  it('creates a service and gives it a slug', async () => {
    jest.spyOn(M.Service, 'exists').mockResolvedValue(null);
    const create = jest.spyOn(M.Service, 'create').mockImplementation(async (v) => v);
    const res = await request(app).post('/api/v1/cms/admin/services').set(h()).send({ title: 'Vendor Management!', features: ['One', 'Two'] });
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0].slug).toBe('vendor-management');
  });
});

describe('contact enquiries', () => {
  const valid = { name: 'Asha Rao', email: 'Asha@Example.com', message: 'I would like a demo please.' };

  it('stores a valid enquiry with a lower-cased email', async () => {
    const create = jest.spyOn(M.Enquiry, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/enquiries').send(valid);
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0].email).toBe('asha@example.com');
  });

  it('rejects bad input with field errors', async () => {
    const res = await request(app).post('/api/v1/cms/public/enquiries').send({ name: 'A', email: 'nope', message: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'message', 'name']);
  });

  it('silently drops a bot that fills the hidden field', async () => {
    const create = jest.spyOn(M.Enquiry, 'create').mockResolvedValue({});
    const res = await request(app).post('/api/v1/cms/public/enquiries').send({ ...valid, website: 'http://spam.example' });
    expect(res.status).toBe(201);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('job applications', () => {
  const job = { _id: JOB_ID, title: 'Backend intern', published: true };
  const fields = (r) => r.field('name', 'Asha Rao').field('email', 'asha@example.com');

  beforeEach(() => {
    jest.spyOn(M.Job, 'findOne').mockReturnValue({ lean: async () => job });
    jest.spyOn(M.Application, 'exists').mockResolvedValue(null);
  });

  it('accepts a real PDF resume', async () => {
    const create = jest.spyOn(M.Application, 'create').mockResolvedValue({});
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).attach('file', PDF, 'resume.pdf');
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0].resume.mime).toBe('application/pdf');
    expect(create.mock.calls[0][0].jobTitle).toBe('Backend intern');
  });

  it('rejects a file whose content is not a PDF', async () => {
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).attach('file', Buffer.from('MZ not a pdf'), 'resume.pdf');
    expect(res.status).toBe(400);
  });

  it('rejects a wrong extension', async () => {
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).attach('file', PDF, 'resume.exe');
    expect(res.status).toBe(400);
  });

  it('needs a resume file or a link', async () => {
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`));
    expect(res.status).toBe(400);
  });

  it('accepts a resume link instead of a file', async () => {
    jest.spyOn(M.Application, 'create').mockResolvedValue({});
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).field('resumeLink', 'https://drive.example.com/resume');
    expect(res.status).toBe(201);
  });

  it('refuses a second application with the same email', async () => {
    M.Application.exists.mockResolvedValue({ _id: 'x' });
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).field('resumeLink', 'https://drive.example.com/resume');
    expect(res.status).toBe(409);
  });

  it('404s for a closed or hidden job', async () => {
    M.Job.findOne.mockReturnValue({ lean: async () => null });
    const res = await fields(request(app).post(`/api/v1/cms/public/jobs/${JOB_ID}/apply`)).field('resumeLink', 'https://x.example.com/r');
    expect(res.status).toBe(404);
  });
});

describe('images', () => {
  const h = () => as('admin', EDITOR_EMAIL);

  it('stores a real PNG and returns its public url', async () => {
    jest.spyOn(M.Media, 'create').mockImplementation(async (v) => ({ ...v, _id: new mongoose.Types.ObjectId() }));
    const res = await request(app).post('/api/v1/cms/admin/media').set(h()).attach('file', PNG, 'logo.png');
    expect(res.status).toBe(201);
    expect(res.body.image.url).toMatch(/^\/api\/v1\/cms\/public\/media\/[0-9a-f]{24}$/);
  });

  it('rejects SVG, wrong extensions and fake images', async () => {
    const svg = await request(app).post('/api/v1/cms/admin/media').set(h()).attach('file', Buffer.from('<svg onload="alert(1)"/>'), 'x.svg');
    expect(svg.status).toBe(400);
    const fake = await request(app).post('/api/v1/cms/admin/media').set(h()).attach('file', Buffer.from('<script>alert(1)</script>'), 'x.png');
    expect(fake.status).toBe(400);
  });

  it('refuses uploads from a non-editor', async () => {
    const res = await request(app).post('/api/v1/cms/admin/media').set(as('admin', 'customer@other.com')).attach('file', PNG, 'logo.png');
    expect(res.status).toBe(403);
  });

  it('serves an image with safe headers', async () => {
    jest.spyOn(M.Media, 'findById').mockReturnValue({ select: async () => ({ mime: 'image/png', data: PNG }) });
    const res = await request(app).get(`/api/v1/cms/public/media/${JOB_ID}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/png/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });
});

describe('sign-in response', () => {
  it('tells the app whether the user may edit the website', () => {
    expect(User.canEditSite({ role: 'admin', email: EDITOR_EMAIL })).toBe(true);
    expect(User.canEditSite({ role: 'admin', email: 'other@x.com' })).toBe(false);
    expect(User.canEditSite({ role: 'analyst', email: EDITOR_EMAIL })).toBe(false);
  });
});
