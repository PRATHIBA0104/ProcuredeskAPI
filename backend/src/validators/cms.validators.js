const { z } = require('zod');
const { JOB_TYPES, APPLICATION_STATUSES, ENQUIRY_STATUSES } = require('../models/Cms');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const idParams = z.object({ id: objectId });
const slugParams = z.object({ slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(180) });

// Admins paste a link or use a picture they uploaded here (/api/v1/cms/public/media/<id>).
// Anything else (javascript:, data:, file:) is rejected, so a stored link can never run code.
const MEDIA_PATH = /^\/api\/v1\/cms\/public\/media\/[0-9a-fA-F]{24}$/;
const httpUrl = (label = 'Link') =>
  z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === '' || MEDIA_PATH.test(v) || /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(v), `${label} must start with http:// or https://`);
const url = httpUrl();
const text = (max, min = 0) => z.string().trim().min(min).max(max);
const list = (item, max) => z.array(item).max(max);
const strList = (max, each = 200) => z.array(z.string().trim().min(1).max(each)).max(max);
const bool = z.boolean();
const order = z.number().int().min(0).max(100000);

// ---- Site pages (one schema per page key) ----
const pageSchemas = {
  home: z.object({
    heroTitle: text(160, 3),
    heroSubtitle: text(400),
    heroImageUrl: url,
    videoUrl: url,
    vision: text(300),
    usps: list(z.object({ title: text(80, 1), text: text(300) }), 8),
    stats: list(z.object({ label: text(60, 1), value: text(30, 1) }), 6),
  }),
  about: z.object({
    intro: text(600),
    mission: text(600),
    vision: text(600),
    story: text(4000),
    milestones: list(z.object({ year: text(10, 1), title: text(100, 1), text: text(400) }), 12),
    achievements: list(z.object({ title: text(100, 1), text: text(300) }), 10),
    team: list(z.object({ name: text(80, 1), role: text(80), bio: text(400), photoUrl: url }), 20),
  }),
  contact: z.object({
    email: z.string().trim().max(254).refine((v) => v === '' || /^\S+@\S+\.\S+$/.test(v), 'Email is not valid'),
    phone: text(40),
    address: text(300),
    supportHours: text(120),
    supportNote: text(300),
  }),
  footer: z.object({
    companyName: text(80, 1),
    tagline: text(160),
    copyright: text(120),
    social: z.object({ linkedin: url, twitter: url, facebook: url, instagram: url, youtube: url }),
  }),
  privacy: z.object({ title: text(100, 1), effectiveDate: text(40), body: text(30000, 1) }),
  terms: z.object({ title: text(100, 1), effectiveDate: text(40), body: text(30000, 1) }),
};
const pageKeyParams = z.object({ key: z.enum(Object.keys(pageSchemas)) });

// ---- Collections ----
// No .default() here: update schemas are built with .partial(), and a default would silently reset fields.
const collections = {
  services: z.object({
    title: text(120, 2),
    summary: text(300),
    description: text(8000),
    features: strList(12),
    priceLabel: text(80),
    priceNote: text(200),
    imageUrl: url,
    order,
    published: bool,
  }),
  posts: z.object({
    title: text(160, 3),
    excerpt: text(300),
    body: text(30000),
    coverUrl: url,
    category: z.enum(['insight', 'industry', 'news', 'announcement']),
    author: text(100),
    publishedAt: z.coerce.date(),
    published: bool,
  }),
  jobs: z.object({
    title: text(120, 2),
    department: text(80),
    location: text(100),
    type: z.enum(JOB_TYPES),
    description: text(8000),
    requirements: strList(15, 250),
    closingDate: z.union([z.null(), z.literal(''), z.coerce.date()]),
    published: bool,
  }),
  clients: z.object({
    name: text(120, 2),
    kind: z.enum(['client', 'partner']),
    logoUrl: url,
    websiteUrl: url,
    description: text(500),
    order,
    published: bool,
  }),
  testimonials: z.object({
    authorName: text(100, 2),
    authorRole: text(100),
    company: text(100),
    quote: text(1500, 10),
    rating: z.number().int().min(1).max(5),
    photoUrl: url,
    order,
    published: bool,
  }),
  faqs: z.object({
    question: text(250, 5),
    answer: text(3000, 2),
    category: text(60),
    order,
    published: bool,
  }),
};
const REQUIRED = { services: ['title'], posts: ['title'], jobs: ['title'], clients: ['name'], testimonials: ['authorName', 'quote'], faqs: ['question', 'answer'] };
const createSchemas = {};
const updateSchemas = {};
for (const [name, schema] of Object.entries(collections)) {
  const req = Object.fromEntries(REQUIRED[name].map((k) => [k, true]));
  createSchemas[name] = schema.partial().required(req);
  updateSchemas[name] = schema.partial();
}
const collectionParams = z.object({ collection: z.enum(Object.keys(collections)) });
const collectionIdParams = collectionParams.extend({ id: objectId });

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(12);
const publicListQuery = z.object({ page, limit, category: z.string().trim().max(60).optional(), search: z.string().trim().max(100).optional() });
const adminListQuery = z.object({ page, limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional() });

