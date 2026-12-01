import pool from '../config/database.js';
import { CURRENT_STATUSES } from './Learner.js';

// Conversations between a learner's parent and the school (see migration 012).
//
// Who sees a conversation:
//   parent        their own, while they're still linked to the learner
//   teacher       those about learners currently in a class they teach (class or support teacher)
//   school_admin  every conversation at their school
// Anything else is "not found".

/** SQL condition limiting `cv` (conversations) and `l` (its learner) to what `user` may see. */
const scopeFor = (user, add) => {
  switch (user.role) {
    case 'parent':
      return `cv.guardian_id = ${add(user.userId)}
        AND EXISTS (SELECT 1 FROM guardian_links gl WHERE gl.guardian_id = cv.guardian_id AND gl.learner_id = cv.learner_id)`;
    case 'teacher': {
      const school = add(user.schoolId);
      return `cv.school_id = ${school}
        AND EXISTS (SELECT 1 FROM class_teacher_assignments cta
                    WHERE cta.class_id = l.current_class_id AND cta.teacher_id = ${add(user.userId)})`;
    }
    case 'school_admin':
      return `cv.school_id = ${add(user.schoolId)}`;
    default:
      return 'false';
  }
};

const params = () => {
  const values = [];
  const add = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  return { values, add };
};

/** The conversation list row: learner, parent, latest message and how many are unread for `me`. */
const SELECT = (me) => `
  SELECT cv.conversation_id, cv.school_id, cv.learner_id, cv.guardian_id, cv.created_at, cv.last_message_at,
         l.first_name AS learner_first_name, l.last_name AS learner_last_name, l.academic_status AS learner_status,
         c.class_id, c.class_name, c.grade_level,
         g.first_name AS guardian_first_name, g.last_name AS guardian_last_name, g.is_active AS guardian_active,
         s.school_name,
         lm.body AS last_message, lm.created_at AS last_message_sent_at,
         ls.first_name AS last_sender_first_name, ls.last_name AS last_sender_last_name,
         (lm.sender_id = ${me}) AS last_message_mine,
         COALESCE((SELECT NOT c2.granted FROM consents c2
            WHERE c2.learner_id = cv.learner_id AND c2.guardian_id = cv.guardian_id AND c2.purpose = 'messaging'
            ORDER BY c2.created_at DESC LIMIT 1), false) AS messaging_declined,
         (SELECT COUNT(*)::int FROM messages m
          WHERE m.conversation_id = cv.conversation_id
            AND m.sender_id IS DISTINCT FROM ${me}
            AND m.created_at > COALESCE(r.last_read_at, '-infinity'::timestamptz)) AS unread_count
  FROM conversations cv
  JOIN learners l ON l.learner_id = cv.learner_id
  JOIN schools s ON s.school_id = cv.school_id AND s.is_active
  JOIN users g ON g.user_id = cv.guardian_id
  LEFT JOIN classes c ON c.class_id = l.current_class_id
  LEFT JOIN conversation_reads r ON r.conversation_id = cv.conversation_id AND r.user_id = ${me}
  LEFT JOIN LATERAL (
    SELECT body, sender_id, created_at FROM messages
    WHERE conversation_id = cv.conversation_id
    ORDER BY created_at DESC LIMIT 1
  ) lm ON true
  LEFT JOIN users ls ON ls.user_id = lm.sender_id`;

const MESSAGE_COLUMNS = `
  m.message_id, m.conversation_id, m.body, m.created_at, m.sender_id,
  u.first_name AS sender_first_name, u.last_name AS sender_last_name, u.role AS sender_role`;

class Conversation {
  /** The conversations `user` can see, newest activity first. */
  static async list(user, { learnerId, unread = false, page = 1, limit = 20 } = {}) {
    const { values, add } = params();
    const me = add(user.userId);
    const conditions = [scopeFor(user, add)];
    if (learnerId) conditions.push(`cv.learner_id = ${add(learnerId)}`);
    const where = `WHERE ${conditions.join(' AND ')}`;
    const outer = unread ? 'WHERE x.unread_count > 0' : '';

    const { rows } = await pool.query(
      `SELECT x.*, COUNT(*) OVER()::int AS total FROM (${SELECT(me)} ${where}) x ${outer}
       ORDER BY x.last_message_at DESC
       LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
      values
    );
    const total = rows[0]?.total ?? 0;
    return { conversations: rows.map(({ total: _, ...row }) => row), total };
  }

  /** One conversation, or undefined when `user` can't see it. */
  static async find(user, conversationId) {
    const { values, add } = params();
    const me = add(user.userId);
    const { rows } = await pool.query(
      `${SELECT(me)} WHERE cv.conversation_id = ${add(conversationId)} AND ${scopeFor(user, add)}`,
      values
    );
    return rows[0];
  }

  /** Conversations with something unread for `user`. */
  static async unreadCount(user) {
    const { values, add } = params();
    const me = add(user.userId);
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM (${SELECT(me)} WHERE ${scopeFor(user, add)}) x WHERE x.unread_count > 0`,
      values
    );
    return rows[0].n;
  }

  /** The latest `limit` messages (sent before `before`, when given), oldest first. */
  static async messages(conversationId, { before, limit = 50 } = {}) {
    const values = [conversationId, limit + 1];
    let filter = '';
    if (before) {
      values.push(before);
      filter = 'AND m.created_at < $3';
    }
    const { rows } = await pool.query(
      `SELECT ${MESSAGE_COLUMNS}
       FROM messages m LEFT JOIN users u ON u.user_id = m.sender_id
       WHERE m.conversation_id = $1 ${filter}
       ORDER BY m.created_at DESC, m.message_id DESC
       LIMIT $2`,
      values
    );
    return { messages: rows.slice(0, limit).reverse(), hasMore: rows.length > limit };
  }

