import ClassModel from '../models/Class.js';
import Guardian from '../models/Guardian.js';
import TermReport from '../models/TermReport.js';
import pool from '../config/database.js';
import { findClassOr404, findEditableLearner, findLearnerOr404 } from './schoolAdmin/scope.js';
import { findClassForTeacher, findLearnerForTeacher, requireActiveClass } from './teacher/scope.js';
import {
  classAnalytics,
  csvEscape,
  readingExportRows,
  schoolAnalytics,
  termReportFor,
} from '../services/analytics.js';
import { renderTermReport } from '../services/termReportPdf.js';
import { bandFor, weakestBand } from '../services/literacy/profile.js';
import { SUBTASK_KEYS, termOn } from '../services/literacy/subtasks.js';
import { conflict, notFound } from '../utils/httpError.js';
import { created, ok } from '../utils/respond.js';

const filename = (report) => {
  const name = `${report.learner.first_name}-${report.learner.last_name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `term-report-${name}-${report.year}-term-${report.term}.pdf`;
};

const sendPdf = async (res, report, audience) => {
  const pdf = await renderTermReport(report, audience);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename(report)}"`);
  res.send(pdf);
};

const withSchool = async (learner) => {
  if (learner.school_id) {
    return { ...learner, current_class_id: learner.current_class_id ?? learner.class_id ?? null };
  }
  const { rows } = await pool.query('SELECT school_id, current_class_id FROM learners WHERE learner_id = $1', [learner.learner_id]);
  return { ...learner, school_id: rows[0]?.school_id, current_class_id: learner.class_id ?? rows[0]?.current_class_id ?? null };
};

// GET /api/teacher|school-admin/classes/:classId/analytics?term=
export const getClassAnalytics = async (req, res) => {
  const klass = req.user.role === 'teacher'
    ? await findClassForTeacher(req.params.classId, req.user.userId)
    : await findClassOr404(req.params.classId, req.user.schoolId);
  const term = req.query.term ? Number(req.query.term) : undefined;
  ok(res, { analytics: await classAnalytics(klass, req.user, term) });
};

// GET /api/school-admin/literacy/analytics?year=&term=&grade=
export const getSchoolAnalytics = async (req, res) => {
  const analytics = await schoolAnalytics(req.user.schoolId, req.user, {
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    grade: req.query.grade || undefined,
  });
  const years = await ClassModel.years(req.user.schoolId);
  ok(res, { analytics, years: years.length ? years : [analytics.year] });
};

const staffLearner = async (req) => (
  req.user.role === 'teacher'
    ? findLearnerForTeacher(req.params.learnerId, req.user)
    : findLearnerOr404(req.params.learnerId, req.user.schoolId)
);

const reportQuery = (req, learner) => termReportFor(learner, {
  year: req.query.year ? Number(req.query.year) : undefined,
  term: req.query.term ? Number(req.query.term) : undefined,
  audience: 'staff',
});

export const getTermReport = async (req, res) => {
  ok(res, { report: await reportQuery(req, await withSchool(await staffLearner(req))) });
};

export const downloadTermReport = async (req, res) => {
  const report = await reportQuery(req, await withSchool(await staffLearner(req)));
  await sendPdf(res, report, 'staff');
};

export const saveTermComment = async (req, res) => {
  const learner = req.user.role === 'teacher'
    ? requireActiveClass(await findLearnerForTeacher(req.params.learnerId, req.user))
    : await findEditableLearner(req.params.learnerId, req.user.schoolId);
  const year = Number(req.body.year);
  const term = Number(req.body.term);
  const comment = req.body.comment?.trim() || null;

  if (req.body.id) {
    const existing = await TermReport.findById(req.body.id);
    if (existing) {
      const same = existing.school_id === req.user.schoolId
        && existing.author_id === req.user.userId
        && existing.learner_id === learner.learner_id;
      if (!same) throw notFound('Report not found');
      return ok(res, { comment: existing }, 'Already saved');
    }
  }

  const current = await TermReport.find(learner.learner_id, year, term);
  if (current) {
    if (req.body.updated_at && new Date(req.body.updated_at).getTime() !== new Date(current.updated_at).getTime()) {
      throw conflict('This comment was changed. Reload it and try again.', { comment: current });
    }
    const row = await TermReport.update(current.comment_id, comment, req.user.userId);
    return ok(res, { comment: row }, 'Comment saved');
  }

  const { row, created: isNew } = await TermReport.create({
    id: req.body.id,
    learnerId: learner.learner_id,
    schoolId: learner.school_id,
    year,
    term,
    comment,
    authorId: req.user.userId,
  });
  if (!isNew) {
    if (row.school_id !== req.user.schoolId || row.author_id !== req.user.userId) throw notFound('Report not found');
    return ok(res, { comment: row }, 'Already saved');
  }
  return created(res, { comment: row }, 'Comment saved');
};

