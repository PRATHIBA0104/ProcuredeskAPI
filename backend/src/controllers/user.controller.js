const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/user.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, users: await userService.list(req.organizationId) });
});

exports.create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.user, req.body);
  res.status(201).json({ success: true, user });
});

exports.update = asyncHandler(async (req, res) => {
  const user = await userService.update(req.user, req.params.id, req.body);
  res.json({ success: true, user });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  await userService.resetPassword(req.user, req.params.id, req.body.newPassword);
  res.json({ success: true, message: 'Password updated' });
});
