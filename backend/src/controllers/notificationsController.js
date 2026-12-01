import Notification from '../models/Notification.js';
import { notFound } from '../utils/httpError.js';
import { ok, pageParams } from '../utils/respond.js';

// /api/notifications: the signed-in user's own notifications.

// GET /api/notifications?unread=true&page=
export const listNotifications = async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const { notifications, unreadCount, total } = await Notification.list(req.user.userId, {
    unread: req.query.unread === 'true',
    page,
    limit,
  });
  ok(res, {
    notifications,
    unread_count: unreadCount,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
};

// POST /api/notifications/:notificationId/read
export const markNotificationRead = async (req, res) => {
  if (!(await Notification.markRead(req.params.notificationId, req.user.userId))) {
    throw notFound('Notification not found');
  }
  ok(res, undefined, 'Marked as read');
};

// POST /api/notifications/read-all
export const markAllNotificationsRead = async (req, res) => {
  await Notification.markAllRead(req.user.userId);
  ok(res, undefined, 'All caught up');
};
