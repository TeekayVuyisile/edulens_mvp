import pool from '../config/database.js';

const COLUMNS = `session_id, learner_id, school_id, game, level, played_on, correct, played, recorded_at, author_id, created_at`;

class Phonics {
  static async findById(id, client = pool) {
    const { rows } = await client.query(`SELECT ${COLUMNS} FROM phonics_sessions WHERE session_id = $1`, [id]);
    return rows[0] ?? null;
  }

  /** Inserts a summary. A repeated device id returns the stored row and created: false. */
  static async create(data, client = pool) {
    const { rows } = await client.query(
      `INSERT INTO phonics_sessions
         (session_id, learner_id, school_id, game, played_on, correct, played, recorded_at, author_id, level)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (session_id) DO NOTHING
       RETURNING ${COLUMNS}`,
      [
        data.id, data.learnerId, data.schoolId, data.game, data.playedOn,
        data.correct, data.played, data.recordedAt, data.authorId, data.level ?? 1,
      ]
    );
    if (rows[0]) return { session: rows[0], created: true };
    return { session: await this.findById(data.id, client), created: false };
  }

  /** Newest first. `playedOn` limits the list (parents see home practice only). */
  static async list(learnerId, schoolId, { playedOn = null } = {}, client = pool) {
    const { rows } = await client.query(
      `SELECT session_id, game, level, played_on, correct, played, recorded_at
       FROM phonics_sessions
       WHERE learner_id = $1 AND school_id = $2
         AND ($3::text IS NULL OR played_on = $3)
       ORDER BY recorded_at DESC
       LIMIT 20`,
      [learnerId, schoolId, playedOn]
    );
    return rows;
  }

  /**
   * The stars a learner has earned, worked out from the saved scores (nothing extra is
   * stored): one star for every turn won first time (`total`), and the best rating per
   * game (`best`) and per game and level (`levels`, e.g. { blend: { 1: 3, 2: 1 } }):
   * 3 for every turn first time, 2 for at least 60%, 1 for finishing. Keep the rating
   * in step with `gameRating` in frontend/src/lib/phonics.js.
   */
  static async stars(learnerId, schoolId, { playedOn = null } = {}, client = pool) {
    const { rows } = await client.query(
      `SELECT game, level,
              SUM(correct)::int AS stars,
              COUNT(*)::int AS games,
              MAX(CASE WHEN correct = played THEN 3
                       WHEN correct >= CEIL(played * 0.6) THEN 2
                       ELSE 1 END)::int AS best
       FROM phonics_sessions
       WHERE learner_id = $1 AND school_id = $2
         AND ($3::text IS NULL OR played_on = $3)
       GROUP BY game, level`,
      [learnerId, schoolId, playedOn]
    );
    const best = {};
    const levels = {};
    for (const row of rows) {
      best[row.game] = Math.max(best[row.game] ?? 0, row.best);
      levels[row.game] = { ...levels[row.game], [row.level]: row.best };
    }
    return {
      total: rows.reduce((sum, row) => sum + row.stars, 0),
      games: rows.reduce((sum, row) => sum + row.games, 0),
      best,
      levels,
    };
  }

  static async forExport(learnerId, client = pool) {
    const { rows } = await client.query(
      `SELECT game, level, played_on, correct, played, recorded_at
       FROM phonics_sessions WHERE learner_id = $1 ORDER BY recorded_at`,
      [learnerId]
    );
    return rows;
  }
}

export default Phonics;
