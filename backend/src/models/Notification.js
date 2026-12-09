const mongoose = require('mongoose');

// One notification per event per organization. Everyone in the organization sees it;
// `readBy` records which users have opened it. `dedupeKey` stops the same alert being created twice.
const notificationSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    type: { type: String, enum: ['notice_deadline', 'expiry', 'negotiation', 'procurement'], required: true },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 400 },
    link: { type: String, maxlength: 200 },
    dedupeKey: { type: String, required: true, maxlength: 200 },
    readBy: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ organizationId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ organizationId: 1, createdAt: -1 });

notificationSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Notification', notificationSchema);
