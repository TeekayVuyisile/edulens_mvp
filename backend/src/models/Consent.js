import pool from '../config/database.js';
import { CONSENT_PURPOSES, PRIVACY_NOTICE_VERSION } from '../services/privacy.js';

// Parents' answers about their children's information (migration 013).
// Rows are never changed: a new answer is a new row, so the history is kept.
//
// The answer that applies:
//   data_processing, ai_materials  the latest answer for the learner, from any parent or a paper form
//   messaging                      each parent's own latest answer (one parent turning messages off
//                                  doesn't stop the school writing to the other); no answer means allowed

const ROW = `
  c.consent_id, c.learner_id, c.purpose, c.granted, c.method, c.notice_version, c.note, c.created_at,
  c.guardian_id, g.first_name AS guardian_first_name, g.last_name AS guardian_last_name,
  r.first_name AS recorded_by_first_name, r.last_name AS recorded_by_last_name, r.role AS recorded_by_role`;

const FROM = `
  FROM consents c
  LEFT JOIN users g ON g.user_id = c.guardian_id
  LEFT JOIN users r ON r.user_id = c.recorded_by`;

class Consent {
  /** Every answer for a learner, newest first. */
  static async history(learnerId) {
    const { rows } = await pool.query(`SELECT ${ROW} ${FROM} WHERE c.learner_id = $1 ORDER BY c.created_at DESC`, [learnerId]);
    return rows;
  }

  /**
   * What applies now for one learner: { data_processing, ai_materials } as the latest
   * answer (or null), and messaging as each parent's latest answer.
   */
  static async summary(learnerId) {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (c.purpose, CASE WHEN c.purpose = 'messaging' THEN c.guardian_id END) ${ROW}
       ${FROM}
       WHERE c.learner_id = $1
       ORDER BY c.purpose, CASE WHEN c.purpose = 'messaging' THEN c.guardian_id END, c.created_at DESC`,
      [learnerId]
    );
    return {
      data_processing: rows.find((r) => r.purpose === 'data_processing') ?? null,
      ai_materials: rows.find((r) => r.purpose === 'ai_materials') ?? null,
      messaging: rows.filter((r) => r.purpose === 'messaging' && r.guardian_id),
    };
  }

  /** A parent's own latest answers for a learner: { purpose: row } (only purposes they've answered). */
  static async answersBy(guardianId, learnerId) {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (c.purpose) ${ROW} ${FROM}
       WHERE c.learner_id = $1 AND c.guardian_id = $2
       ORDER BY c.purpose, c.created_at DESC`,
      [learnerId, guardianId]
    );
    return Object.fromEntries(rows.map((r) => [r.purpose, r]));
  }

  /** True when this parent's latest answer turns messages about this learner off. */
  static async messagingDeclined(learnerId, guardianId) {
    const { rows } = await pool.query(
      `SELECT granted FROM consents
       WHERE learner_id = $1 AND guardian_id = $2 AND purpose = 'messaging'
       ORDER BY created_at DESC LIMIT 1`,
      [learnerId, guardianId]
    );
    return rows[0]?.granted === false;
  }

  /** Inserts answers: [{ learnerId, purpose, granted, guardianId, method, recordedBy, note }]. */
  static async record(answers, client = pool) {
    for (const a of answers) {
      await client.query(
        `INSERT INTO consents (learner_id, purpose, granted, guardian_id, method, recorded_by, notice_version, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [a.learnerId, a.purpose, a.granted, a.guardianId ?? null, a.method, a.recordedBy, PRIVACY_NOTICE_VERSION, a.note ?? null]
      );
    }
  }

  /**
   * For a school's current learners: per purpose, how many have it given,
   * declined or not answered (messaging counts learners where any parent turned it off).
   */
  static async schoolSummary(schoolId, currentStatuses) {
    const { rows } = await pool.query(
      `WITH current_learners AS (
         SELECT learner_id FROM learners WHERE school_id = $1 AND academic_status = ANY($2)
       ),
       latest AS (
         SELECT DISTINCT ON (c.learner_id, c.purpose) c.learner_id, c.purpose, c.granted
         FROM consents c JOIN current_learners cl ON cl.learner_id = c.learner_id
         WHERE c.purpose <> 'messaging'
         ORDER BY c.learner_id, c.purpose, c.created_at DESC
       ),
       messaging AS (
         SELECT learner_id, bool_or(NOT granted) AS any_declined, bool_and(granted) AS all_given
         FROM (
           SELECT DISTINCT ON (c.learner_id, c.guardian_id) c.learner_id, c.granted
           FROM consents c JOIN current_learners cl ON cl.learner_id = c.learner_id
           WHERE c.purpose = 'messaging' AND c.guardian_id IS NOT NULL
           ORDER BY c.learner_id, c.guardian_id, c.created_at DESC
         ) m GROUP BY learner_id
       )
       SELECT
         (SELECT COUNT(*)::int FROM current_learners) AS learners,
         (SELECT COUNT(*)::int FROM latest WHERE purpose = 'data_processing' AND granted) AS data_processing_given,
         (SELECT COUNT(*)::int FROM latest WHERE purpose = 'data_processing' AND NOT granted) AS data_processing_declined,
         (SELECT COUNT(*)::int FROM latest WHERE purpose = 'ai_materials' AND granted) AS ai_materials_given,
         (SELECT COUNT(*)::int FROM latest WHERE purpose = 'ai_materials' AND NOT granted) AS ai_materials_declined,
         (SELECT COUNT(*)::int FROM messaging WHERE all_given) AS messaging_given,
         (SELECT COUNT(*)::int FROM messaging WHERE any_declined) AS messaging_declined`,
      [schoolId, currentStatuses]
    );
    const r = rows[0];
    return Object.fromEntries(
      CONSENT_PURPOSES.map((purpose) => {
        const given = r[`${purpose}_given`];
        const declined = r[`${purpose}_declined`];
        return [purpose, { given, declined, not_answered: r.learners - given - declined }];
      })
    );
  }
}

export default Consent;
