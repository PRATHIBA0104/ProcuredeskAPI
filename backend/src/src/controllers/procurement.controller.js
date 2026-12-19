const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/procurement.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await service.list(req.organizationId, req.query)) });
});
exports.create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, request: await service.create(req.user, req.body) });
});
exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, request: await service.getById(req.organizationId, req.params.id) });
});
exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, request: await service.update(req.user, req.params.id, req.body) });
});
exports.addQuote = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, request: await service.addQuote(req.user, req.params.id, req.body) });
});
exports.removeQuote = asyncHandler(async (req, res) => {
  res.json({ success: true, request: await service.removeQuote(req.user, req.params.id, req.params.quoteId) });
});
exports.changeStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, request: await service.changeStatus(req.user, req.params.id, req.body) });
});
exports.selectQuote = asyncHandler(async (req, res) => {
  res.json({ success: true, request: await service.selectQuote(req.user, req.params.id, req.body.quoteId) });
});
exports.createOrder = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, ...(await service.createOrder(req.user, req.params.id)) });
});
exports.listOrders = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await service.listOrders(req.organizationId, req.query)) });
});
exports.receiveOrder = asyncHandler(async (req, res) => {
  res.json({ success: true, purchaseOrder: await service.receiveOrder(req.user, req.params.id, req.body) });
});
