const mongoose = require('mongoose');

const PO_STATUSES = ['ordered', 'received'];

// The purchase and cost record: what was ordered, from whom, for how much, and what was finally invoiced.
const purchaseOrderSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    poNumber: { type: String, required: true },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProcurementRequest', required: true },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    title: { type: String, required: true, maxlength: 150 },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: PO_STATUSES, default: 'ordered' },
    orderedAt: { type: Date, default: Date.now },
    receivedAt: { type: Date },
    invoiceNumber: { type: String, trim: true, maxlength: 60 },
    invoiceAmount: { type: Number, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

purchaseOrderSchema.index({ organizationId: 1, poNumber: 1 }, { unique: true });
purchaseOrderSchema.index({ organizationId: 1, requestId: 1 }, { unique: true }); // one order per request

purchaseOrderSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('PurchaseOrder', purchaseOrderSchema);
module.exports.PO_STATUSES = PO_STATUSES;
