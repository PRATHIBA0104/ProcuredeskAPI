const AppError = require('../utils/AppError');
const { detectFileType, sanitizeFilename } = require('../utils/fileValidation');
const { detectImageType } = require('../utils/imageValidation');
const M = require('../models/Cms');
const { PAGE_DEFAULTS, STARTER_SERVICES, STARTER_FAQS } = require('./cms.defaults');
const { pageSchemas } = require('../validators/cms.validators');

const MODELS = { services: M.Service, posts: M.Post, jobs: M.Job, clients: M.Client, testimonials: M.Testimonial, faqs: M.Faq };
// Sort order for each collection (public and admin).
const SORTS = {
  services: { order: 1, createdAt: 1 },
  posts: { publishedAt: -1 },
  jobs: { createdAt: -1 },
  clients: { order: 1, name: 1 },
  testimonials: { order: 1, createdAt: -1 },
  faqs: { order: 1, createdAt: 1 },
};
const SEARCH_FIELDS = { services: ['title'], posts: ['title', 'excerpt'], jobs: ['title', 'department'], clients: ['name'], testimonials: ['authorName', 'company'], faqs: ['question'] };
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const slugify = (text) =>
  String(text).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';

async function uniqueSlug(Model, title, ignoreId) {
  const base = slugify(title);
  let slug = base;
  for (let n = 2; await Model.exists({ slug, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) }); n++) slug = `${base}-${n}`;
  return slug;
}

const page = (n) => Math.max(1, n || 1);
function pagination(total, p, limit) {
  return { page: p, limit, total, pages: Math.ceil(total / limit) };
}

// Public: published posts are visible once their publish date has arrived.
function publicFilter(name) {
  if (name === 'posts') return { published: true, publishedAt: { $lte: new Date() } };
  if (name === 'jobs') return { published: true, $or: [{ closingDate: null }, { closingDate: { $exists: false } }, { closingDate: { $gte: startOfToday() } }] };
  return { published: true };
}
function startOfToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// ---------- Pages ----------
async function getPage(key, { publicView = false } = {}) {
  const doc = await M.SitePage.findOne({ key }).lean();
  // Saved values are merged over the defaults so a newly added field always has a value.
  const data = { ...PAGE_DEFAULTS[key], ...(doc?.data || {}) };
  return publicView ? data : { data, updatedAt: doc?.updatedAt || null, isDefault: !doc };
}