const parentChild = async (req) => {
  const child = (await Guardian.children(req.user.userId)).find((item) => item.learner_id === req.params.learnerId);
  if (!child) throw notFound('Child not found');
  return withSchool(child);
};

export const getParentTermReport = async (req, res) => {
  const report = await termReportFor(await parentChild(req), {
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    audience: 'parent',
  });
  ok(res, { report });
};

export const downloadParentTermReport = async (req, res) => {
  const report = await termReportFor(await parentChild(req), {
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    audience: 'parent',
  });
  await sendPdf(res, report, 'parent');
};

const cell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return csvEscape(text);
};

// GET /api/school-admin/literacy/export?year=&term=&class_id=
export const exportReading = async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : await ClassModel.currentYear(req.user.schoolId);
  const rows = await readingExportRows(req.user.schoolId, req.user, {
    year,
    classId: req.query.class_id,
    term: req.query.term ? Number(req.query.term) : undefined,
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="reading-${year}.csv"`);
  res.send(rows.map((line) => line.map(cell).join(',')).join('\n'));
};

// GET /api/super-admin/literacy/summary?year=&term=
// Counts only. No learner names.
export const platformSummary = async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : new Date().getFullYear();
  const { rows } = await pool.query(
    `SELECT a.literacy_assessment_id, a.learner_id, a.grade_level, a.term, a.school_id, sc.school_name,
            s.subtask, s.score::float AS score, b.on_track::float AS on_track, b.at_risk::float AS at_risk,
            b.is_provisional AS provisional
     FROM literacy_assessments a
     JOIN schools sc ON sc.school_id = a.school_id
     JOIN literacy_subtask_results s ON s.literacy_assessment_id = a.literacy_assessment_id
     LEFT JOIN literacy_benchmarks b
       ON b.language = a.language AND b.grade_level = a.grade_level AND b.subtask = s.subtask AND b.term = a.term
     WHERE a.academic_year = $1`,
    [year]
  );
  const byLearner = new Map();
  const schools = new Map();
  const assessmentIds = new Set();
  for (const row of rows) {
    assessmentIds.add(row.literacy_assessment_id);
    const school = schools.get(row.school_id) ?? { school_name: row.school_name, assessments: new Set(), learners: new Set() };
    school.assessments.add(row.literacy_assessment_id);
    school.learners.add(row.learner_id);
    schools.set(row.school_id, school);
    const learner = byLearner.get(row.learner_id) ?? { grade: row.grade_level, sittings: new Map() };
    const sitting = learner.sittings.get(row.literacy_assessment_id) ?? { term: row.term, results: [] };
    sitting.results.push({
      subtask: row.subtask,
      score: row.score,
      band: bandFor(row.score, { on_track: row.on_track, at_risk: row.at_risk }),
      provisional: row.provisional,
    });
    learner.sittings.set(row.literacy_assessment_id, sitting);
    byLearner.set(row.learner_id, learner);
  }
  const chosen = req.query.term
    ? Number(req.query.term)
    : (rows.length ? Math.max(...rows.map((row) => row.term)) : termOn(new Date()));
  const grades = new Map();
  for (const learner of byLearner.values()) {
    const sittings = [...learner.sittings.values()].sort((a, b) => b.term - a.term);
    const inTerm = sittings.filter((sitting) => sitting.term === chosen);
    const bands = SUBTASK_KEYS.map((subtask) => inTerm.flatMap((sitting) => sitting.results).find((result) => result.subtask === subtask)?.band ?? null);
    const level = weakestBand(bands);
    const grade = grades.get(learner.grade) ?? { grade: learner.grade, on_track: 0, needs_support: 0, urgent: 0, no_level: 0 };
    grade[level ?? 'no_level'] += 1;
    grades.set(learner.grade, grade);
  }
  ok(res, {
    summary: {
      year,
      term: chosen,
      assessments: assessmentIds.size,
      learners_assessed: byLearner.size,
      grades: [...grades.values()],
      schools: [...schools.values()].map((school) => ({
        school_name: school.school_name,
        assessments: school.assessments.size,
        learners_assessed: school.learners.size,
      })),
    },
  });
};
