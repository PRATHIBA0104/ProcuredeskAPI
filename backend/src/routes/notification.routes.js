const router = require('express').Router();
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/notification.controller');
const { z } = require('zod');

const idParams = z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id') });

// Every signed-in user (including viewers) can read their own notifications.
router.use(authenticate);
router.get('/', ctrl.list);
router.get('/unread-count', ctrl.unreadCount);
router.post('/read-all', ctrl.markAllRead);
router.post('/:id/read', validate(idParams, 'params'), ctrl.markRead);

module.exports = router;
