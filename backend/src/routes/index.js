const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, status: 'ok' }));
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