async function savePage(user, key, body) {
  const data = pageSchemas[key].parse(body); // already validated by the route; parse again to strip unknown keys
  const doc = await M.SitePage.findOneAndUpdate({ key }, { data, updatedBy: user._id }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return { data: doc.data, updatedAt: doc.updatedAt, isDefault: false };
}

// ---------- Generic collections ----------
async function listPublic(name, query) {
  const Model = MODELS[name];
  const filter = publicFilter(name);
  if (query.category && ['faqs', 'posts'].includes(name)) filter.category = query.category;
  if (query.search && SEARCH_FIELDS[name]) filter.$and = [{ $or: SEARCH_FIELDS[name].map((f) => ({ [f]: new RegExp(escapeRegex(query.search), 'i') })) }];
  const p = page(query.page);
  const [data, total] = await Promise.all([
    Model.find(filter).sort(SORTS[name]).skip((p - 1) * query.limit).limit(query.limit).select(name === 'posts' ? '-body' : '').lean(),
    Model.countDocuments(filter),
  ]);
  return { data, pagination: pagination(total, p, query.limit) };
}

async function listAdmin(name, query) {
  const Model = MODELS[name];
  const filter = {};
  if (query.search) filter.$or = SEARCH_FIELDS[name].map((f) => ({ [f]: new RegExp(escapeRegex(query.search), 'i') }));
  const p = page(query.page);
  const [data, total] = await Promise.all([
    Model.find(filter).sort(SORTS[name]).skip((p - 1) * query.limit).limit(query.limit).select(name === 'posts' ? '-body' : '').lean(),
    Model.countDocuments(filter),
  ]);
  return { data, pagination: pagination(total, p, query.limit) };
}

async function getAdmin(name, id) {
  const doc = await MODELS[name].findById(id).lean();
  if (!doc) throw new AppError('Not found', 404);
  return doc;
}

async function create(name, body) {
  const Model = MODELS[name];
  const values = { ...body };
  if (values.closingDate === '') delete values.closingDate;
  if (Model.schema.path('slug')) values.slug = await uniqueSlug(Model, values.title);
  return Model.create(values);
}

async function update(name, id, body) {
  const Model = MODELS[name];
  const doc = await Model.findById(id);
  if (!doc) throw new AppError('Not found', 404);
  const values = { ...body };
  if (values.closingDate === '') values.closingDate = null;
  if (values.title && values.title !== doc.title && Model.schema.path('slug')) values.slug = await uniqueSlug(Model, values.title, doc._id);
  doc.set(values);
  await doc.save();
  return doc;
}

async function remove(name, id) {
  const doc = await MODELS[name].findByIdAndDelete(id);
  if (!doc) throw new AppError('Not found', 404);
}

async function getPublicBySlug(name, slug) {
  const doc = await MODELS[name].findOne({ slug, ...publicFilter(name) }).lean();
  if (!doc) throw new AppError('Not found', 404);
  return doc;
}

async function getPublicJob(id) {
  const doc = await M.Job.findOne({ _id: id, ...publicFilter('jobs') }).lean();
  if (!doc) throw new AppError('This job is no longer open', 404);
  return doc;
}

// ---------- Starter content ----------
async function loadStarter() {
  const created = { services: 0, faqs: 0 };
  if ((await M.Service.countDocuments()) === 0) {
    for (const s of STARTER_SERVICES) await M.Service.create({ ...s, slug: await uniqueSlug(M.Service, s.title) });
    created.services = STARTER_SERVICES.length;
  }
  if ((await M.Faq.countDocuments()) === 0) {
    await M.Faq.insertMany(STARTER_FAQS);
    created.faqs = STARTER_FAQS.length;
  }
  return created;
}

// ---------- Enquiries ----------
async function createEnquiry(body) {
  if (body.website) return { dropped: true }; // honeypot filled: pretend success, store nothing
  const { website, ...values } = body; // eslint-disable-line no-unused-vars
  await M.Enquiry.create(values);
  return { dropped: false };
}

async function listEnquiries(query) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.$or = ['name', 'email', 'subject'].map((f) => ({ [f]: new RegExp(escapeRegex(query.search), 'i') }));
  const p = page(query.page);
  const [data, total, unread] = await Promise.all([
    M.Enquiry.find(filter).sort({ createdAt: -1 }).skip((p - 1) * query.limit).limit(query.limit).lean(),
    M.Enquiry.countDocuments(filter),
    M.Enquiry.countDocuments({ status: 'new' }),
  ]);
  return { data, pagination: pagination(total, p, query.limit), unread };
}

async function setEnquiryStatus(id, status) {
  const doc = await M.Enquiry.findByIdAndUpdate(id, { status }, { new: true });
  if (!doc) throw new AppError('Enquiry not found', 404);
  return doc;
}
async function deleteEnquiry(id) {
  if (!(await M.Enquiry.findByIdAndDelete(id))) throw new AppError('Enquiry not found', 404);
}

// ---------- Job applications ----------
async function apply(jobId, body, file) {
  const job = await getPublicJob(jobId);
  if (body.website) return { dropped: true };
  const { website, ...values } = body; // eslint-disable-line no-unused-vars
  const doc = { ...values, jobId: job._id, jobTitle: job.title };
  if (file) {
    const type = detectFileType(file.buffer, file.originalname);
    if (!type) throw new AppError('The resume must be a real PDF, DOC or DOCX file', 400);
    if (file.size > RESUME_MAX) throw new AppError('The resume must be 5 MB or smaller', 400);
    doc.resume = { fileName: sanitizeFilename(file.originalname), mime: type.mime, size: file.size, data: file.buffer };
  }
  if (!doc.resume && !doc.resumeLink) throw new AppError('Attach your resume or paste a link to it', 400, [{ field: 'resumeLink', message: 'Attach your resume or paste a link to it' }]);
  if (await M.Application.exists({ jobId: job._id, email: doc.email })) {
    throw new AppError('You have already applied for this job with this email', 409, [{ field: 'email', message: 'You have already applied for this job' }]);
  }
  await M.Application.create(doc);
  return { dropped: false };
}
const RESUME_MAX = 5 * 1024 * 1024;

