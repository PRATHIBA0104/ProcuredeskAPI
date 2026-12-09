const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Organization name is required'], trim: true, maxlength: 120 },
    // Counter for purchase order numbers (PO-0001, PO-0002 ...), one sequence per organization.
    poSeq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);
