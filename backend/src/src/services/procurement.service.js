const ProcurementRequest = require('../models/ProcurementRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const Organization = require('../models/Organization');
const Vendor = require('../models/Vendor');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activity.service');
const { notify } = require('./notification.service');
const { compareQuotes, TRANSITIONS, APPROVER_ONLY, QUOTE_EDITABLE } = require('./procurement.compare');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const APPROVERS = ['admin', 'manager'];
const fmt = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Tenancy: every query includes organizationId; other organizations' records are "not found".
async function findOwned(organizationId, id) {
  const r = await ProcurementRequest.findOne({ _id: id, organizationId });
  if (!r) throw new AppError('Procurement request not found', 404);
  return r;
}

async function present(r) {
  const vendorIds = r.quotes.map((q) => q.vendorId);
  const vendors = await Vendor.find({ _id: { $in: vendorIds }, organizationId: r.organizationId }).select('name').lean();
  const nameById = new Map(vendors.map((v) => [String(v._id), v.name]));
  const quotes = r.quotes.map((q) => ({ ...q.toJSON(), vendorName: nameById.get(String(q.vendorId)) || 'Unknown vendor' }));
  const comparison = compareQuotes(quotes.map((q) => ({ ...q, _id: String(q._id) })), r.estimatedCost);
  const order = await PurchaseOrder.findOne({ organizationId: r.organizationId, requestId: r._id }).lean();
  return { ...r.toJSON(), quotes, comparison, purchaseOrder: order || null };
}

async function create(user, body) {
  const r = await ProcurementRequest.create({ ...body, organizationId: user.organizationId, requestedBy: user._id, requestedByName: user.name });
  await logActivity(user, { action: 'create', entityType: 'procurement', entityId: r._id, summary: `${user.name} created the purchase request "${r.title}"` });
  return present(r);
}

async function list(organizationId, { page, limit, status, search }) {
  const filter = { organizationId };
  if (status) filter.status = status;
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');
  const [rows, total] = await Promise.all([
    ProcurementRequest.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    ProcurementRequest.countDocuments(filter),
  ]);
  const data = rows.map((r) => {
    const amounts = r.quotes.map((q) => q.amount);
    return { ...r.toJSON(), quoteCount: r.quotes.length, lowestQuote: amounts.length ? Math.min(...amounts) : null };
  });
  return { data, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

async function getById(organizationId, id) {
  return present(await findOwned(organizationId, id));
}

async function update(user, id, changes) {
  const r = await findOwned(user.organizationId, id);
  if (!['draft', 'rejected'].includes(r.status)) throw new AppError('Only a draft or rejected request can be edited', 409);
  Object.assign(r, changes);
  await r.save();
  await logActivity(user, { action: 'update', entityType: 'procurement', entityId: r._id, summary: `${user.name} updated the purchase request "${r.title}"` });
  return present(r);
}

async function addQuote(user, id, body) {
  const r = await findOwned(user.organizationId, id);
  if (!QUOTE_EDITABLE.includes(r.status)) throw new AppError('Quotes can no longer be changed for this request', 409);
  const vendor = await Vendor.findOne({ _id: body.vendorId, organizationId: user.organizationId });
  if (!vendor) throw new AppError('Vendor not found', 404);
  if (r.quotes.some((q) => String(q.vendorId) === String(vendor._id))) {
    throw new AppError('This vendor already has a quote on this request. Remove it first to enter a new one.', 409);
  }
  r.quotes.push({ ...body, createdBy: user._id });
  await r.save();
  await logActivity(user, { action: 'update', entityType: 'procurement', entityId: r._id, summary: `${user.name} added a quote of ${fmt(body.amount)} from ${vendor.name} on "${r.title}"` });
  return present(r);
}

async function removeQuote(user, id, quoteId) {
  const r = await findOwned(user.organizationId, id);
  if (!QUOTE_EDITABLE.includes(r.status)) throw new AppError('Quotes can no longer be changed for this request', 409);
  if (!r.quotes.id(quoteId)) throw new AppError('Quote not found', 404);
  r.quotes = r.quotes.filter((q) => String(q._id) !== String(quoteId)); // rewrite the array (portable across MongoDB-compatible servers)
  if (String(r.selectedQuoteId) === String(quoteId)) r.selectedQuoteId = undefined;
  await r.save();
  return present(r);
}

async function changeStatus(user, id, { status, note }) {
  const r = await findOwned(user.organizationId, id);
  if (!TRANSITIONS[r.status].includes(status)) throw new AppError(`A ${r.status} request cannot move to ${status}`, 409);
  if (APPROVER_ONLY.includes(status) && !APPROVERS.includes(user.role)) {
    throw new AppError('Only a manager or admin can approve or reject a request', 403);
  }
  if (status === 'submitted' && r.quotes.length === 0) {
    // Approvers need something to compare, so a request goes to approval with at least one quote.
    throw new AppError('Add at least one vendor quote before submitting for approval', 400, [{ field: 'quotes', message: 'Add at least one vendor quote' }]);
  }
  if (APPROVER_ONLY.includes(status)) r.decision = { outcome: status, by: user._id, byName: user.name, at: new Date(), note };
  if (status === 'draft') r.decision = undefined; // reworked after a rejection
  r.status = status;
  await r.save();

  await logActivity(user, {
    action: status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'status_change',
    entityType: 'procurement',
    entityId: r._id,
    summary: `${user.name} moved the purchase request "${r.title}" to ${status}`,
  });
  const link = `/procurement/${r._id}`;
  if (status === 'submitted') {
    await notify(user.organizationId, {
      type: 'procurement', severity: 'warning', title: `Purchase request awaiting approval: ${r.title}`,
      message: `${user.name} submitted a request with an estimated cost of ${fmt(r.estimatedCost)}.`, link, dedupeKey: `procurement-submitted:${r._id}:${Date.now()}`,
    });
  } else if (APPROVER_ONLY.includes(status)) {
    await notify(user.organizationId, {
      type: 'procurement', severity: status === 'approved' ? 'info' : 'warning', title: `Purchase request ${status}: ${r.title}`,
      message: `${user.name} ${status} this request.${note ? ` Note: ${note}` : ''}`, link, dedupeKey: `procurement-${status}:${r._id}:${Date.now()}`,
    });
  }
  return present(r);
}

async function selectQuote(user, id, quoteId) {
  const r = await findOwned(user.organizationId, id);
  if (r.status !== 'approved') throw new AppError('A quote can be chosen once the request is approved', 409);
  if (!r.quotes.id(quoteId)) throw new AppError('Quote not found', 404);
  r.selectedQuoteId = quoteId;
  await r.save();
  return present(r);
}

async function nextPoNumber(organizationId) {
  const org = await Organization.findOneAndUpdate({ _id: organizationId }, { $inc: { poSeq: 1 } }, { returnDocument: 'after' });
  return `PO-${String(org.poSeq).padStart(4, '0')}`;
}

// Creating the purchase order is what turns an approved request into an order.
async function createOrder(user, id) {
  const r = await findOwned(user.organizationId, id);
  if (r.status !== 'approved') throw new AppError('Only an approved request can be ordered', 409);
  const quote = r.selectedQuoteId && r.quotes.id(r.selectedQuoteId);
  if (!quote) throw new AppError('Choose the winning quote before ordering', 400, [{ field: 'selectedQuoteId', message: 'Choose a quote first' }]);

  const po = await PurchaseOrder.create({
    organizationId: user.organizationId,
    poNumber: await nextPoNumber(user.organizationId),
    requestId: r._id,
    vendorId: quote.vendorId,
    title: r.title,
    amount: quote.amount,
    createdBy: user._id,
  });
  r.status = 'ordered';
  await r.save();
  await logActivity(user, { action: 'create', entityType: 'purchase_order', entityId: po._id, summary: `${user.name} raised ${po.poNumber} for "${r.title}" (${fmt(po.amount)})` });
  return { request: await present(r), purchaseOrder: po };
}

async function listOrders(organizationId, { page, limit, status }) {
  const filter = { organizationId };
  if (status) filter.status = status;
  const [rows, total] = await Promise.all([
    PurchaseOrder.find(filter).sort({ orderedAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    PurchaseOrder.countDocuments(filter),
  ]);
  const vendors = await Vendor.find({ _id: { $in: rows.map((o) => o.vendorId) }, organizationId }).select('name').lean();
  const nameById = new Map(vendors.map((v) => [String(v._id), v.name]));
  const data = rows.map(({ __v, ...o }) => ({ ...o, vendorName: nameById.get(String(o.vendorId)) || 'Unknown vendor' }));
  return { data, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

async function receiveOrder(user, id, { invoiceNumber, invoiceAmount }) {
  const po = await PurchaseOrder.findOne({ _id: id, organizationId: user.organizationId });
  if (!po) throw new AppError('Purchase order not found', 404);
  if (po.status !== 'ordered') throw new AppError('This order has already been received', 409);
  po.status = 'received';
  po.receivedAt = new Date();
  if (invoiceNumber) po.invoiceNumber = invoiceNumber;
  if (invoiceAmount != null) po.invoiceAmount = invoiceAmount;
  await po.save();
  await ProcurementRequest.updateOne({ _id: po.requestId, organizationId: user.organizationId }, { status: 'closed' });
  await logActivity(user, { action: 'update', entityType: 'purchase_order', entityId: po._id, summary: `${user.name} marked ${po.poNumber} as received` });
  return po;
}

module.exports = { create, list, getById, update, addQuote, removeQuote, changeStatus, selectQuote, createOrder, listOrders, receiveOrder };
