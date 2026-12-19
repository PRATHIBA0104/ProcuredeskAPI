const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/negotiation.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await service.list(req.organizationId, req.query)) });
});

exports.create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, negotiation: await service.create(req.user, req.body) });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, negotiation: await service.getById(req.organizationId, req.params.id) });
});

exports.update = asyncHandler(async (req, res) => {
  res.json({ success: true, negotiation: await service.update(req.user, req.params.id, req.body) });
});

exports.addOffer = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, negotiation: await service.addOffer(req.user, req.params.id, req.body) });
});

exports.changeStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, negotiation: await service.changeStatus(req.user, req.params.id, req.body) });
});
