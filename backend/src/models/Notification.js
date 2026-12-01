import pool from '../config/database.js';

// In-app notifications: a short title and a link, one row per person.

const COLUMNS = 'notification_id, kind, title, link, source_id, created_at, read_at';

class Notification {
  /**
   * Adds one notification per user id. Returns the ids that already had an
   * unread notification about the same source, so callers can avoid emailing twice.
   */
  static async createMany(userIds, { kind, title, link, sourceId }) {
    if (userIds.length === 0) return new Set();
    const titles = userIds.map((id) => (typeof title === 'function' ? title(id) : title));
    const links = userIds.map((id) => (typeof link === 'function' ? link(id) : link));

    let alreadyUnread = new Set();
    if (sourceId) {
      const { rows } = await pool.query(
        `SELECT DISTINCT user_id FROM notifications
         WHERE source_id = $1 AND read_at IS NULL AND user_id = ANY($2::uuid[])`,
        [sourceId, userIds]
      );
      alreadyUnread = new Set(rows.map((r) => r.user_id));
    }

    await pool.query(
      `INSERT INTO notifications (user_id, kind, title, link, source_id)
       SELECT u, $2, t, l, $5
       FROM unnest($1::uuid[], $3::text[], $4::text[]) AS n(u, t, l)`,
      [userIds, kind, titles.map((t) => t.slice(0, 200)), links, sourceId ?? null]
    );
    return alreadyUnread;
  }

  static async list(userId, { unread = false, page = 1, limit = 20 } = {}) {
    const filter = unread ? 'AND read_at IS NULL' : '';
    const [{ rows }, { rows: counts }] = await Promise.all([
      pool.query(
        `SELECT ${COLUMNS} FROM notifications
         WHERE user_id = $1 ${filter}
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, (page - 1) * limit]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE read_at IS NULL)::int AS unread
         FROM notifications WHERE user_id = $1`,
        [userId]
      ),
    ]);
    const total = unread ? counts[0].unread : counts[0].total;
    return { notifications: rows, unreadCount: counts[0].unread, total };
  }

  /** @returns {boolean} whether the notification exists and belongs to the user */
  static async markRead(notificationId, userId) {
    const { rowCount } = await pool.query(
      `UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE notification_id = $1 AND user_id = $2`,
      [notificationId, userId]
    );
    return rowCount > 0;
  }

  static async markAllRead(userId) {
    await pool.query('UPDATE notifications SET read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND read_at IS NULL', [
      userId,
    ]);
  }

  /** Opening a conversation or announcement reads its notifications too. */
  static async markSourceRead(userId, sourceId) {
    await pool.query(
      `UPDATE notifications SET read_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND source_id = $2 AND read_at IS NULL`,
      [userId, sourceId]
    );
  }
}

export default Notification;
