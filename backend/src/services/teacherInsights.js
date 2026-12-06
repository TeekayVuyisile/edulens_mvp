import pool from '../config/database.js';

// "Worth a look" on the teacher dashboard: things a teacher may want to follow up, computed
// on read and never stored. Only learners currently in the teacher's active classes.

/** A drop this large (percentage points) between two terms is worth a look. */
export const DROP_POINTS = 15;

/**
 * Learners whose average in their latest marked term of this class year is at least
 * `minDrop` points below the term before. Biggest drops first.
 */
export const droppedLearners = async (teacherId, { minDrop = DROP_POINTS, limit = 5 } = {}) => {
  const { rows } = await pool.query(
    `WITH mine AS (
       SELECT DISTINCT l.learner_id, l.first_name, l.last_name, c.class_id, c.class_name, c.academic_year
         FROM learners l
         JOIN classes c ON c.class_id = l.current_class_id AND c.is_active
         JOIN class_teacher_assignments cta ON cta.class_id = c.class_id AND cta.teacher_id = $1
        WHERE l.academic_status IN ('active', 'repeated') AND l.anonymised_at IS NULL
     ),
     terms AS (
       SELECT g.learner_id, ac.academic_year, a.term_number,
              AVG(g.percentage)::float AS average,
              ROW_NUMBER() OVER (PARTITION BY g.learner_id ORDER BY ac.academic_year DESC, a.term_number DESC) AS rn
         FROM grades g
         JOIN mine m ON m.learner_id = g.learner_id
         JOIN assessments a ON a.assessment_id = g.assessment_id AND a.term_number IS NOT NULL
         JOIN classes ac ON ac.class_id = a.class_id
        WHERE g.is_graded AND g.percentage IS NOT NULL
        GROUP BY g.learner_id, ac.academic_year, a.term_number
     )
     SELECT m.learner_id, m.first_name, m.last_name, m.class_id, m.class_name,
            ROUND(latest.average::numeric, 1)::float AS average,
            ROUND(before.average::numeric, 1)::float AS previous_average,
            latest.term_number AS term, before.term_number AS previous_term,
            before.academic_year AS previous_year
       FROM mine m
       JOIN terms latest ON latest.learner_id = m.learner_id AND latest.rn = 1 AND latest.academic_year = m.academic_year
       JOIN terms before ON before.learner_id = m.learner_id AND before.rn = 2
      WHERE before.average - latest.average >= $2
      ORDER BY before.average - latest.average DESC, m.first_name, m.last_name
      LIMIT $3`,
    [teacherId, minDrop, limit]
  );
  return rows.map((r) => ({ ...r, drop: Math.round((r.previous_average - r.average) * 10) / 10 }));
};
