import pool from '../config/database.js';
import { SUBTASK_KEYS } from '../services/literacy/subtasks.js';
import { buildProfile, withBands } from '../services/literacy/profile.js';

// Literacy forms (platform content), benchmarks and learners' results.
// See database/migrations/014_literacy.sql for what each table holds.

const SUBTASK_ORDER = `array_position(ARRAY[${SUBTASK_KEYS.map((k) => `'${k}'`).join(', ')}]::varchar[], s.subtask)`;

const FORM_COLUMNS = `
  f.form_id, f.language, f.grade_level, f.title, f.status, f.source, f.licence,
  f.created_at, f.updated_at, f.published_at,
  (SELECT COUNT(*)::int FROM literacy_assessments a WHERE a.form_id = f.form_id) AS result_count`;

const SUBTASK_KEYS_JSON = `
  COALESCE((SELECT json_agg(s.subtask ORDER BY ${SUBTASK_ORDER}) FROM literacy_form_subtasks s WHERE s.form_id = f.form_id), '[]')`;

export class LiteracyForm {
  /** Forms with the keys of their subtasks, newest grade first within a language. */
  static async list({ language, grade, status, statuses } = {}) {
    const { rows } = await pool.query(
      `SELECT ${FORM_COLUMNS}, ${SUBTASK_KEYS_JSON} AS subtasks
       FROM literacy_forms f
       WHERE ($1::text IS NULL OR f.language = $1)
         AND ($2::text IS NULL OR f.grade_level = $2)
         AND ($3::text IS NULL OR f.status = $3)
         AND ($4::text[] IS NULL OR f.status = ANY($4))
       ORDER BY f.language, f.grade_level, f.title`,
      [language ?? null, grade ?? null, status ?? null, statuses ?? null]
    );
    return rows;
  }

  /** One form with its subtasks' full content, in the order they are given. */
  static async find(formId, client = pool) {
    const { rows } = await client.query(`SELECT ${FORM_COLUMNS} FROM literacy_forms f WHERE f.form_id = $1`, [formId]);
    if (!rows[0]) return undefined;
    const subtasks = await client.query(
      `SELECT s.subtask, s.time_limit_seconds, s.instructions, s.items, s.passage, s.questions
       FROM literacy_form_subtasks s WHERE s.form_id = $1 ORDER BY ${SUBTASK_ORDER}`,
      [formId]
    );
    return { ...rows[0], subtasks: subtasks.rows };
  }

  static async create({ language, grade_level, title, source, licence }, userId) {
    const { rows } = await pool.query(
      `INSERT INTO literacy_forms (language, grade_level, title, source, licence, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING form_id`,
      [language, grade_level, title, source ?? null, licence ?? null, userId]
    );
    return rows[0].form_id;
  }

  static async update(formId, { language, grade_level, title, source, licence }) {
    await pool.query(
      `UPDATE literacy_forms SET
         language = COALESCE($2, language), grade_level = COALESCE($3, grade_level), title = COALESCE($4, title),
         source = CASE WHEN $5::boolean THEN $6 ELSE source END,
         licence = CASE WHEN $7::boolean THEN $8 ELSE licence END,
         updated_at = CURRENT_TIMESTAMP
       WHERE form_id = $1`,
      [formId, language ?? null, grade_level ?? null, title ?? null,
        source !== undefined, source ?? null, licence !== undefined, licence ?? null]
    );
  }

  static async setSubtask(formId, subtask, content) {
    await pool.query(
      `INSERT INTO literacy_form_subtasks (form_id, subtask, time_limit_seconds, instructions, items, passage, questions)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (form_id, subtask) DO UPDATE SET
         time_limit_seconds = EXCLUDED.time_limit_seconds, instructions = EXCLUDED.instructions,
         items = EXCLUDED.items, passage = EXCLUDED.passage, questions = EXCLUDED.questions`,
      [formId, subtask, content.time_limit_seconds, content.instructions,
        JSON.stringify(content.items), content.passage, JSON.stringify(content.questions)]
    );
    await pool.query('UPDATE literacy_forms SET updated_at = CURRENT_TIMESTAMP WHERE form_id = $1', [formId]);
  }

