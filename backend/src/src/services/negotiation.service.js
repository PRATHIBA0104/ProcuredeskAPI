const Negotiation = require('../models/Negotiation');
const Vendor = require('../models/Vendor');
const Contract = require('../models/Contract');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activity.service');
const { notify } = require('./notification.service');
const { computeSavings, TRANSITIONS, APPROVER_ONLY } = require('./negotiation.savings');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const APPROVERS = ['admin', 'manager'];
const LABEL = { draft: 'draft', in_progress: 'in progress', agreed: 'agreed', approved: 'approved', rejected: 'rejected', cancelled: 'cancelled' };

// Every query includes organizationId (tenancy). Another organization's record is "not found", never "forbidden".
async function findOwned(organizationId, id) {
  const n = await Negotiation.findOne({ _id: id, organizationId });
  if (!n) throw new AppError('Negotiation not found', 404);
  return n;
}

async function present(n) {
  const [vendor, contract] = await Promise.all([
    Vendor.findById(n.vendorId).select('name category').lean(),
    n.contractId ? Contract.findById(n.contractId).select('title endDate annualValue').lean() : null,
  ]);
  return {
    ...n.toJSON(),
    vendor: vendor ? { _id: vendor._id, name: vendor.name, category: vendor.category } : null,
    contract: contract ? { _id: contract._id, title: contract.title, endDate: contract.endDate, annualValue: contract.annualValue } : null,
    savings: computeSavings(n),
  };
}

async function create(user, body) {
  const vendor = await Vendor.findOne({ _id: body.vendorId, organizationId: user.organizationId });
  if (!vendor) throw new AppError('Vendor not found', 404);

  let baseline = body.baselineValue;
  if (body.contractId) {
    const contract = await Contract.findOne({ _id: body.contractId, organizationId: user.organizationId });
    if (!contract) throw new AppError('Contract not found', 404);
    if (String(contract.vendorId) !== String(vendor._id)) {
      throw new AppError('This contract belongs to a different vendor', 400, [{ field: 'contractId', message: 'This contract belongs to a different vendor' }]);
    }
    if (baseline == null) baseline = contract.annualValue;
  }
  if (baseline == null) {
    throw new AppError('Validation failed', 400, [{ field: 'baselineValue', message: 'Enter the current annual value, or pick a contract that has one' }]);
  }

  const n = await Negotiation.create({
    organizationId: user.organizationId,
    vendorId: vendor._id,
    contractId: body.contractId,
    title: body.title,
    baselineValue: baseline,
    targetValue: body.targetValue,
    benchmarkValue: body.benchmarkValue,
    notes: body.notes,
    createdBy: user._id,
  });
  await logActivity(user, { action: 'create', entityType: 'negotiation', entityId: n._id, summary: `${user.name} opened the negotiation "${n.title}" with ${vendor.name}` });
  return present(n);
}

async function list(organizationId, { page, limit, status, vendorId, search }) {
  const filter = { organizationId };
  if (status) filter.status = status;
  if (vendorId) filter.vendorId = vendorId;
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');

  const [rows, total] = await Promise.all([
    Negotiation.find(filter)
      .sort({ updatedAt: -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Negotiation.countDocuments(filter),
  ]);

  const vendors = await Vendor.find({ _id: { $in: rows.map((r) => r.vendorId) }, organizationId }).select('name').lean();
  const nameById = new Map(vendors.map((v) => [String(v._id), v.name]));
  const data = rows.map((n) => ({
    ...n.toJSON(),
    vendor: { _id: n.vendorId, name: nameById.get(String(n.vendorId)) || 'Unknown vendor' },
    offerCount: n.offers.length,
    savings: computeSavings(n),
  }));
  return { data, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

async function getById(organizationId, id) {
  return present(await findOwned(organizationId, id));
}

async function update(user, id, changes) {
  const n = await findOwned(user.organizationId, id);
  if (!['draft', 'in_progress'].includes(n.status)) throw new AppError('Only draft or in-progress negotiations can be edited', 409);
  if (changes.baselineValue != null && n.status !== 'draft') {
    throw new AppError('The current annual value can only be changed while the negotiation is a draft', 409);
  }
  Object.assign(n, changes);
  await n.save();
  await logActivity(user, { action: 'update', entityType: 'negotiation', entityId: n._id, summary: `${user.name} updated the negotiation "${n.title}"` });
  return present(n);
}

async function addOffer(user, id, { party, amount, note }) {
  const n = await findOwned(user.organizationId, id);
  if (n.status !== 'in_progress') throw new AppError('Offers can only be recorded while the negotiation is in progress', 409);
  n.offers.push({ party, amount, note, createdBy: user._id, createdByName: user.name });
  await n.save();
  await logActivity(user, {
    action: 'offer',
    entityType: 'negotiation',
    entityId: n._id,
    summary: `${user.name} recorded ${party === 'us' ? 'our offer' : "the vendor's offer"} of ₹${amount.toLocaleString('en-IN')} on "${n.title}"`,
  });
  return present(n);
}

async function changeStatus(user, id, { status, finalValue, note }) {
  const n = await findOwned(user.organizationId, id);
  if (!TRANSITIONS[n.status].includes(status)) {
    throw new AppError(`A ${LABEL[n.status]} negotiation cannot move to ${LABEL[status]}`, 409);
  }
  // Approving or rejecting an agreed outcome is a decision with money attached, so it needs a manager or admin.
  if (APPROVER_ONLY.includes(status) && !APPROVERS.includes(user.role)) {
    throw new AppError('Only a manager or admin can approve or reject an outcome', 403);
  }

  if (status === 'agreed') {
    if (finalValue == null) throw new AppError('Validation failed', 400, [{ field: 'finalValue', message: 'Enter the agreed annual value' }]);
    n.finalValue = finalValue;
  }
  if (status === 'in_progress') n.finalValue = undefined; // (re)opened: any earlier agreed value no longer stands
  if (APPROVER_ONLY.includes(status)) {
    n.decision = { outcome: status, by: user._id, byName: user.name, at: new Date(), note };
  }
  n.status = status;
  await n.save();

  const link = `/negotiations/${n._id}`;
  const actionByStatus = { approved: 'approve', rejected: 'reject' };
  await logActivity(user, {
    action: actionByStatus[status] || 'status_change',
    entityType: 'negotiation',
    entityId: n._id,
    summary: `${user.name} moved "${n.title}" to ${LABEL[status]}`,
  });
  if (status === 'agreed') {
    await notify(user.organizationId, {
      type: 'negotiation',
      severity: 'warning',
      title: `Negotiation awaiting approval: ${n.title}`,
      message: `${user.name} recorded an agreed value of ₹${n.finalValue.toLocaleString('en-IN')} a year. A manager or admin needs to approve or reject it.`,
      link,
      dedupeKey: `negotiation-agreed:${n._id}:${Date.now()}`,
    });
  } else if (status === 'approved' || status === 'rejected') {
    await notify(user.organizationId, {
      type: 'negotiation',
      severity: status === 'approved' ? 'info' : 'warning',
      title: `Negotiation ${LABEL[status]}: ${n.title}`,
      message: `${user.name} ${LABEL[status]} the outcome.${note ? ` Note: ${note}` : ''}`,
      link,
      dedupeKey: `negotiation-${status}:${n._id}:${Date.now()}`,
    });
  }
  return present(n);
}

module.exports = { create, list, getById, update, addOffer, changeStatus };
