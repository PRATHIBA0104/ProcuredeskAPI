const router = require('express').Router();
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/analytics.controller');
const v = require('../validators/analytics.validators');

// Read-only views over the organization's own data: every signed-in role may open them.
router.use(authenticate);
router.get('/spend', validate(v.spendQuery, 'query'), ctrl.spend);
router.get('/optimization', ctrl.optimization);
router.get('/reports/:type', validate(v.reportParams, 'params'), validate(v.reportQuery, 'query'), ctrl.report);

module.exports = router;
