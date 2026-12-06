import pool from '../config/database.js';

// Global search (Ctrl K). Every role searches only what it may already open:
//   teacher      – learners currently in their classes, their classes, assessments in their classes
//   school_admin – learners, classes and teachers at their school
//   parent       – their own (linked) children
//   super_admin  – schools and staff accounts (never learners: they hold no learner data)
// Anonymised learners are never returned. Results carry the app link to open.

export const MIN_QUERY = 2;
const PER_GROUP = 5;

/** ILIKE pattern for "contains", with the user's % and _ taken literally. */
const contains = (q) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const gradeName = (grade) => (grade === 'R' ? 'Grade R' : `Grade ${grade}`);
const joinBits = (...bits) => bits.filter(Boolean).join(' · ');

const LEARNER_MATCH = `(l.first_name || ' ' || l.last_name ILIKE $1 ESCAPE '\\'
   OR l.last_name || ' ' || l.first_name ILIKE $1 ESCAPE '\\'
   OR l.admission_number ILIKE $1 ESCAPE '\\')`;

const teacherSearch = async (user, pattern) => {
  const [learners, classes, assessments] = await Promise.all([
    pool.query(
      `SELECT DISTINCT l.learner_id, l.first_name, l.last_name, c.class_name
         FROM learners l
         JOIN classes c ON c.class_id = l.current_class_id
         JOIN class_teacher_assignments cta ON cta.class_id = c.class_id AND cta.teacher_id = $2
        WHERE l.anonymised_at IS NULL AND ${LEARNER_MATCH}
        ORDER BY l.first_name, l.last_name
        LIMIT ${PER_GROUP}`,
      [pattern, user.userId]
    ),
    pool.query(
      `SELECT c.class_id, c.class_name, c.grade_level, c.academic_year, c.is_active
         FROM classes c
         JOIN class_teacher_assignments cta ON cta.class_id = c.class_id AND cta.teacher_id = $2
        WHERE c.class_name ILIKE $1 ESCAPE '\\'
        ORDER BY c.is_active DESC, c.academic_year DESC, c.class_name
        LIMIT ${PER_GROUP}`,
      [pattern, user.userId]
    ),
    pool.query(
      `SELECT a.assessment_id, a.assessment_name, a.term_number, c.class_name, s.subject_name
         FROM assessments a
         JOIN classes c ON c.class_id = a.class_id
         JOIN class_teacher_assignments cta ON cta.class_id = c.class_id AND cta.teacher_id = $2
         LEFT JOIN subjects s ON s.subject_id = a.subject_id
        WHERE a.assessment_name ILIKE $1 ESCAPE '\\' OR s.subject_name ILIKE $1 ESCAPE '\\'
        ORDER BY a.created_at DESC
        LIMIT ${PER_GROUP}`,
      [pattern, user.userId]
    ),
  ]);
  return [
    {
      type: 'learners',
      label: 'Learners',
      items: learners.rows.map((r) => ({
        id: r.learner_id,
        title: `${r.first_name} ${r.last_name}`,
        subtitle: r.class_name,
        link: `/teacher/learners/${r.learner_id}`,
      })),
    },
    {
      type: 'classes',
      label: 'Classes',
      items: classes.rows.map((r) => ({
        id: r.class_id,
        title: r.class_name,
        subtitle: joinBits(gradeName(r.grade_level), r.academic_year, !r.is_active && 'Past class'),
        link: `/teacher/classes/${r.class_id}`,
      })),
    },
    {
      type: 'assessments',
      label: 'Assessments',
      items: assessments.rows.map((r) => ({
        id: r.assessment_id,
        title: r.assessment_name,
        subtitle: joinBits(r.class_name, r.subject_name, r.term_number && `Term ${r.term_number}`),
        link: `/teacher/assessments/${r.assessment_id}`,
      })),
    },
  ];
};

