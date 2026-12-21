const mongoose = require('mongoose');
const { Schema } = mongoose;
const { ENQUIRY_STATUSES } = require('./Cms');

// First-party, privacy-light analytics. No IP address, no user agent and no cookies are stored:
// a visitor is a random id the browser makes up for itself.
const EVENT_TYPES = ['pageview', 'signup', 'enquiry', 'application'];
const DAY = 24 * 60 * 60;

const analyticsEventSchema = new Schema(
  {
    type: { type: String, enum: EVENT_TYPES, required: true },
    visitorId: { type: String, required: true, maxlength: 64 },
    path: { type: String, default: '/', maxlength: 200 },
    source: { type: String, default: 'direct', maxlength: 80 }, // utm_source, else the referring site, else "direct"
    createdAt: { type: Date, default: Date.now, expires: 400 * DAY }, // old rows delete themselves
  },
  { versionKey: false }
);
analyticsEventSchema.index({ type: 1, createdAt: -1 });
analyticsEventSchema.index({ visitorId: 1, createdAt: 1 });

const feedbackSchema = new Schema(
  {
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    page: { type: String, trim: true, maxlength: 200, default: '' },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'new' },
  },
  { timestamps: true }
);

const errorLogSchema = new Schema(
  {
    source: { type: String, enum: ['server', 'browser'], required: true },
    message: { type: String, maxlength: 300, required: true },
    route: { type: String, maxlength: 200, default: '' },
    status: { type: Number },
    createdAt: { type: Date, default: Date.now, expires: 30 * DAY },
  },
  { versionKey: false }
);

const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
module.exports = {
  EVENT_TYPES,
  AnalyticsEvent: model('AnalyticsEvent', analyticsEventSchema),
  Feedback: model('Feedback', feedbackSchema),
  ErrorLog: model('ErrorLog', errorLogSchema),
};