  static async removeSubtask(formId, subtask) {
    const { rowCount } = await pool.query('DELETE FROM literacy_form_subtasks WHERE form_id = $1 AND subtask = $2', [formId, subtask]);
    return rowCount > 0;
  }

  static async setStatus(formId, status) {
    await pool.query(
      `UPDATE literacy_forms SET status = $2::varchar, updated_at = CURRENT_TIMESTAMP,
         published_at = CASE WHEN $2::varchar = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE published_at END
       WHERE form_id = $1`,
      [formId, status]
    );
  }

  /** A draft copy with the same content, titled "… (copy)", "… (copy 2)"… */
  static async copy(form, userId, client) {
    const taken = new Set(
      (await client.query('SELECT title FROM literacy_forms WHERE language = $1 AND grade_level = $2', [form.language, form.grade_level]))
        .rows.map((r) => r.title)
    );
    const base = `${form.title.slice(0, 110)} (copy`;
    let title = `${base})`;
    for (let n = 2; taken.has(title); n += 1) title = `${base} ${n})`;

    const { rows } = await client.query(
      `INSERT INTO literacy_forms (language, grade_level, title, source, licence, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING form_id`,
      [form.language, form.grade_level, title, form.source, form.licence, userId]
    );
    await client.query(
      `INSERT INTO literacy_form_subtasks (form_id, subtask, time_limit_seconds, instructions, items, passage, questions)
       SELECT $1, subtask, time_limit_seconds, instructions, items, passage, questions
       FROM literacy_form_subtasks WHERE form_id = $2`,
      [rows[0].form_id, form.form_id]
    );
    return rows[0].form_id;
  }

  static async remove(formId) {
    await pool.query('DELETE FROM literacy_forms WHERE form_id = $1', [formId]);
  }
}

export class LiteracyBenchmark {
  static async list({ language, grade } = {}) {
    const { rows } = await pool.query(
      `SELECT benchmark_id, language, grade_level, subtask, term, on_track::float AS on_track, at_risk::float AS at_risk,
              is_provisional, source, updated_at
       FROM literacy_benchmarks
       WHERE ($1::text IS NULL OR language = $1) AND ($2::text IS NULL OR grade_level = $2)
       ORDER BY language, grade_level, array_position(ARRAY[${SUBTASK_KEYS.map((k) => `'${k}'`).join(', ')}]::varchar[], subtask), term`,
      [language ?? null, grade ?? null]
    );
    return rows;
  }

  /** Sets the benchmark for one language, grade, subtask and term (adding it if new). */
  static async upsert({ language, grade_level, subtask, term, on_track, at_risk, is_provisional, source }, userId) {
    const { rows } = await pool.query(
      `INSERT INTO literacy_benchmarks (language, grade_level, subtask, term, on_track, at_risk, is_provisional, source, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (language, grade_level, subtask, term) DO UPDATE SET
         on_track = EXCLUDED.on_track, at_risk = EXCLUDED.at_risk, is_provisional = EXCLUDED.is_provisional,
         source = EXCLUDED.source, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
       RETURNING benchmark_id`,
      [language, grade_level, subtask, term, on_track, at_risk, is_provisional, source ?? null, userId]
    );
    return rows[0].benchmark_id;
  }

  static async remove(benchmarkId) {
    const { rowCount } = await pool.query('DELETE FROM literacy_benchmarks WHERE benchmark_id = $1', [benchmarkId]);
    return rowCount > 0;
  }
}

/**
 * A sitting's results as a JSON array, in subtask order, each with the benchmark for
 * the sitting's language, grade and term (null when there is none); raw responses
 * only when asked for. `withBands` then adds each result's band.
 */
