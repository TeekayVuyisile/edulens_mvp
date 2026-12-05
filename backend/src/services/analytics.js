// Loads what a term report and the class analytics screens need. Scores and
// levels are computed on read (services/literacy/analytics.js); only the
// teacher's comment is stored.

import pool from '../config/database.js';
import ClassModel from '../models/Class.js';
import { LiteracyAssessment } from '../models/Literacy.js';
import { LearningPathway } from '../models/Pathway.js';
import ReadingGroup from '../models/ReadingGroup.js';
import TermReport from '../models/TermReport.js';
import { SUBTASKS } from './literacy/subtasks.js';
import { buildClassAnalytics, buildSchoolAnalytics, levelInTerm } from './literacy/analytics.js';
import { termOn } from './literacy/subtasks.js';

export const capsLevel = (percentage) => {
  if (percentage >= 80) return 7;
  if (percentage >= 70) return 6;
  if (percentage >= 60) return 5;
  if (percentage >= 50) return 4;
  if (percentage >= 40) return 3;
  if (percentage >= 30) return 2;
  return 1;
};

const latestSkill = (sittings, subtask, term) => {
  for (const sitting of sittings ?? []) {
    if (sitting.term !== term) continue;
    const result = sitting.results.find((item) => item.subtask === subtask);
    if (result) return result;
  }
  return null;
};

const previousSkill = (sittings, subtask, term) => {
  for (const sitting of sittings ?? []) {
    if (sitting.term >= term) continue;
    const result = sitting.results.find((item) => item.subtask === subtask);
    if (result) return result;
  }
  return null;
};

/** Term to show when the caller didn't choose one: the latest term with a result, else the calendar term. */
export const defaultTerm = (sittings, today = new Date()) => {
  const terms = sittings.map((sitting) => sitting.term).filter((term) => term >= 1 && term <= 4);
  return terms.length ? Math.max(...terms) : termOn(today);
};

const classesInYear = async (schoolId, year) => {
  const { rows } = await pool.query(
    `SELECT class_id, class_name, grade_level, academic_year
     FROM classes WHERE school_id = $1 AND academic_year = $2
     ORDER BY CASE grade_level WHEN 'R' THEN 0 WHEN '1' THEN 1 WHEN '2' THEN 2 WHEN '3' THEN 3 ELSE 4 END, class_name`,
    [schoolId, year]
  );
  return rows;
};

/** Analytics for one class. `term` may be omitted. */
export const classAnalytics = async (klass, user, term) => {
  const learners = await ClassModel.learners(klass.class_id);
  const sittingsById = await LiteracyAssessment.forLearners(learners.map((learner) => learner.learner_id), {
    user,
    maxYear: klass.academic_year,
  });
  const chosen = term ?? defaultTerm(learners.flatMap((learner) => sittingsById.get(learner.learner_id) ?? []));
  const [pathwayRows, groups] = await Promise.all([
    LearningPathway.classSummary(klass.class_id),
    ReadingGroup.forClass(klass.class_id),
  ]);
  const analytics = buildClassAnalytics({
    learners,
    sittingsById,
    year: klass.academic_year,
    term: chosen,
    pathways: pathwayRows.map((row) => ({ learner_id: row.learner_id, done: row.finished, total: row.total })),
    groups: groups.map((group) => ({ name: group.name, members: group.members })),
  });
  return analytics;
};

/** Analytics across every class in a school year. */
export const schoolAnalytics = async (schoolId, user, { year, term, grade }) => {
  const current = await ClassModel.currentYear(schoolId);
  const academicYear = year ?? current;
  let classes = await classesInYear(schoolId, academicYear);
  if (grade) classes = classes.filter((klass) => klass.grade_level === grade);
  const loaded = [];
  for (const klass of classes) {
    const learners = await ClassModel.learners(klass.class_id);
    const sittingsById = await LiteracyAssessment.forLearners(learners.map((learner) => learner.learner_id), {
      user,
      maxYear: academicYear,
    });
    loaded.push({ ...klass, learners, sittingsById });
  }
  const chosen = term ?? defaultTerm(loaded.flatMap((klass) => klass.learners.flatMap((learner) => klass.sittingsById.get(learner.learner_id) ?? [])));
  const withAnalytics = [];
  for (const klass of loaded) {
    const [pathwayRows, groups] = await Promise.all([
      LearningPathway.classSummary(klass.class_id),
      ReadingGroup.forClass(klass.class_id),
    ]);
    withAnalytics.push({
      ...klass,
      analytics: buildClassAnalytics({
        learners: klass.learners,
        sittingsById: klass.sittingsById,
        year: academicYear,
        term: chosen,
        pathways: pathwayRows.map((row) => ({ learner_id: row.learner_id, done: row.finished, total: row.total })),
        groups: groups.map((group) => ({ name: group.name, members: group.members })),
      }),
    });
  }
  return buildSchoolAnalytics(withAnalytics, { year: academicYear, term: chosen });
};

const subjectMarks = async (learnerId, schoolId, year, term) => {
  const { rows } = await pool.query(
    `SELECT COALESCE(s.subject_name, 'Other') AS subject_name,
            ROUND(AVG(g.percentage), 1)::float AS average,
            COUNT(*)::int AS assessments
     FROM grades g
     JOIN assessments a ON a.assessment_id = g.assessment_id
     JOIN classes c ON c.class_id = a.class_id
     LEFT JOIN subjects s ON s.subject_id = a.subject_id
     WHERE g.learner_id = $1 AND c.school_id = $2 AND c.academic_year = $3
       AND a.term_number = $4 AND g.is_graded AND g.percentage IS NOT NULL
     GROUP BY 1
     ORDER BY 1`,
    [learnerId, schoolId, year, term]
  );
  return rows.map((row) => ({ ...row, caps_level: capsLevel(row.average) }));
};

