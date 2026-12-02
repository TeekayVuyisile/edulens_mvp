import pool from '../config/database.js';
import { buildUpdateSet } from '../db/sql.js';
import { SUBTASK_KEYS } from '../services/literacy/subtasks.js';
import { CURRENT_STATUSES } from './Learner.js';

// The activity library and learners' learning pathways (migration 016).

const SKILL_ORDER = (column) => `array_position(ARRAY[${SUBTASK_KEYS.map((k) => `'${k}'`).join(', ')}]::varchar[], ${column})`;

const ACTIVITY_COLUMNS = `
  a.activity_id, a.language, a.skill, a.stage, a.grades, a.title, a.summary, a.minutes, a.grouping,
  a.materials, a.steps, a.home_tip, a.status, a.source, a.licence, a.created_at, a.updated_at`;

const ACTIVITY_UPDATABLE = ['language', 'skill', 'stage', 'grades', 'title', 'summary', 'minutes', 'grouping', 'materials', 'steps', 'home_tip', 'source', 'licence'];

export class LearningActivity {
  /** Activities, foundations first, then by stage and title; with how many pathways use each. */
  static async list({ language, skill, grade, status } = {}) {
    const { rows } = await pool.query(
      `SELECT ${ACTIVITY_COLUMNS},
              (SELECT COUNT(*)::int FROM learning_pathway_steps s WHERE s.activity_id = a.activity_id) AS use_count
       FROM learning_activities a
       WHERE ($1::text IS NULL OR a.language = $1) AND ($2::text IS NULL OR a.skill = $2)
         AND ($3::text IS NULL OR $3 = ANY(a.grades)) AND ($4::text IS NULL OR a.status = $4)
       ORDER BY a.language, ${SKILL_ORDER('a.skill')}, a.stage, a.title`,
      [language ?? null, skill ?? null, grade ?? null, status ?? null]
    );
    return rows;
  }

  static async find(activityId) {
    const { rows } = await pool.query(
      `SELECT ${ACTIVITY_COLUMNS},
              (SELECT COUNT(*)::int FROM learning_pathway_steps s WHERE s.activity_id = a.activity_id) AS use_count
       FROM learning_activities a WHERE a.activity_id = $1`,
      [activityId]
    );
    return rows[0];
  }

  static async create(data, userId) {
    const { rows } = await pool.query(
      `INSERT INTO learning_activities
         (language, skill, stage, grades, title, summary, minutes, grouping, materials, steps, home_tip, source, licence, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING activity_id`,
      [data.language, data.skill, data.stage, data.grades, data.title, data.summary, data.minutes, data.grouping,
        data.materials ?? null, JSON.stringify(data.steps), data.home_tip ?? null, data.source ?? null, data.licence ?? null, userId]
    );
    return rows[0].activity_id;
  }

  static async update(activityId, data) {
    const values = { ...data, ...(data.steps && { steps: JSON.stringify(data.steps) }) };
    const { setClause, values: params, nextParam } = buildUpdateSet(values, ACTIVITY_UPDATABLE);
    if (!setClause) return;
    await pool.query(
      `UPDATE learning_activities SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE activity_id = $${nextParam}`,
      [...params, activityId]
    );
  }

  static async setStatus(activityId, status) {
    await pool.query('UPDATE learning_activities SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE activity_id = $1', [activityId, status]);
  }

  static async remove(activityId) {
    await pool.query('DELETE FROM learning_activities WHERE activity_id = $1', [activityId]);
  }
}

const STEPS_JSON = `
  COALESCE((
    SELECT json_agg(json_build_object(
      'step_id', s.step_id, 'position', s.position, 'activity_id', s.activity_id, 'skill', s.skill,
      'reason', s.reason, 'status', s.status, 'note', s.note, 'completed_at', s.completed_at,
      'title', a.title, 'summary', a.summary, 'stage', a.stage, 'minutes', a.minutes, 'grouping', a.grouping,
      'activity_status', a.status, 'home_tip', a.home_tip
    ) ORDER BY s.position)
    FROM learning_pathway_steps s JOIN learning_activities a ON a.activity_id = s.activity_id
    WHERE s.pathway_id = p.pathway_id
  ), '[]')`;