  static async findMessage(messageId) {
    const { rows } = await pool.query(
      `SELECT ${MESSAGE_COLUMNS} FROM messages m LEFT JOIN users u ON u.user_id = m.sender_id WHERE m.message_id = $1`,
      [messageId]
    );
    return rows[0];
  }

  /** The conversation between this learner and parent, created if needed. Returns its id. */
  static async open({ schoolId, learnerId, guardianId, startedBy }, client = pool) {
    await client.query(
      `INSERT INTO conversations (school_id, learner_id, guardian_id, started_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (learner_id, guardian_id) DO NOTHING`,
      [schoolId, learnerId, guardianId, startedBy]
    );
    const { rows } = await client.query(
      'SELECT conversation_id FROM conversations WHERE learner_id = $1 AND guardian_id = $2',
      [learnerId, guardianId]
    );
    return rows[0].conversation_id;
  }

  /**
   * Adds a message. With a device-chosen `id` that was already stored, nothing
   * changes and `created` is false (the device is resending).
   * @returns {{ messageId: string, created: boolean }}
   */
  static async addMessage({ id, conversationId, senderId, body }, client = pool) {
    const { rows } = await client.query(
      `INSERT INTO messages (message_id, conversation_id, sender_id, body)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4)
       ON CONFLICT (message_id) DO NOTHING
       RETURNING message_id, created_at`,
      [id ?? null, conversationId, senderId, body]
    );
    if (!rows[0]) return { messageId: id, created: false };
    await client.query('UPDATE conversations SET last_message_at = $2 WHERE conversation_id = $1', [
      conversationId,
      rows[0].created_at,
    ]);
    // Sending a message means you've read everything before it.
    await Conversation.markRead(conversationId, senderId, client);
    return { messageId: rows[0].message_id, created: true };
  }

  static async markRead(conversationId, userId, client = pool) {
    await client.query(
      `INSERT INTO conversation_reads (conversation_id, user_id, last_read_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (conversation_id, user_id) DO UPDATE SET last_read_at = CURRENT_TIMESTAMP`,
      [conversationId, userId]
    );
  }

  /** Messages `userId` has sent in the last hour (for the sending limit). */
  static async sentInLastHour(userId) {
    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS n FROM messages WHERE sender_id = $1 AND created_at > NOW() - INTERVAL '1 hour'",
      [userId]
    );
    return rows[0].n;
  }

  /**
   * Who to tell about a new message: the parent and the learner's current
   * teachers, if their accounts are active, except the sender. School admins
   * can read everything but aren't notified of every message.
   */
  static async recipients(conversation, senderId) {
    const { rows } = await pool.query(
      `SELECT u.user_id, u.email, u.first_name, u.role
       FROM users u
       WHERE u.is_active AND u.user_id <> $3
         AND (u.user_id = $1
              OR u.user_id IN (SELECT cta.teacher_id FROM class_teacher_assignments cta
                               JOIN learners l ON l.current_class_id = cta.class_id
                               WHERE l.learner_id = $2))`,
      [conversation.guardian_id, conversation.learner_id, senderId]
    );
    return rows;
  }

  /**
   * Current learners staff may write about (a teacher's classes, or the whole school
   * for a school admin), with how many parents have accounts. For choosing who to write to.
   */
  static async reachableLearners(user, { search, limit = 20 } = {}) {
    const { values, add } = params();
    const conditions = [`l.school_id = ${add(user.schoolId)}`, `l.academic_status = ANY(${add(CURRENT_STATUSES)})`];
    if (user.role === 'teacher') {
      conditions.push(`EXISTS (SELECT 1 FROM class_teacher_assignments cta
                               WHERE cta.class_id = l.current_class_id AND cta.teacher_id = ${add(user.userId)})`);
    }
    if (search) {
      const term = add(`%${search}%`);
      conditions.push(`(l.first_name ILIKE ${term} OR l.last_name ILIKE ${term}
                        OR (l.first_name || ' ' || l.last_name) ILIKE ${term} OR l.admission_number ILIKE ${term})`);
    }
    const { rows } = await pool.query(
      `SELECT l.learner_id, l.first_name, l.last_name, c.class_name,
              (SELECT COUNT(*)::int FROM guardian_links gl JOIN users u ON u.user_id = gl.guardian_id AND u.is_active
               WHERE gl.learner_id = l.learner_id) AS guardian_count
       FROM learners l
       LEFT JOIN classes c ON c.class_id = l.current_class_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY l.first_name, l.last_name
       LIMIT ${add(limit)}`,
      values
    );
    return rows;
  }

  /** Active parent accounts linked to a learner, with any conversation already open with them. */
  static async guardiansOf(learnerId) {
    const { rows } = await pool.query(
      `SELECT u.user_id, u.first_name, u.last_name, gl.relationship, u.last_login,
              cv.conversation_id,
              COALESCE((SELECT NOT c2.granted FROM consents c2
            WHERE c2.learner_id = gl.learner_id AND c2.guardian_id = u.user_id AND c2.purpose = 'messaging'
            ORDER BY c2.created_at DESC LIMIT 1), false) AS messaging_declined
       FROM guardian_links gl
       JOIN users u ON u.user_id = gl.guardian_id AND u.is_active
       LEFT JOIN conversations cv ON cv.learner_id = gl.learner_id AND cv.guardian_id = u.user_id
       WHERE gl.learner_id = $1
       ORDER BY gl.created_at`,
      [learnerId]
    );
    return rows;
  }
}

/** Learners who are still at the school may be written about. */
export const isCurrentLearner = (status) => CURRENT_STATUSES.includes(status);

export default Conversation;
