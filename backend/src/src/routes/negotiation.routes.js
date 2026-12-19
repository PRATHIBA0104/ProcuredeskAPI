const router = require('express').Router();
const validate = require('../middleware/validate');
const { authenticate, authorize, WRITE_ROLES } = require('../middleware/auth');
const ctrl = require('../controllers/negotiation.controller');
const v = require('../validators/negotiation.validators');

router.use(authenticate);

router.get('/', validate(v.listNegotiationsQuery, 'query'), ctrl.list);
router.post('/', authorize(...WRITE_ROLES), validate(v.createNegotiationSchema), ctrl.create);
router.get('/:id', validate(v.negotiationIdParams, 'params'), ctrl.get);
router.patch('/:id', authorize(...WRITE_ROLES), validate(v.negotiationIdParams, 'params'), validate(v.updateNegotiationSchema), ctrl.update);
router.post('/:id/offers', authorize(...WRITE_ROLES), validate(v.negotiationIdParams, 'params'), validate(v.offerSchema), ctrl.addOffer);
// Any writer can move a negotiation along; approving or rejecting an outcome is checked in the service (manager/admin).
router.post('/:id/status', authorize(...WRITE_ROLES), validate(v.negotiationIdParams, 'params'), validate(v.changeStatusSchema), ctrl.changeStatus);

module.exports = router;