// ---- Public forms ----
const phone = z.string().trim().max(30).refine((v) => v === '' || /^[0-9+()\-\s]{6,30}$/.test(v), 'Phone number is not valid');
const enquirySchema = z.object({
  name: text(100, 2),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  phone: phone.optional(),
  subject: text(150).optional(),
  message: text(3000, 10),
  // A honeypot: real people never see this field, simple bots fill it in. Filled = silently dropped.
  website: z.string().max(200).optional(),
});
const applicationSchema = z.object({
  name: text(100, 2),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  phone: phone.optional(),
  coverNote: text(3000).optional(),
  resumeLink: httpUrl('Resume link').optional(),
  website: z.string().max(200).optional(),
});

// ---- Admin inboxes ----
const applicationListQuery = adminListQuery.extend({ jobId: objectId.optional(), status: z.enum(APPLICATION_STATUSES).optional() });
const enquiryListQuery = adminListQuery.extend({ status: z.enum(ENQUIRY_STATUSES).optional() });
const applicationStatusBody = z.object({ status: z.enum(APPLICATION_STATUSES) });
const enquiryStatusBody = z.object({ status: z.enum(ENQUIRY_STATUSES) });

module.exports = {
  idParams, slugParams, pageKeyParams, pageSchemas, collectionParams, collectionIdParams,
  createSchemas, updateSchemas, publicListQuery, adminListQuery, enquirySchema, applicationSchema,
  applicationListQuery, enquiryListQuery, applicationStatusBody, enquiryStatusBody,
};

// ---- Analytics, feedback, error reports ----
const { EVENT_TYPES } = require('../models/Analytics');
const trackSchema = z.object({
  type: z.enum(EVENT_TYPES),
  visitorId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, 'Invalid visitor id'),
  path: z.string().trim().max(200).regex(/^\//, 'Path must start with /').optional(),
  referrer: z.string().trim().max(300).optional(),
  utmSource: z.string().trim().max(60).optional(),
});
const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Choose a rating from 1 to 5').max(5, 'Choose a rating from 1 to 5'),
  comment: z.string().trim().max(1000).optional(),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email address').max(254)]).optional(),
  page: z.string().trim().max(200).optional(),
  website: z.string().max(200).optional(), // honeypot, same idea as the enquiry form
});
const clientErrorSchema = z.object({ message: z.string().trim().min(1).max(300), path: z.string().trim().max(200).optional() });
const analyticsQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });
const feedbackListQuery = adminListQuery.extend({ status: z.enum(ENQUIRY_STATUSES).optional() });
const feedbackStatusBody = z.object({ status: z.enum(ENQUIRY_STATUSES) });
Object.assign(module.exports, { trackSchema, feedbackSchema, clientErrorSchema, analyticsQuery, feedbackListQuery, feedbackStatusBody });