const resultsJson = ({ responses }) => `
  COALESCE((
    SELECT json_agg(json_build_object(
      'subtask', s.subtask, 'items_total', s.items_total, 'items_attempted', s.items_attempted,
      'items_correct', s.items_correct, 'seconds_used', s.seconds_used, 'discontinued', s.discontinued,
      'score', s.score::float, 'on_track', b.on_track::float, 'at_risk', b.at_risk::float,
      'provisional', b.is_provisional${responses ? ", 'responses', s.responses" : ''}
    ) ORDER BY ${SUBTASK_ORDER})
    FROM literacy_subtask_results s
    LEFT JOIN literacy_benchmarks b
      ON b.language = a.language AND b.grade_level = a.grade_level AND b.subtask = s.subtask AND b.term = a.term
    WHERE s.literacy_assessment_id = a.literacy_assessment_id
  ), '[]')`;

const SITTING_COLUMNS = `
  a.literacy_assessment_id, a.school_id, a.learner_id, a.class_id, a.grade_level, a.form_id, a.language,
  a.assessor_id, a.academic_year, a.term, a.notes, a.recorded_at, a.created_at,
  l.first_name AS learner_first_name, l.last_name AS learner_last_name,
  c.class_name, f.title AS form_title,
  u.first_name AS assessor_first_name, u.last_name AS assessor_last_name`;

const SITTING_JOINS = `
  FROM literacy_assessments a
  JOIN learners l ON l.learner_id = a.learner_id
  JOIN literacy_forms f ON f.form_id = a.form_id
  LEFT JOIN classes c ON c.class_id = a.class_id
  LEFT JOIN users u ON u.user_id = a.assessor_id`;

/**
 * Who may see a sitting:
 *   school_admin  any at their school
 *   teacher       those recorded in a class they're assigned to, or about a learner
 *                 currently in one of their classes
 */
const scopeFor = (user, firstParam) => {
  if (user.role === 'school_admin') return { sql: `a.school_id = $${firstParam}`, params: [user.schoolId] };
  return {
    sql: `a.school_id = $${firstParam} AND (
      EXISTS (SELECT 1 FROM class_teacher_assignments t WHERE t.class_id = a.class_id AND t.teacher_id = $${firstParam + 1})
      OR EXISTS (SELECT 1 FROM class_teacher_assignments t WHERE t.class_id = l.current_class_id AND t.teacher_id = $${firstParam + 1}))`,
    params: [user.schoolId, user.userId],
  };
};

export class LiteracyAssessment {
  static async findRaw(id) {
    const { rows } = await pool.query('SELECT * FROM literacy_assessments WHERE literacy_assessment_id = $1', [id]);
    return rows[0];
  }

