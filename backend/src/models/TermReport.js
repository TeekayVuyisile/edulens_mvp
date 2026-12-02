import pool from '../config/database.js';

// The teacher's comment on a learner's term report (migration 018).
// One row per learner, year and term. The PDF itself is generated when downloaded.

const COLUMNS = `comment_id, learner_id, school_id, academic_year, term, comment, author_id, created_at, updated_at`;

class TermReport {
  static async find(learnerId, year, term, client = pool) {
    const { rows } = await client.query(
      `SELECT ${COLUMNS} FROM term_report_comments
       WHERE learner_id = $1 AND academic_year = $2 AND term = $3`,
      [learnerId, year, term]
    );
    return rows[0] ?? null;
  }

  static async findById(id, client = pool) {
    const { rows } = await client.query(`SELECT ${COLUMNS} FROM term_report_comments WHERE comment_id = $1`, [id]);
    return rows[0] ?? null;
  }

  /**
   * Stores a comment. A device-chosen id that is already stored changes nothing
   * (`created` is false and the stored row is returned).
   */
  static async create({ id, learnerId, schoolId, year, term, comment, authorId }, client = pool) {
    const { rows } = await client.query(
      `INSERT INTO term_report_comments
         (comment_id, learner_id, school_id, academic_year, term, comment, author_id)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6, $7)
       ON CONFLICT (comment_id) DO NOTHING
       RETURNING ${COLUMNS}`,
      [id ?? null, learnerId, schoolId, year, term, comment, authorId]
    );
    if (rows[0]) return { row: rows[0], created: true };
    return { row: await TermReport.findById(id, client), created: false };
  }

  static async update(commentId, comment, authorId, client = pool) {
    const { rows } = await client.query(
      `UPDATE term_report_comments
       SET comment = $2, author_id = $3, updated_at = CURRENT_TIMESTAMP
       WHERE comment_id = $1
       RETURNING ${COLUMNS}`,
      [commentId, comment, authorId]
    );
    return rows[0];
  }
}

export default TermReport;
