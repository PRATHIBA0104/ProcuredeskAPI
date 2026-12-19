const router = require('express').Router();
const validate = require('../middleware/validate');
const { authenticate, authorize, ROLES, WRITE_ROLES } = require('../middleware/auth');
const ctrl = require('../controllers/procurement.controller');
const v = require('../validators/procurement.validators');

const MANAGERS = [ROLES.ADMIN, ROLES.MANAGER];

router.use(authenticate);

// Purchase orders are declared before "/:id" so that "orders" is not read as a request id.
router.get('/orders', validate(v.listOrdersQuery, 'query'), ctrl.listOrders);
router.post('/orders/:id/receive', authorize(...WRITE_ROLES), validate(v.idParams, 'params'), validate(v.receiveSchema), ctrl.receiveOrder);

router.get('/', validate(v.listRequestsQuery, 'query'), ctrl.list);
router.post('/', authorize(...WRITE_ROLES), validate(v.createRequestSchema), ctrl.create);
router.get('/:id', validate(v.idParams, 'params'), ctrl.get);
router.patch('/:id', authorize(...WRITE_ROLES), validate(v.idParams, 'params'), validate(v.updateRequestSchema), ctrl.update);

router.post('/:id/quotes', authorize(...WRITE_ROLES), validate(v.idParams, 'params'), validate(v.quoteSchema), ctrl.addQuote);
router.delete('/:id/quotes/:quoteId', authorize(...WRITE_ROLES), validate(v.quoteParams, 'params'), ctrl.removeQuote);

// Approving or rejecting is checked in the service (manager/admin); other moves are open to any writer.
router.post('/:id/status', authorize(...WRITE_ROLES), validate(v.idParams, 'params'), validate(v.changeStatusSchema), ctrl.changeStatus);
// Choosing the winner and placing the order commit money, so they are manager/admin only.
router.post('/:id/select-quote', authorize(...MANAGERS), validate(v.idParams, 'params'), validate(v.selectQuoteSchema), ctrl.selectQuote);
router.post('/:id/order', authorize(...MANAGERS), validate(v.idParams, 'params'), ctrl.createOrder);

module.exports = router;