/**
 * The term report for one learner. `audience` is `staff` or `parent`.
 * Parents never receive at-risk wording, bands, or the pathway.
 */
export const termReportFor = async (learner, { year, term, audience }) => {
  const academicYear = year ?? learner.academic_year ?? new Date().getFullYear();
  const sittings = (await LiteracyAssessment.forLearners([learner.learner_id], { maxYear: academicYear })).get(learner.learner_id) ?? [];
  const chosen = term ?? defaultTerm(sittings);
  const [subjects, comment, school, pathway] = await Promise.all([
    subjectMarks(learner.learner_id, learner.school_id, academicYear, chosen),
    TermReport.find(learner.learner_id, academicYear, chosen),
    // Letterhead details for the printed report: the school's contact details, the
    // learner's admission number and their current class teacher.
    pool.query(
      `SELECT s.school_name, s.contact_phone, s.contact_email, s.city, s.province, l.admission_number,
              (SELECT u.first_name || ' ' || u.last_name
                 FROM class_teacher_assignments cta
                 JOIN users u ON u.user_id = cta.teacher_id
                WHERE cta.class_id = l.current_class_id AND cta.is_primary
                LIMIT 1) AS class_teacher
         FROM schools s
         LEFT JOIN learners l ON l.learner_id = $2
        WHERE s.school_id = $1`,
      [learner.school_id, learner.learner_id]
    ),
    audience === 'staff' && learner.current_class_id ? LearningPathway.openFor(learner.learner_id, learner.current_class_id) : null,
  ]);

  let provisional = false;
  let levelsPending = false;
  const reading = [];
  for (const key of Object.keys(SUBTASKS)) {
    const result = latestSkill(sittings, key, chosen);
    if (!result) continue;
    const earlier = previousSkill(sittings, key, chosen);
    if (audience === 'parent') {
      const confirmed = result.band && !result.provisional;
      if (result.band && result.provisional) levelsPending = true;
      reading.push({
        subtask: key,
        label: SUBTASKS[key].label,
        score: result.score,
        previous_score: earlier?.score ?? null,
        level: confirmed ? (result.band === 'on_track' ? 'on_track' : 'extra_help') : null,
      });
    } else {
      if (result.provisional && result.band) provisional = true;
      reading.push({
        subtask: key,
        label: SUBTASKS[key].label,
        score: result.score,
        band: result.band,
        level: result.band,
        provisional: Boolean(result.provisional),
        previous_score: earlier?.score ?? null,
      });
    }
  }

  const focus = (pathway?.steps ?? []).filter((step) => step.status === 'todo').slice(0, 3).map((step) => step.title);

  return {
    school_name: school.rows[0]?.school_name ?? '',
    school: {
      contact_phone: school.rows[0]?.contact_phone ?? null,
      contact_email: school.rows[0]?.contact_email ?? null,
      city: school.rows[0]?.city ?? null,
      province: school.rows[0]?.province ?? null,
    },
    admission_number: school.rows[0]?.admission_number ?? null,
    class_teacher: school.rows[0]?.class_teacher ?? null,
    year: academicYear,
    term: chosen,
    learner: { learner_id: learner.learner_id, first_name: learner.first_name, last_name: learner.last_name },
    class_name: learner.class_name ?? 'No class',
    grade_level: learner.grade_level ?? '',
    subjects,
    reading,
    provisional,
    levels_pending: levelsPending,
    pathway: audience === 'staff'
      ? { done: (pathway?.steps ?? []).filter((step) => step.status === 'done').length, total: pathway?.steps?.length ?? 0, focus }
      : undefined,
    comment: comment?.comment ?? null,
    comment_id: comment?.comment_id ?? null,
    updated_at: comment?.updated_at ?? null,
    level: audience === 'staff' ? levelInTerm(sittings, chosen) : undefined,
  };
};

/** Rows for the school CSV: one per learner and skill assessed in the year. */
export const readingExportRows = async (schoolId, user, { year, classId, term }) => {
  const classes = (await classesInYear(schoolId, year)).filter((klass) => !classId || klass.class_id === classId);
  const lines = [['learner', 'admission_number', 'class', 'grade', 'year', 'term', 'skill', 'score', 'level', 'provisional']];
  for (const klass of classes) {
    const learners = await ClassModel.learners(klass.class_id);
    const sittingsById = await LiteracyAssessment.forLearners(learners.map((learner) => learner.learner_id), { user, maxYear: year });
    for (const learner of learners) {
      const seen = new Set();
      for (const sitting of sittingsById.get(learner.learner_id) ?? []) {
        if (sitting.academic_year !== year) continue;
        if (term && sitting.term !== term) continue;
        for (const result of sitting.results) {
          const key = `${sitting.term}:${result.subtask}`;
          if (seen.has(key)) continue;
          seen.add(key);
          lines.push([
            `${learner.last_name}, ${learner.first_name}`,
            learner.admission_number ?? '',
            klass.class_name,
            klass.grade_level,
            year,
            sitting.term,
            SUBTASKS[result.subtask]?.label ?? result.subtask,
            result.score,
            result.band ?? '',
            result.provisional ? 'yes' : 'no',
          ]);
        }
      }
    }
  }
  return lines;
};

export const csvEscape = (value) => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
