import pool from '../config/database.js';
import { WORKSHEET_LEVELS } from '../services/worksheets/levels.js';

// A worksheet set: three library worksheets (support, core, extend) and which
// reading group uses which level.

const DIFFICULTY = { support: 'easy', core: 'medium', extend: 'hard' };

const SET_SELECT = `
  s.set_id, s.request_id, s.school_id, s.class_id, s.teacher_id, s.concept, s.skill,
  s.grade_level, s.language, s.created_at, s.updated_at,
  c.class_name, c.is_active AS class_is_active,
  u.first_name AS teacher_first_name, u.last_name AS teacher_last_name,
  COALESCE((
    SELECT json_agg(json_build_object(
      'worksheet_id', w.worksheet_id, 'level', w.level, 'worksheet_title', w.worksheet_title,
      'content', w.content,
      'question_count', COALESCE(jsonb_array_length(w.content -> 'questions'), 0)
    ) ORDER BY array_position(ARRAY['support','core','extend'], w.level))
    FROM worksheet_library w WHERE w.set_id = s.set_id
  ), '[]'::json) AS worksheets,
  COALESCE((
    SELECT json_agg(json_build_object('group_id', g.group_id, 'name', g.name, 'level', a.level) ORDER BY g.name)
    FROM worksheet_set_groups a
    JOIN reading_groups g ON g.group_id = a.group_id
    WHERE a.set_id = s.set_id
  ), '[]'::json) AS assignments`;

class WorksheetSet {
  static async findInSchool(setId, schoolId, client = pool) {
    const { rows } = await client.query(
      `SELECT ${SET_SELECT}
       FROM worksheet_sets s
       JOIN classes c ON c.class_id = s.class_id
       JOIN users u ON u.user_id = s.teacher_id
       WHERE s.set_id = $1 AND s.school_id = $2`,
      [setId, schoolId]
    );
    return rows[0];
  }

  static async findById(setId, client = pool) {
    const { rows } = await client.query(
      `SELECT ${SET_SELECT}
       FROM worksheet_sets s
       JOIN classes c ON c.class_id = s.class_id
       JOIN users u ON u.user_id = s.teacher_id
       WHERE s.set_id = $1`,
      [setId]
    );
    return rows[0];
  }

  static async findByRequest(requestId, client = pool) {
    const { rows } = await client.query('SELECT set_id FROM worksheet_sets WHERE request_id = $1', [requestId]);
    return rows[0];
  }

  /**
   * Stores the set, its three worksheets and the group assignments.
   * A device-chosen id that already exists is left as it was (`created: false`).
   */
  static async create(data, client) {
    const { rows } = await client.query(
      `INSERT INTO worksheet_sets (set_id, request_id, school_id, class_id, teacher_id, concept, skill, grade_level, language)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (set_id) DO NOTHING
       RETURNING set_id`,
      [
        data.id ?? null, data.requestId ?? null, data.schoolId, data.classId, data.teacherId,
        data.concept, data.skill ?? null, data.gradeLevel, data.language,
      ]
    );
    if (!rows[0]) return { created: false, set: await this.findById(data.id, client) };

    const setId = rows[0].set_id;
    for (const level of WORKSHEET_LEVELS) {
      const worksheet = data.worksheets[level];
      await client.query(
        `INSERT INTO worksheet_library (request_id, teacher_id, school_id, worksheet_title, curriculum_name,
           subject_name, topic_name, grade_level, difficulty, language, content, set_id, level)
         VALUES ($1, $2, $3, $4, $5, 'Home Language', $6, $7, $8, $9, $10, $11, $12)`,
        [
          data.requestId ?? null, data.teacherId, data.schoolId, worksheet.title, data.curriculumName ?? null,
          data.concept, data.gradeLevel, DIFFICULTY[level], data.language, JSON.stringify(worksheet), setId, level,
        ]
      );
    }
    await this.replaceAssignments(setId, data.assignments ?? [], client);
    return { created: true, set: await this.findInSchool(setId, data.schoolId, client) };
  }

