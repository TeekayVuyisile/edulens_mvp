import express from 'express';
import { query } from 'express-validator';
import { protect } from '../middleware/authMiddleware.js';
import { validate, validateUuidParams } from '../middleware/validationMiddleware.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationsController.js';

// Every signed-in user has their own notifications.
const router = express.Router();

validateUuidParams(router, ['notificationId']);

router.use(protect());

router.get('/', validate([
  query('unread').optional().isIn(['true', 'false']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
]), listNotifications);
router.post('/read-all', markAllNotificationsRead);
router.post('/:notificationId/read', markNotificationRead);

export default router;
