const router = require('express').Router();
const validate = require('../middleware/validate');
const { authenticate, authorize, ROLES } = require('../middleware/auth');
const ctrl = require('../controllers/user.controller');
const v = require('../validators/user.validators');

router.use(authenticate);
// Managing people is an admin-only job. authorize runs before validation, so non-admins learn nothing.
router.use(authorize(ROLES.ADMIN));

router.get('/', ctrl.list);
router.post('/', validate(v.createUserSchema), ctrl.create);
router.patch('/:id', validate(v.userIdParams, 'params'), validate(v.updateUserSchema), ctrl.update);
router.post('/:id/reset-password', validate(v.userIdParams, 'params'), validate(v.resetPasswordSchema), ctrl.resetPassword);

module.exports = router;
