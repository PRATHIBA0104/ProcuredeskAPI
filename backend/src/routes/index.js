const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, status: 'ok' }));
// For uptime monitors that should alert when the database is unreachable (503 means "down").
router.get('/health/ready', (req, res) => {
  const up = require('mongoose').connection.readyState === 1;
  res.status(up ? 200 : 503).json({ success: up, status: up ? 'ok' : 'database unavailable' });
});
router.use('/auth', require('./auth.routes'));
router.use('/vendors', require('./vendor.routes'));
router.use('/contracts', require('./contract.routes'));
router.use('/negotiations', require('./negotiation.routes'));
router.use('/procurement', require('./procurement.routes'));
router.use('/analytics', require('./analytics.routes'));
router.use('/users', require('./user.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/dashboard', require('./dashboard.routes'));
router.use('/cms', require('./cms.routes'));

module.exports = router;