const PATHWAY_COLUMNS = `
  p.pathway_id, p.school_id, p.learner_id, p.class_id, p.status, p.based_on_assessment_id,
  p.planned_at, p.created_by, p.created_at, p.closed_at`;

export class LearningPathway {
  /** One pathway with its steps and their activities, and its class's name and state. */
  static async find(pathwayId, client = pool) {
    const { rows } = await client.query(
      `SELECT ${PATHWAY_COLUMNS}, c.class_name, c.is_active AS class_is_active, ${STEPS_JSON} AS steps
       FROM learning_pathways p JOIN classes c ON c.class_id = p.class_id
       WHERE p.pathway_id = $1`,
      [pathwayId]
    );
    return rows[0];
  }

  /** The learner's open pathway in a class, with steps, or undefined. */
  static async openFor(learnerId, classId) {
    const { rows } = await pool.query(
      `SELECT p.pathway_id FROM learning_pathways p WHERE p.learner_id = $1 AND p.class_id = $2 AND p.status = 'open'`,
      [learnerId, classId]
    );
    return rows[0] && LearningPathway.find(rows[0].pathway_id);
  }

  /** Activities the learner finished on any pathway (not to be suggested again). */
  static async doneActivityIds(learnerId) {
    const { rows } = await pool.query(
      `SELECT DISTINCT s.activity_id FROM learning_pathway_steps s
       JOIN learning_pathways p ON p.pathway_id = s.pathway_id
       WHERE p.learner_id = $1 AND s.status = 'done'`,
      [learnerId]
    );
    return new Set(rows.map((r) => r.activity_id));
  }

  /** @returns {{ id, created }} created is false when a pathway with this id already existed */
  static async create({ id, schoolId, learnerId, classId, basedOn, createdBy }, steps, client) {
    const { rows } = await client.query(
      `INSERT INTO learning_pathways (pathway_id, school_id, learner_id, class_id, based_on_assessment_id, created_by)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6)
       ON CONFLICT (pathway_id) DO NOTHING RETURNING pathway_id`,
      [id ?? null, schoolId, learnerId, classId, basedOn ?? null, createdBy]
    );
    if (!rows[0]) return { id, created: false };
    await LearningPathway.addSteps(rows[0].pathway_id, steps, client);
    return { id: rows[0].pathway_id, created: true };
  }

