import pool from '../config/database.js';
import { buildUpdateSet } from '../db/sql.js';
import { CURRENT_STATUSES } from './Learner.js';

// Reading groups within a class (migration 015). Only learners currently in the
// class are listed as members; a learner who left keeps their row but isn't shown.

const GROUP_COLUMNS = `
  g.group_id, g.school_id, g.class_id, g.name, g.focus_skill, g.notes, g.sort_order,
  g.created_by, g.created_at, g.updated_at`;

const MEMBERS_JSON = `
  COALESCE((
    SELECT json_agg(json_build_object('learner_id', l.learner_id, 'first_name', l.first_name, 'last_name', l.last_name)
                    ORDER BY l.last_name, l.first_name)
    FROM reading_group_members m
    JOIN learners l ON l.learner_id = m.learner_id
    WHERE m.group_id = g.group_id AND l.current_class_id = g.class_id AND l.academic_status = ANY($2)
  ), '[]')`;

const UPDATABLE = ['name', 'focus_skill', 'notes'];

class ReadingGroup {
  /** A class's groups, in order, each with its current members. */
  static async forClass(classId, client = pool) {
    const { rows } = await client.query(
      `SELECT ${GROUP_COLUMNS}, ${MEMBERS_JSON} AS members
       FROM reading_groups g WHERE g.class_id = $1
       ORDER BY g.sort_order, g.name`,
      [classId, CURRENT_STATUSES]
    );
    return rows;
  }

  /** One group with its class's name and whether the class is active, and its members. */
  static async find(groupId, client = pool) {
    const { rows } = await client.query(
      `SELECT ${GROUP_COLUMNS}, c.class_name, c.is_active AS class_is_active, ${MEMBERS_JSON} AS members
       FROM reading_groups g JOIN classes c ON c.class_id = g.class_id
       WHERE g.group_id = $1`,
      [groupId, CURRENT_STATUSES]
    );
    return rows[0];
  }

  /** @returns {{ id, created }} created is false when a group with this id already existed */
  static async create({ id, schoolId, classId, name, focusSkill, notes, createdBy }, client = pool) {
    const { rows } = await client.query(
      `INSERT INTO reading_groups (group_id, school_id, class_id, name, focus_skill, notes, sort_order, created_by)
       VALUES (COALESCE($1::uuid, uuid_generate_v4()), $2, $3, $4, $5, $6,
               (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM reading_groups WHERE class_id = $3), $7)
       ON CONFLICT (group_id) DO NOTHING
       RETURNING group_id`,
      [id ?? null, schoolId, classId, name, focusSkill ?? null, notes ?? null, createdBy]
    );
    return rows[0] ? { id: rows[0].group_id, created: true } : { id, created: false };
  }

  static async update(groupId, data) {
    const { setClause, values, nextParam } = buildUpdateSet(data, UPDATABLE);
    if (!setClause) return;
    await pool.query(
      `UPDATE reading_groups SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE group_id = $${nextParam}`,
      [...values, groupId]
    );
  }

  /**
   * Makes `learnerIds` the group's members. A learner in another group of the same
   * class moves to this one (one group per class). Call inside a transaction.
   */
  static async setMembers(group, learnerIds, client) {
    await client.query('DELETE FROM reading_group_members WHERE group_id = $1 AND NOT (learner_id = ANY($2::uuid[]))', [
      group.group_id,
      learnerIds,
    ]);
    for (const learnerId of learnerIds) {
      await client.query(
        `INSERT INTO reading_group_members (group_id, class_id, learner_id) VALUES ($1, $2, $3)
         ON CONFLICT (class_id, learner_id) DO UPDATE SET group_id = EXCLUDED.group_id,
           added_at = CASE WHEN reading_group_members.group_id = EXCLUDED.group_id
                           THEN reading_group_members.added_at ELSE CURRENT_TIMESTAMP END`,
        [group.group_id, group.class_id, learnerId]
      );
    }
    await client.query('UPDATE reading_groups SET updated_at = CURRENT_TIMESTAMP WHERE group_id = $1', [group.group_id]);
  }

  static async remove(groupId) {
    await pool.query('DELETE FROM reading_groups WHERE group_id = $1', [groupId]);
  }

  /** The group a learner is in within their current class, or undefined. */
  static async forLearner(learnerId) {
    const { rows } = await pool.query(
      `SELECT g.group_id, g.name, g.focus_skill
       FROM reading_group_members m
       JOIN reading_groups g ON g.group_id = m.group_id
       JOIN learners l ON l.learner_id = m.learner_id AND l.current_class_id = m.class_id
       WHERE m.learner_id = $1`,
      [learnerId]
    );
    return rows[0];
  }

  /** Every group a learner has been in, for the data export. */
  static async forLearnerExport(learnerId) {
    const { rows } = await pool.query(
      `SELECT g.name AS group_name, c.class_name, c.academic_year, m.added_at
       FROM reading_group_members m
       JOIN reading_groups g ON g.group_id = m.group_id
       JOIN classes c ON c.class_id = m.class_id
       WHERE m.learner_id = $1 ORDER BY c.academic_year, m.added_at`,
      [learnerId]
    );
    return rows;
  }
}

export default ReadingGroup;
