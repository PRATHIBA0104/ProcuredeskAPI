const mongoose = require('mongoose');
const { Schema } = mongoose;

// Website content is shared by the whole platform, so none of these models has an organizationId.
// Who may change it is decided by requireSiteEditor, not by tenancy.

const PAGE_KEYS = ['home', 'about', 'contact', 'footer', 'privacy', 'terms'];

// One document per page. `data` is validated by a zod schema per page key before it is saved.
const sitePageSchema = new Schema(
  { key: { type: String, enum: PAGE_KEYS, required: true, unique: true }, data: { type: Schema.Types.Mixed, required: true }, updatedBy: { type: Schema.Types.ObjectId, ref: 'User' } },
  { timestamps: true, minimize: false }
);

const serviceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true },
    summary: { type: String, trim: true, maxlength: 300, default: '' },
    description: { type: String, trim: true, maxlength: 8000, default: '' },
    features: { type: [String], default: [] },
    priceLabel: { type: String, trim: true, maxlength: 80, default: '' },
    priceNote: { type: String, trim: true, maxlength: 200, default: '' },
    imageUrl: { type: String, trim: true, maxlength: 300, default: '' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const postSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true },
    excerpt: { type: String, trim: true, maxlength: 300, default: '' },
    body: { type: String, trim: true, maxlength: 30000, default: '' },
    coverUrl: { type: String, trim: true, maxlength: 300, default: '' },
    category: { type: String, enum: ['insight', 'industry', 'news', 'announcement'], default: 'insight' },
    author: { type: String, trim: true, maxlength: 100, default: '' },
    publishedAt: { type: Date, default: Date.now },
    published: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const JOB_TYPES = ['full_time', 'part_time', 'internship', 'contract'];
const jobSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, trim: true, maxlength: 80, default: '' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    type: { type: String, enum: JOB_TYPES, default: 'full_time' },
    description: { type: String, trim: true, maxlength: 8000, default: '' },
    requirements: { type: [String], default: [] },
    closingDate: { type: Date },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const APPLICATION_STATUSES = ['new', 'reviewing', 'shortlisted', 'rejected', 'hired'];
const applicationSchema = new Schema(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    jobTitle: { type: String, required: true }, // kept so the application still reads well if the job is deleted
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    coverNote: { type: String, trim: true, maxlength: 3000, default: '' },
    resumeLink: { type: String, trim: true, maxlength: 300, default: '' },
    resume: {
      fileName: String,
      mime: String,
      size: Number,
      data: { type: Buffer, select: false },
    },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'new' },
  },
  { timestamps: true }
);
applicationSchema.index({ jobId: 1, email: 1 });

const clientSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    kind: { type: String, enum: ['client', 'partner'], default: 'client' },
    logoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    websiteUrl: { type: String, trim: true, maxlength: 300, default: '' },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const testimonialSchema = new Schema(
  {
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    authorRole: { type: String, trim: true, maxlength: 100, default: '' },
    company: { type: String, trim: true, maxlength: 100, default: '' },
    quote: { type: String, required: true, trim: true, maxlength: 1500 },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    photoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const faqSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 250 },
    answer: { type: String, required: true, trim: true, maxlength: 3000 },
    category: { type: String, trim: true, maxlength: 60, default: 'General' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ENQUIRY_STATUSES = ['new', 'read', 'resolved'];
const enquirySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    subject: { type: String, trim: true, maxlength: 150, default: '' },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'new' },
  },
  { timestamps: true }
);

// Images uploaded by the admin team. Stored in MongoDB (not on disk) because free hosting disks are wiped on restart.
const mediaSchema = new Schema(
  {
    fileName: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true, select: false },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

module.exports = {
  PAGE_KEYS,
  JOB_TYPES,
  APPLICATION_STATUSES,
  ENQUIRY_STATUSES,
  SitePage: model('SitePage', sitePageSchema),
  Service: model('Service', serviceSchema),
  Post: model('Post', postSchema),
  Job: model('Job', jobSchema),
  Application: model('Application', applicationSchema),
  Client: model('Client', clientSchema),
  Testimonial: model('Testimonial', testimonialSchema),
  Faq: model('Faq', faqSchema),
  Enquiry: model('Enquiry', enquirySchema),
  Media: model('Media', mediaSchema),
};