  /** Adds steps after the last one. */
  static async addSteps(pathwayId, steps, client = pool) {
    const { rows } = await client.query(
      'SELECT COALESCE(MAX(position), 0)::int AS last FROM learning_pathway_steps WHERE pathway_id = $1',
      [pathwayId]
    );
    let position = rows[0].last;
    for (const step of steps) {
      position += 1;
      await client.query(
        `INSERT INTO learning_pathway_steps (pathway_id, position, activity_id, skill, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [pathwayId, position, step.activity_id, step.skill, step.reason]
      );
    }
  }

  /** Replaces the steps still to do with `steps` and records what the plan was based on. Call in a transaction. */
  static async replan(pathwayId, steps, basedOn, client) {
    await client.query("DELETE FROM learning_pathway_steps WHERE pathway_id = $1 AND status = 'todo'", [pathwayId]);
    await LearningPathway.addSteps(pathwayId, steps, client);
    await client.query(
      'UPDATE learning_pathways SET based_on_assessment_id = $2, planned_at = CURRENT_TIMESTAMP WHERE pathway_id = $1',
      [pathwayId, basedOn ?? null]
    );
  }

  static async findStep(pathwayId, stepId) {
    const { rows } = await pool.query('SELECT * FROM learning_pathway_steps WHERE pathway_id = $1 AND step_id = $2', [pathwayId, stepId]);
    return rows[0];
  }

  static async setStep(stepId, { status, note }, userId) {
    await pool.query(
      `UPDATE learning_pathway_steps SET
         status = COALESCE($2::varchar, status),
         note = CASE WHEN $3::boolean THEN $4::varchar ELSE note END,
         completed_at = CASE WHEN COALESCE($2::varchar, status) = 'todo' THEN NULL
                             WHEN $2::varchar IS NOT NULL AND $2::varchar <> status THEN CURRENT_TIMESTAMP ELSE completed_at END,
         completed_by = CASE WHEN COALESCE($2::varchar, status) = 'todo' THEN NULL
                             WHEN $2::varchar IS NOT NULL AND $2::varchar <> status THEN $5::uuid ELSE completed_by END
       WHERE step_id = $1`,
      [stepId, status ?? null, note !== undefined, note ?? null, userId]
    );
  }

  static async close(pathwayId) {
    await pool.query("UPDATE learning_pathways SET status = 'closed', closed_at = CURRENT_TIMESTAMP WHERE pathway_id = $1", [pathwayId]);
  }

  /**
   * Each current learner's open pathway in a class: progress and the next step.
   * Learners without one aren't listed.
   */
  static async classSummary(classId) {
    const { rows } = await pool.query(
      `SELECT p.pathway_id, p.learner_id, p.based_on_assessment_id,
              COUNT(s.step_id)::int AS total,
              COUNT(s.step_id) FILTER (WHERE s.status <> 'todo')::int AS finished,
              (SELECT json_build_object('step_id', n.step_id, 'activity_id', n.activity_id, 'skill', n.skill, 'title', a.title)
               FROM learning_pathway_steps n JOIN learning_activities a ON a.activity_id = n.activity_id
               WHERE n.pathway_id = p.pathway_id AND n.status = 'todo' ORDER BY n.position LIMIT 1) AS next
       FROM learning_pathways p
       JOIN learners l ON l.learner_id = p.learner_id AND l.current_class_id = p.class_id AND l.academic_status = ANY($2)
       LEFT JOIN learning_pathway_steps s ON s.pathway_id = p.pathway_id
       WHERE p.class_id = $1 AND p.status = 'open'
       GROUP BY p.pathway_id`,
      [classId, CURRENT_STATUSES]
    );
    return rows;
  }

  /**
   * Marks an activity done on the open pathways of some learners in a class, where it is
   * still to do. Returns how many pathways changed.
   */
  static async markDoneFor(classId, learnerIds, activityId, userId) {
    const { rowCount } = await pool.query(
      `UPDATE learning_pathway_steps s SET status = 'done', completed_at = CURRENT_TIMESTAMP, completed_by = $4
       FROM learning_pathways p
       WHERE p.pathway_id = s.pathway_id AND p.class_id = $1 AND p.status = 'open' AND p.learner_id = ANY($2::uuid[])
         AND s.activity_id = $3 AND s.status = 'todo'`,
      [classId, learnerIds, activityId, userId]
    );
    return rowCount;
  }

  /** Every pathway of a learner with its steps, for the data export. */
  static async forLearnerExport(learnerId) {
    const { rows } = await pool.query(
      `SELECT p.pathway_id, c.class_name, c.academic_year, p.status, p.created_at, p.closed_at,
              COALESCE((SELECT json_agg(json_build_object('activity', a.title, 'skill', s.skill, 'status', s.status,
                                                          'note', s.note, 'completed_at', s.completed_at) ORDER BY s.position)
                        FROM learning_pathway_steps s JOIN learning_activities a ON a.activity_id = s.activity_id
                        WHERE s.pathway_id = p.pathway_id), '[]') AS steps
       FROM learning_pathways p JOIN classes c ON c.class_id = p.class_id
       WHERE p.learner_id = $1 ORDER BY p.created_at`,
      [learnerId]
    );
    return rows;
  }
}
