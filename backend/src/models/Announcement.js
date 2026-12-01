import pool from '../config/database.js';
import { CURRENT_STATUSES } from './Learner.js';

// Announcements to the parents of one class, or of the whole school (class_id NULL).
//
// Who sees an announcement:
//   parent        those for a class one of their children is in now, or for their school
//   teacher       those for classes they teach, and school-wide ones
//   school_admin  everything at their school

const params = () => {
  const values = [];
  const add = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  return { values, add };
};

const scopeFor = (user, add) => {
  switch (user.role) {
    case 'parent':
      return `EXISTS (
        SELECT 1 FROM guardian_links gl
        JOIN learners l ON l.learner_id = gl.learner_id
        WHERE gl.guardian_id = ${add(user.userId)}
          AND l.academic_status = ANY(${add(CURRENT_STATUSES)})
          AND l.school_id = a.school_id
          AND (a.class_id IS NULL OR l.current_class_id = a.class_id))`;
    case 'teacher':
      return `a.school_id = ${add(user.schoolId)}
        AND (a.class_id IS NULL OR EXISTS (
          SELECT 1 FROM class_teacher_assignments cta
          WHERE cta.class_id = a.class_id AND cta.teacher_id = ${add(user.userId)}))`;
    case 'school_admin':
      return `a.school_id = ${add(user.schoolId)}`;
    default:
      return 'false';
  }
};

const SELECT = (me) => `
  SELECT a.announcement_id, a.school_id, a.class_id, a.title, a.body, a.recipient_count, a.created_at,
         a.author_id, u.first_name AS author_first_name, u.last_name AS author_last_name, u.role AS author_role,
         c.class_name, c.grade_level, s.school_name,
         (a.author_id = ${me} OR EXISTS (SELECT 1 FROM announcement_reads ar
                                         WHERE ar.announcement_id = a.announcement_id AND ar.user_id = ${me})) AS is_read
  FROM announcements a
  JOIN schools s ON s.school_id = a.school_id AND s.is_active
  LEFT JOIN classes c ON c.class_id = a.class_id
  LEFT JOIN users u ON u.user_id = a.author_id`;

class Announcement {
  static async list(user, { classId, page = 1, limit = 20 } = {}) {
    const { values, add } = params();
    const me = add(user.userId);
    const conditions = [scopeFor(user, add)];
    if (classId) conditions.push(`a.class_id = ${add(classId)}`);
    const { rows } = await pool.query(
      `SELECT x.*, COUNT(*) OVER()::int AS total FROM (${SELECT(me)} WHERE ${conditions.join(' AND ')}) x
       ORDER BY x.created_at DESC
       LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
      values
    );
    return { announcements: rows.map(({ total: _, ...row }) => row), total: rows[0]?.total ?? 0 };
  }

  static async find(user, announcementId) {
    const { values, add } = params();
    const me = add(user.userId);
    const { rows } = await pool.query(
      `${SELECT(me)} WHERE a.announcement_id = ${add(announcementId)} AND ${scopeFor(user, add)}`,
      values
    );
    return rows[0];
  }

  static async unreadCount(user) {
    const { values, add } = params();
    const me = add(user.userId);
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM (${SELECT(me)} WHERE ${scopeFor(user, add)}) x WHERE NOT x.is_read`,
      values
    );
    return rows[0].n;
  }

  /**
   * Active parent accounts with a current child in the class (or anywhere at the
   * school). A parent who has turned off messages about every one of those
   * children still sees the announcement in the app, but gets no email (email: null).
   */
  static async parentsFor({ schoolId, classId }) {
    const { rows } = await pool.query(
      `SELECT u.user_id, u.email, u.first_name, u.role,
              bool_and(COALESCE((SELECT NOT c.granted FROM consents c
                                 WHERE c.learner_id = l.learner_id AND c.guardian_id = u.user_id AND c.purpose = 'messaging'
                                 ORDER BY c.created_at DESC LIMIT 1), false)) AS messaging_declined
       FROM guardian_links gl
       JOIN learners l ON l.learner_id = gl.learner_id
       JOIN users u ON u.user_id = gl.guardian_id AND u.is_active
       WHERE l.school_id = $1
         AND l.academic_status = ANY($3)
         AND ($2::uuid IS NULL OR l.current_class_id = $2)
       GROUP BY u.user_id, u.email, u.first_name, u.role`,
      [schoolId, classId ?? null, CURRENT_STATUSES]
    );
    return rows.map(({ messaging_declined: declined, ...parent }) => (declined ? { ...parent, email: null } : parent));
  }

  /**
   * Stores an announcement. A device-chosen `id` that was already stored
   * changes nothing (`created` is false).
   */
  static async create({ id, schoolId, classId, authorId, title, body, recipientCount }) {
    const { rows } = await pool.query(
      `INSERT INTO announcements (announcement_id, school_id, class_id, author_id, title, body, recipient_count)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6, $7)
       ON CONFLICT (announcement_id) DO NOTHING
       RETURNING announcement_id`,
      [id ?? null, schoolId, classId ?? null, authorId, title, body, recipientCount]
    );
    return { announcementId: rows[0]?.announcement_id ?? id, created: Boolean(rows[0]) };
  }

  static async findRaw(announcementId) {
    const { rows } = await pool.query('SELECT * FROM announcements WHERE announcement_id = $1', [announcementId]);
    return rows[0];
  }

  static async markRead(announcementId, userId) {
    await pool.query(
      `INSERT INTO announcement_reads (announcement_id, user_id) VALUES ($1, $2)
       ON CONFLICT (announcement_id, user_id) DO NOTHING`,
      [announcementId, userId]
    );
  }

  static async sentToday(authorId) {
    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS n FROM announcements WHERE author_id = $1 AND created_at > NOW() - INTERVAL '1 day'",
      [authorId]
    );
    return rows[0].n;
  }
}

export default Announcement;