  static async replaceAssignments(setId, assignments, client) {
    await client.query('DELETE FROM worksheet_set_groups WHERE set_id = $1', [setId]);
    for (const assignment of assignments) {
      await client.query(
        'INSERT INTO worksheet_set_groups (set_id, group_id, level) VALUES ($1, $2, $3)',
        [setId, assignment.group_id, assignment.level]
      );
    }
  }

  static async updateWorksheets(setId, worksheets, client) {
    for (const level of WORKSHEET_LEVELS) {
      if (!worksheets[level]) continue;
      await client.query(
        `UPDATE worksheet_library
         SET worksheet_title = $3, content = $4, updated_at = CURRENT_TIMESTAMP
         WHERE set_id = $1 AND level = $2`,
        [setId, level, worksheets[level].title, JSON.stringify(worksheets[level])]
      );
    }
    await client.query('UPDATE worksheet_sets SET updated_at = CURRENT_TIMESTAMP WHERE set_id = $1', [setId]);
  }

  static async delete(setId, client = pool) {
    await client.query('DELETE FROM worksheet_sets WHERE set_id = $1', [setId]);
  }

  /**
   * Records a digital attempt. A device-chosen id that already exists is left
   * as it was (`created: false`); the caller checks it belongs to this teacher.
   */
  static async recordAttempt(data, client = pool) {
    const { rows } = await client.query(
      `INSERT INTO worksheet_attempts (attempt_id, worksheet_id, learner_id, school_id, teacher_id,
         answers, marks_obtained, total_marks, recorded_at)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (attempt_id) DO NOTHING
       RETURNING attempt_id`,
      [
        data.id ?? null, data.worksheetId, data.learnerId, data.schoolId, data.teacherId,
        JSON.stringify(data.answers), data.marksObtained, data.totalMarks, data.recordedAt,
      ]
    );
    if (!rows[0]) return { created: false, attempt: await this.findAttempt(data.id, client) };
    return { created: true, attempt: await this.findAttempt(rows[0].attempt_id, client) };
  }

  static async findAttempt(attemptId, client = pool) {
    const { rows } = await client.query(
      `SELECT attempt_id, worksheet_id, learner_id, school_id, teacher_id, answers,
              marks_obtained, total_marks, recorded_at
       FROM worksheet_attempts WHERE attempt_id = $1`,
      [attemptId]
    );
    return rows[0];
  }

  /** Attempts for learners this teacher teaches, newest first. */
  static async attemptsForWorksheet(worksheetId, teacherId) {
    const { rows } = await pool.query(
      `SELECT a.attempt_id, a.learner_id, a.marks_obtained, a.total_marks, a.recorded_at,
              l.first_name, l.last_name
       FROM worksheet_attempts a
       JOIN learners l ON l.learner_id = a.learner_id
       WHERE a.worksheet_id = $1
         AND EXISTS (
           SELECT 1 FROM class_teacher_assignments cta
           JOIN classes c ON c.class_id = cta.class_id
           WHERE cta.teacher_id = $2 AND c.class_id = l.current_class_id)
       ORDER BY a.recorded_at DESC
       LIMIT 100`,
      [worksheetId, teacherId]
    );
    return rows;
  }

  /** Worksheets assigned to the groups of one class, for the Groups tab. */
  static async forClassGroups(classId, client = pool) {
    const { rows } = await client.query(
      `SELECT a.group_id, w.worksheet_id, w.worksheet_title, s.set_id, s.concept
       FROM worksheet_set_groups a
       JOIN worksheet_sets s ON s.set_id = a.set_id
       JOIN worksheet_library w ON w.set_id = s.set_id AND w.level = a.level
       WHERE s.class_id = $1
       ORDER BY s.created_at DESC, w.worksheet_title`,
      [classId]
    );
    return rows;
  }
}

export default WorksheetSet;
