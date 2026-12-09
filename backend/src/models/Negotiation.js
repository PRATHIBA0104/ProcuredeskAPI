const mongoose = require('mongoose');

const NEGOTIATION_STATUSES = ['draft', 'in_progress', 'agreed', 'approved', 'rejected', 'cancelled'];

const offerSchema = new mongoose.Schema(
  {
    party: { type: String, enum: ['us', 'vendor'], required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// All values are ANNUAL contract values in rupees, so that offers, target and baseline compare like with like.
const negotiationSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    contractId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contract' },
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 2, maxlength: 150 },
    status: { type: String, enum: NEGOTIATION_STATUSES, default: 'draft' },
    baselineValue: { type: Number, required: [true, 'Current annual value is required'], min: 0 },
    targetValue: { type: Number, min: 0 },
    benchmarkValue: { type: Number, min: 0 },
    finalValue: { type: Number, min: 0 },
    offers: { type: [offerSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 2000 },
    decision: {
      outcome: { type: String, enum: ['approved', 'rejected'] },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: { type: String },
      at: { type: Date },
      note: { type: String, trim: true, maxlength: 500 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

negotiationSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
negotiationSchema.index({ organizationId: 1, vendorId: 1 });

negotiationSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Negotiation', negotiationSchema);
module.exports.NEGOTIATION_STATUSES = NEGOTIATION_STATUSES;
