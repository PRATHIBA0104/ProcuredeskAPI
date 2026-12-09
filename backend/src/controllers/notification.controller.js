const asyncHandler = require('../utils/asyncHandler');
const notificationService = require('../services/notification.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await notificationService.list(req.user)) });
});

exports.unreadCount = asyncHandler(async (req, res) => {
  res.json({ success: true, unreadCount: await notificationService.unreadCount(req.user) });
});

exports.markRead = asyncHandler(async (req, res) => {
  await notificationService.markRead(req.user, req.params.id);
  res.json({ success: true });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllRead(req.user);
  res.json({ success: true });
});