async function listApplications(query) {
  const filter = {};
  if (query.jobId) filter.jobId = query.jobId;
  if (query.status) filter.status = query.status;
  if (query.search) filter.$or = ['name', 'email', 'jobTitle'].map((f) => ({ [f]: new RegExp(escapeRegex(query.search), 'i') }));
  const p = page(query.page);
  const [data, total] = await Promise.all([
    M.Application.find(filter).sort({ createdAt: -1 }).skip((p - 1) * query.limit).limit(query.limit).lean(),
    M.Application.countDocuments(filter),
  ]);
  return { data, pagination: pagination(total, p, query.limit) };
}

async function setApplicationStatus(id, status) {
  const doc = await M.Application.findByIdAndUpdate(id, { status }, { new: true });
  if (!doc) throw new AppError('Application not found', 404);
  return doc;
}
async function deleteApplication(id) {
  if (!(await M.Application.findByIdAndDelete(id))) throw new AppError('Application not found', 404);
}
async function getResume(id) {
  const doc = await M.Application.findById(id).select('+resume.data');
  if (!doc || !doc.resume?.data) throw new AppError('No resume file on this application', 404);
  return doc.resume;
}

// ---------- Media ----------
async function saveImage(user, file) {
  if (!file) throw new AppError('Choose an image to upload', 400);
  const mime = detectImageType(file.buffer);
  if (!mime) throw new AppError('Only real PNG, JPG, GIF or WebP images are allowed', 400);
  const doc = await M.Media.create({ fileName: sanitizeFilename(file.originalname), mime, size: file.size, data: file.buffer, uploadedBy: user._id });
  return { _id: doc._id, url: `/api/v1/cms/public/media/${doc._id}`, fileName: doc.fileName, size: doc.size };
}
async function getImage(id) {
  const doc = await M.Media.findById(id).select('+data');
  if (!doc) throw new AppError('Image not found', 404);
  return doc;
}
async function listImages() {
  const docs = await M.Media.find().sort({ createdAt: -1 }).limit(60).lean();
  return docs.map((d) => ({ _id: d._id, url: `/api/v1/cms/public/media/${d._id}`, fileName: d.fileName, size: d.size, createdAt: d.createdAt }));
}
async function deleteImage(id) {
  if (!(await M.Media.findByIdAndDelete(id))) throw new AppError('Image not found', 404);
}

// ---------- Admin overview ----------
async function overview() {
  const [services, posts, jobs, clients, testimonials, faqs, newEnquiries, newApplications] = await Promise.all([
    M.Service.countDocuments(), M.Post.countDocuments(), M.Job.countDocuments(), M.Client.countDocuments(),
    M.Testimonial.countDocuments(), M.Faq.countDocuments(), M.Enquiry.countDocuments({ status: 'new' }), M.Application.countDocuments({ status: 'new' }),
  ]);
  const newFeedback = await require('../models/Analytics').Feedback.countDocuments({ status: 'new' });
  return { services, posts, jobs, clients, testimonials, faqs, newEnquiries, newApplications, newFeedback };
}

module.exports = {
  getPage, savePage, listPublic, listAdmin, getAdmin, create, update, remove, getPublicBySlug, getPublicJob, loadStarter,
  createEnquiry, listEnquiries, setEnquiryStatus, deleteEnquiry, apply, listApplications, setApplicationStatus,
  deleteApplication, getResume, saveImage, getImage, listImages, deleteImage, overview,
};