const schoolAdminSearch = async (user, pattern) => {
  const [learners, classes, teachers] = await Promise.all([
    pool.query(
      `SELECT l.learner_id, l.first_name, l.last_name, l.admission_number, l.academic_status, c.class_name
         FROM learners l
         LEFT JOIN classes c ON c.class_id = l.current_class_id
        WHERE l.school_id = $2 AND l.anonymised_at IS NULL AND ${LEARNER_MATCH}
        ORDER BY (l.academic_status IN ('active', 'repeated')) DESC, l.first_name, l.last_name
        LIMIT ${PER_GROUP}`,
      [pattern, user.schoolId]
    ),
    pool.query(
      `SELECT class_id, class_name, grade_level, academic_year, is_active
         FROM classes
        WHERE school_id = $2 AND class_name ILIKE $1 ESCAPE '\\'
        ORDER BY is_active DESC, academic_year DESC, class_name
        LIMIT ${PER_GROUP}`,
      [pattern, user.schoolId]
    ),
    pool.query(
      `SELECT user_id, first_name, last_name, email, is_active
         FROM users
        WHERE school_id = $2 AND role = 'teacher'
          AND (first_name || ' ' || last_name ILIKE $1 ESCAPE '\\' OR email ILIKE $1 ESCAPE '\\')
        ORDER BY is_active DESC, first_name, last_name
        LIMIT ${PER_GROUP}`,
      [pattern, user.schoolId]
    ),
  ]);
  const learnerStatus = (r) => {
    if (r.academic_status === 'active' || r.academic_status === 'repeated') return r.class_name ?? 'Not in a class';
    return r.academic_status === 'graduated' ? 'Graduated' : 'Left the school';
  };
  return [
    {
      type: 'learners',
      label: 'Learners',
      items: learners.rows.map((r) => ({
        id: r.learner_id,
        title: `${r.first_name} ${r.last_name}`,
        subtitle: joinBits(learnerStatus(r), r.admission_number && `No. ${r.admission_number}`),
        link: `/school-admin/learners/${r.learner_id}`,
      })),
    },
    {
      type: 'classes',
      label: 'Classes',
      items: classes.rows.map((r) => ({
        id: r.class_id,
        title: r.class_name,
        subtitle: joinBits(gradeName(r.grade_level), r.academic_year, !r.is_active && 'Closed'),
        link: `/school-admin/classes/${r.class_id}`,
      })),
    },
    {
      type: 'teachers',
      label: 'Teachers',
      items: teachers.rows.map((r) => ({
        id: r.user_id,
        title: `${r.first_name} ${r.last_name}`,
        subtitle: joinBits(r.email, !r.is_active && 'Inactive'),
        link: `/school-admin/teachers?q=${encodeURIComponent(`${r.first_name} ${r.last_name}`)}`,
      })),
    },
  ];
};

const parentSearch = async (user, pattern) => {
  const { rows } = await pool.query(
    `SELECT l.learner_id, l.first_name, l.last_name, c.class_name, s.school_name
       FROM guardian_links gl
       JOIN learners l ON l.learner_id = gl.learner_id
       JOIN schools s ON s.school_id = l.school_id AND s.is_active
       LEFT JOIN classes c ON c.class_id = l.current_class_id
      WHERE gl.guardian_id = $2 AND l.anonymised_at IS NULL AND ${LEARNER_MATCH}
      ORDER BY l.first_name
      LIMIT ${PER_GROUP}`,
    [pattern, user.userId]
  );
  return [
    {
      type: 'children',
      label: 'My children',
      items: rows.map((r) => ({
        id: r.learner_id,
        title: `${r.first_name} ${r.last_name}`,
        subtitle: joinBits(r.class_name, r.school_name),
        link: `/parent/children/${r.learner_id}`,
      })),
    },
  ];
};

const superAdminSearch = async (_user, pattern) => {
  const [schools, users] = await Promise.all([
    pool.query(
      `SELECT school_id, school_name, school_code, city, is_active
         FROM schools
        WHERE school_name ILIKE $1 ESCAPE '\\' OR school_code ILIKE $1 ESCAPE '\\' OR city ILIKE $1 ESCAPE '\\'
        ORDER BY is_active DESC, school_name
        LIMIT ${PER_GROUP}`,
      [pattern]
    ),
    pool.query(
      `SELECT u.user_id, u.first_name, u.last_name, u.email, u.role, s.school_name
         FROM users u
         LEFT JOIN schools s ON s.school_id = u.school_id
        WHERE u.role IN ('super_admin', 'school_admin', 'teacher')
          AND (u.first_name || ' ' || u.last_name ILIKE $1 ESCAPE '\\' OR u.email ILIKE $1 ESCAPE '\\')
        ORDER BY u.first_name, u.last_name
        LIMIT ${PER_GROUP}`,
      [pattern]
    ),
  ]);
  const roleName = { super_admin: 'Super admin', school_admin: 'School admin', teacher: 'Teacher' };
  return [
    {
      type: 'schools',
      label: 'Schools',
      items: schools.rows.map((r) => ({
        id: r.school_id,
        title: r.school_name,
        subtitle: joinBits(r.school_code, r.city, !r.is_active && 'Inactive'),
        link: `/super-admin/schools/${r.school_id}`,
      })),
    },
    {
      type: 'users',
      label: 'Staff accounts',
      items: users.rows.map((r) => ({
        id: r.user_id,
        title: `${r.first_name} ${r.last_name}`,
        subtitle: joinBits(roleName[r.role], r.school_name),
        link: `/super-admin/users?q=${encodeURIComponent(r.email)}`,
      })),
    },
  ];
};

const BY_ROLE = {
  teacher: teacherSearch,
  school_admin: schoolAdminSearch,
  parent: parentSearch,
  super_admin: superAdminSearch,
};

/** Groups of results for `q`, empty groups left out. Shorter queries return nothing. */
export const search = async (user, q) => {
  const query = (q ?? '').trim();
  const run = BY_ROLE[user.role];
  if (!run || query.length < MIN_QUERY) return [];
  const groups = await run(user, contains(query));
  return groups.filter((g) => g.items.length > 0);
};
