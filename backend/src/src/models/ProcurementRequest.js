const mongoose = require('mongoose');
const { VENDOR_CATEGORIES } = require('./Vendor');

const REQUEST_STATUSES = ['draft', 'submitted', 'approved', 'rejected', 'ordered', 'closed', 'cancelled'];

const quoteSchema = new mongoose.Schema(
  {
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    amount: { type: Number, required: true, min: 0 },
    deliveryDays: { type: Number, min: 0, max: 1000 },
    validUntil: { type: Date },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const requestSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 2, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000 },
    category: { type: String, enum: VENDOR_CATEGORIES, default: 'other' },
    estimatedCost: { type: Number, required: [true, 'Estimated cost is required'], min: 0 },
    neededBy: { type: Date },
    status: { type: String, enum: REQUEST_STATUSES, default: 'draft' },
    quotes: { type: [quoteSchema], default: [] },
    selectedQuoteId: { type: mongoose.Schema.Types.ObjectId },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedByName: { type: String },
    decision: {
      outcome: { type: String, enum: ['approved', 'rejected'] },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: { type: String },
      at: { type: Date },
      note: { type: String, trim: true, maxlength: 500 },
    },
  },
  { timestamps: true }
);

requestSchema.index({ organizationId: 1, status: 1, createdAt: -1 });

requestSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('ProcurementRequest', requestSchema);
module.exports.REQUEST_STATUSES = REQUEST_STATUSES;
