import pool from '../../config/database.js';
import Announcement from '../../models/Announcement.js';
import Notification from '../../models/Notification.js';
import { appPath, notify } from '../../services/notifications.js';
import { HttpError, badRequest, notFound } from '../../utils/httpError.js';
import { created, ok, pageParams } from '../../utils/respond.js';
import { publishAnnouncement } from '../../services/realtime.js';

// /api/messages/announcements: from a teacher or school admin to the parents
// of a class, or (school admins only) to every parent at the school.

export const ANNOUNCEMENTS_PER_DAY = 10;

const pagination = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

const findOr404 = async (user, announcementId) => {
  const announcement = await Announcement.find(user, announcementId);
  if (!announcement) throw notFound('Announcement not found');
  return announcement;
};

/** The class an announcement goes to, checked against the author's role. Null means the whole school. */
const targetClass = async (user, classId) => {
  if (!classId) {
    if (user.role === 'teacher') {
      throw badRequest('Choose a class', { errors: [{ path: 'class_id', msg: 'Choose the class to write to' }] });
    }
    return null;
  }
  const { rows } = await pool.query(
    `SELECT c.class_id, c.class_name, c.is_active FROM classes c
     WHERE c.class_id = $1 AND c.school_id = $2
       AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM class_teacher_assignments cta
                                       WHERE cta.class_id = c.class_id AND cta.teacher_id = $3))`,
    [classId, user.schoolId, user.role === 'teacher' ? user.userId : null]
  );
  const klass = rows[0];
  if (!klass) throw notFound('Class not found');
  if (!klass.is_active) throw badRequest(`${klass.class_name} is no longer active`);
  return klass;
};

// GET /api/messages/announcements?class_id=&page=
export const listAnnouncements = async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const { announcements, total } = await Announcement.list(req.user, { classId: req.query.class_id, page, limit });
  ok(res, { announcements, pagination: pagination(page, limit, total) });
};

// POST /api/messages/announcements { class_id?, title, body, id? } (teachers and school admins)
export const createAnnouncement = async (req, res) => {
  const { user } = req;
  if (req.body.id) {
    const existing = await Announcement.findRaw(req.body.id);
    if (existing) {
      if (existing.author_id !== user.userId) throw notFound('Announcement not found');
      return ok(res, { announcement: await findOr404(user, existing.announcement_id) });
    }
  }

  const klass = await targetClass(user, req.body.class_id);
  if ((await Announcement.sentToday(user.userId)) >= ANNOUNCEMENTS_PER_DAY) {
    throw new HttpError(429, `You can send up to ${ANNOUNCEMENTS_PER_DAY} announcements a day.`);
  }

  const parents = await Announcement.parentsFor({ schoolId: user.schoolId, classId: klass?.class_id });
  const { announcementId } = await Announcement.create({
    id: req.body.id,
    schoolId: user.schoolId,
    classId: klass?.class_id,
    authorId: user.userId,
    title: req.body.title,
    body: req.body.body,
    recipientCount: parents.length,
  });
  const announcement = await findOr404(user, announcementId);

  await notify(parents, {
    kind: 'announcement',
    sourceId: announcementId,
    title: `${klass?.class_name ?? announcement.school_name}: ${announcement.title}`,
    link: (r) => appPath(r.role, `announcements/${announcementId}`),
  });

  const message = parents.length
    ? `Sent to ${parents.length} parent${parents.length === 1 ? '' : 's'}`
    : 'Posted. No parents have accounts yet, so nobody was notified.';
  publishAnnouncement(announcement.announcement_id, parents.map((p) => p.user_id));
  created(res, { announcement }, message);
};

// GET /api/messages/announcements/:announcementId (opening it marks it read)
export const getAnnouncement = async (req, res) => {
  const announcement = await findOr404(req.user, req.params.announcementId);
  if (!announcement.is_read) {
    await Announcement.markRead(announcement.announcement_id, req.user.userId);
    announcement.is_read = true;
  }
  await Notification.markSourceRead(req.user.userId, announcement.announcement_id);
  ok(res, { announcement });
};

// POST /api/messages/announcements/:announcementId/read
export const markAnnouncementRead = async (req, res) => {
  const announcement = await findOr404(req.user, req.params.announcementId);
  await Announcement.markRead(announcement.announcement_id, req.user.userId);
  await Notification.markSourceRead(req.user.userId, announcement.announcement_id);
  ok(res, undefined, 'Marked as read');
};
