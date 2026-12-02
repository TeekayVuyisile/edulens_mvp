import pool from '../config/database.js';
import { withTransaction } from '../db/transaction.js';
import { CURRENT_STATUSES } from '../models/Learner.js';
import { retentionYears } from './privacy.js';

// Data retention (POPIA): once a learner has been gone for the retention period,
// their record is anonymised. What stays is what reports need: the year,
// classes and marks of "Former learner". Everything that identifies them or
// their family goes: names, birthday, admission number, guardian contacts,
// support and medical notes, teachers' comments, parent links, conversations
// and consents. Old activity log entries (which can hold names) are deleted too.

const cutoff = (years = retentionYears()) => `${years} years`;

/** Learners (optionally at one school) whose retention period has passed. */
export const dueForAnonymisation = async ({ schoolId, years } = {}) => {
  const values = [CURRENT_STATUSES, cutoff(years)];
  if (schoolId) values.push(schoolId);
  const { rows } = await pool.query(
    `SELECT learner_id, school_id, first_name, last_name, academic_status, left_at
     FROM learners
     WHERE anonymised_at IS NULL
       AND academic_status <> ALL($1)
       AND left_at < NOW() - $2::interval
       ${schoolId ? 'AND school_id = $3' : ''}
     ORDER BY left_at`,
    values
  );
  return rows;
};

/** Anonymises these learners (only those due). Returns how many were anonymised. */
export const anonymiseLearners = async (learnerIds, { years } = {}) => {
  if (learnerIds.length === 0) return 0;
  return withTransaction(async (client) => {
    const { rows: due } = await client.query(
      `SELECT learner_id FROM learners
       WHERE learner_id = ANY($1::uuid[]) AND anonymised_at IS NULL
         AND academic_status <> ALL($2) AND left_at < NOW() - $3::interval
       FOR UPDATE`,
      [learnerIds, CURRENT_STATUSES, cutoff(years)]
    );
    const ids = due.map((r) => r.learner_id);
    if (ids.length === 0) return 0;

    // Conversations (and their messages and notifications) about these learners.
    await client.query(
      `DELETE FROM notifications WHERE source_id IN (SELECT conversation_id FROM conversations WHERE learner_id = ANY($1))`,
      [ids]
    );
    await client.query('DELETE FROM conversations WHERE learner_id = ANY($1)', [ids]);
    await client.query('DELETE FROM consents WHERE learner_id = ANY($1)', [ids]);

    // Parent links; a parent left with no children can no longer sign in.
    const { rows: parents } = await client.query(
      'DELETE FROM guardian_links WHERE learner_id = ANY($1) RETURNING guardian_id',
      [ids]
    );
    await client.query(
      `UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ANY($1::uuid[]) AND role = 'parent'
         AND NOT EXISTS (SELECT 1 FROM guardian_links gl WHERE gl.guardian_id = users.user_id)`,
      [parents.map((p) => p.guardian_id)]
    );

    await client.query('UPDATE grades SET teacher_feedback = NULL WHERE learner_id = ANY($1)', [ids]);
    await client.query('UPDATE learner_class_history SET notes = NULL WHERE learner_id = ANY($1)', [ids]);
    await client.query('UPDATE literacy_assessments SET notes = NULL WHERE learner_id = ANY($1)', [ids]);
    await client.query(
      'UPDATE learning_pathway_steps s SET note = NULL FROM learning_pathways p WHERE p.pathway_id = s.pathway_id AND p.learner_id = ANY($1)',
      [ids]
    );
    await client.query('UPDATE worksheet_attempts SET answers = \'[]\'::jsonb WHERE learner_id = ANY($1)', [ids]);
    await client.query('UPDATE term_report_comments SET comment = NULL WHERE learner_id = ANY($1)', [ids]);
    await client.query(
      `UPDATE learners SET
         first_name = 'Former', last_name = 'learner', date_of_birth = NULL, gender = NULL,
         admission_number = NULL, home_language = NULL,
         guardian_name = NULL, guardian_email = NULL, guardian_phone = NULL,
         has_special_needs = false, special_needs_notes = NULL, medical_notes = NULL,
         anonymised_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE learner_id = ANY($1)`,
      [ids]
    );
    return ids.length;
  });
};

/**
 * Parent accounts with no children left that were deactivated more than the
 * retention period ago: their name, email and phone are replaced.
 */
export const anonymiseFormerParents = async ({ years } = {}) => {
  const { rowCount } = await pool.query(
    `UPDATE users SET
       email = 'former-parent-' || user_id || '@anonymised.invalid',
       first_name = 'Former', last_name = 'parent', phone = NULL,
       password_reset_token = NULL, password_reset_expires = NULL,
       updated_at = CURRENT_TIMESTAMP
     WHERE role = 'parent' AND NOT is_active
       AND deactivated_at < NOW() - $1::interval
       AND email NOT LIKE '%@anonymised.invalid'
       AND NOT EXISTS (SELECT 1 FROM guardian_links gl WHERE gl.guardian_id = users.user_id)`,
    [cutoff(years)]
  );
  return rowCount;
};

/** Activity log entries older than the retention period. */
export const pruneActivityLogs = async ({ years } = {}) => {
  const { rowCount } = await pool.query('DELETE FROM activity_logs WHERE created_at < NOW() - $1::interval', [
    cutoff(years),
  ]);
  return rowCount;
};

/** The whole job, for every school. Without `apply` it only reports what is due. */
export const runRetention = async ({ apply = false, years } = {}) => {
  const due = await dueForAnonymisation({ years });
  if (!apply) return { learners: due.length, applied: false };
  return {
    applied: true,
    learners: await anonymiseLearners(due.map((l) => l.learner_id), { years }),
    parents: await anonymiseFormerParents({ years }),
    activityLogs: await pruneActivityLogs({ years }),
  };
};
