import pool from '../config/database.js';
import { describeActivity } from './activityDescriptions.js';

// Repeats of the same thing by the same person this close together are one entry.
const GROUP_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * Recent changes as readable sentences for a dashboard feed: platform-wide,
 * or for one school when `schoolId` is given. A run of the same change by the
 * same person ("Recorded marks" five times in an afternoon) is one entry with a
 * `count`, so the feed shows more than one person's busy hour.
 */
export const recentActivity = async ({ schoolId, limit = 12 } = {}) => {
  const values = [limit * 5];
  let schoolFilter = '';
  if (schoolId) {
    values.push(schoolId);
    schoolFilter = 'AND COALESCE(al.school_id, u.school_id) = $2';
  }

  const { rows } = await pool.query(
    `SELECT al.log_id, al.action_type, al.created_at,
            u.first_name, u.last_name, u.role, s.school_name
     FROM activity_logs al
     LEFT JOIN users u ON u.user_id = al.user_id
     LEFT JOIN schools s ON s.school_id = COALESCE(al.school_id, u.school_id)
     -- Changes recorded by the request logger ("METHOD /api/..."). Rows from the old
     -- logger (router-relative paths) and ad-hoc event names can't be described well.
     WHERE al.action_type SIMILAR TO '(POST|PUT|PATCH|DELETE) /api/%'
       AND al.action_type NOT LIKE '% /api/auth/%'
       -- Opening a message or notification isn't a change anyone needs to see.
       AND al.action_type NOT SIMILAR TO 'POST /api/(messages|notifications)/%read(-all)?'
       AND al.user_id IS NOT NULL
       AND COALESCE((al.action_details ->> 'statusCode')::int, 200) < 400
       ${schoolFilter}
     ORDER BY al.created_at DESC
     LIMIT $1`,
    values
  );

  const entries = [];
  for (const row of rows) {
    const description = describeActivity(row.action_type);
    const actor = row.first_name ? `${row.first_name} ${row.last_name}` : null;
    const last = entries.at(-1);
    if (
      last &&
      last.actor === actor &&
      last.description === description &&
      last.school_name === row.school_name &&
      new Date(last.first_at) - new Date(row.created_at) <= GROUP_WINDOW_MS
    ) {
      last.count += 1;
      last.first_at = row.created_at;
      continue;
    }
    if (entries.length === limit) break;
    entries.push({
      id: row.log_id,
      description,
      actor,
      role: row.role,
      school_name: row.school_name,
      created_at: row.created_at,
      first_at: row.created_at,
      count: 1,
    });
  }
  return entries;
};