  /**
   * Stores a sitting and its scored results in one transaction. A device-chosen id that
   * is already stored changes nothing (`created` is false).
   */
  static async create(sitting, results, client) {
    const { rows } = await client.query(
      `INSERT INTO literacy_assessments
         (literacy_assessment_id, school_id, learner_id, class_id, grade_level, form_id, language,
          assessor_id, academic_year, term, notes, recorded_at)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (literacy_assessment_id) DO NOTHING
       RETURNING literacy_assessment_id`,
      [sitting.id ?? null, sitting.schoolId, sitting.learnerId, sitting.classId, sitting.gradeLevel, sitting.formId,
        sitting.language, sitting.assessorId, sitting.academicYear, sitting.term, sitting.notes ?? null, sitting.recordedAt]
    );
    if (!rows[0]) return { id: sitting.id, created: false };

    const id = rows[0].literacy_assessment_id;
    for (const r of results) {
      await client.query(
        `INSERT INTO literacy_subtask_results
           (literacy_assessment_id, subtask, items_total, items_attempted, items_correct, seconds_used, discontinued, score, responses)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [id, r.subtask, r.items_total, r.items_attempted, r.items_correct, r.seconds_used, r.discontinued, r.score, JSON.stringify(r.responses)]
      );
    }
    return { id, created: true };
  }

  /** One sitting the user may see, with every result and its raw responses. */
  static async findFor(user, id) {
    const scope = scopeFor(user, 2);
    const { rows } = await pool.query(
      `SELECT ${SITTING_COLUMNS}, ${resultsJson({ responses: true })} AS results
       ${SITTING_JOINS}
       WHERE a.literacy_assessment_id = $1 AND ${scope.sql}`,
      [id, ...scope.params]
    );
    return withBands(rows[0]);
  }

  /** Sittings the user may see, newest first, with scores (not raw responses). */
  static async listFor(user, { classId, learnerId, year, term, page = 1, limit = 50 } = {}) {
    const scope = scopeFor(user, 1);
    const params = [...scope.params];
    const where = [scope.sql];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };
    if (classId) add('a.class_id = ?', classId);
    if (learnerId) add('a.learner_id = ?', learnerId);
    if (year) add('a.academic_year = ?', year);
    if (term) add('a.term = ?', term);

    const filter = `${SITTING_JOINS} WHERE ${where.join(' AND ')}`;
    const [list, count] = await Promise.all([
      pool.query(
        `SELECT ${SITTING_COLUMNS}, ${resultsJson({ responses: false })} AS results
         ${filter}
         ORDER BY a.recorded_at DESC, a.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit]
      ),
      pool.query(`SELECT COUNT(*)::int AS total ${filter}`, params),
    ]);
    return { sittings: list.rows.map(withBands), total: count.rows[0].total };
  }

  /**
   * Sittings for some learners, newest first, grouped by learner (a Map), for their
   * profiles. With `user`, only sittings that user may see; without one (the parent
   * portal, which checks the link first) every sitting. `maxYear` leaves out later years.
   * `client` joins a transaction (the demo seed).
   */
  static async forLearners(learnerIds, { user, maxYear, client = pool } = {}) {
    const byLearner = new Map(learnerIds.map((id) => [id, []]));
    if (learnerIds.length === 0) return byLearner;
    const params = [learnerIds, maxYear ?? null];
    let scopeSql = 'TRUE';
    if (user) {
      const scope = scopeFor(user, 3);
      scopeSql = scope.sql;
      params.push(...scope.params);
    }
    const { rows } = await client.query(
      `SELECT a.literacy_assessment_id, a.learner_id, a.academic_year, a.term, a.grade_level, a.language, a.recorded_at,
              f.title AS form_title, ${resultsJson({ responses: false })} AS results
       ${SITTING_JOINS}
       WHERE a.learner_id = ANY($1::uuid[]) AND ($2::int IS NULL OR a.academic_year <= $2) AND ${scopeSql}
       ORDER BY a.recorded_at DESC, a.created_at DESC`,
      params
    );
    for (const row of rows) byLearner.get(row.learner_id).push(withBands(row));
    return byLearner;
  }

  /** Profiles (services/literacy/profile.js) for some learners, in the same order. */
  static async profiles(learnerIds, { user, year, client } = {}) {
    const byLearner = await LiteracyAssessment.forLearners(learnerIds, { user, maxYear: year, client });
    return learnerIds.map((id) => ({ learner_id: id, ...buildProfile(byLearner.get(id), { year }) }));
  }

  /** Every sitting for one learner, for the data export. */
  static async forLearnerExport(learnerId) {
    const { rows } = await pool.query(
      `SELECT a.literacy_assessment_id, a.recorded_at, a.academic_year, a.term, a.grade_level, a.language,
              f.title AS form_title, a.notes, ${resultsJson({ responses: true })} AS results
       FROM literacy_assessments a JOIN literacy_forms f ON f.form_id = a.form_id
       WHERE a.learner_id = $1 ORDER BY a.recorded_at`,
      [learnerId]
    );
    return rows;
  }

  static async remove(id) {
    await pool.query('DELETE FROM literacy_assessments WHERE literacy_assessment_id = $1', [id]);
  }
}
