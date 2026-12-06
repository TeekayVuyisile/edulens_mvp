// Progress over time from a learner's marks (Phase A charts). Pure functions, so the
// charts stay simple and these are easy to test.

import { capsLevel } from './format';

/** Grade expectation on the CAPS scale: level 4 (50%) and above. */
export const EXPECTATION = 50;

const round1 = (n) => Math.round(n * 10) / 10;
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** "T2" or "T2 '25" when the years differ along the axis. */
export const termLabel = (point, showYear) => `T${point.term}${showYear ? ` ’${String(point.year).slice(-2)}` : ''}`;

/**
 * Average per school term, oldest first: [{ key, year, term, average, count }].
 * Accepts marks ({ academic_year, term_number, percentage }) or ready-made points
 * ({ year, term, average }) from the API. Only the latest `limit` terms are kept.
 */
export const termAverages = (marks, { limit = 8 } = {}) => {
  const groups = new Map();
  for (const m of marks) {
    const year = Number(m.academic_year ?? m.year);
    const term = Number(m.term_number ?? m.term);
    const value = m.percentage ?? m.average;
    if (!year || !term || value === null || value === undefined) continue;
    const key = `${year}-${term}`;
    if (!groups.has(key)) groups.set(key, { key, year, term, values: [] });
    groups.get(key).values.push(Number(value));
  }
  return [...groups.values()]
    .sort((a, b) => a.year - b.year || a.term - b.term)
    .slice(-limit)
    .map(({ values, ...point }) => ({
      ...point,
      average: round1(mean(values)),
      count: values.length,
    }));
};

/** The change between the last two terms, or null with fewer than two. */
export const latestChange = (points) => {
  if (points.length < 2) return null;
  const [before, now] = points.slice(-2);
  return { from: before, to: now, delta: round1(now.average - before.average) };
};

/**
 * Per subject: the change from the subject's previous term to its latest term
 * ({ [subject_name]: { delta, from, to } }), for the "▲ 6 since T2" hints.
 */
export const subjectChanges = (marks) => {
  const bySubject = new Map();
  for (const m of marks) {
    const name = m.subject_name ?? 'Other';
    if (!bySubject.has(name)) bySubject.set(name, []);
    bySubject.get(name).push(m);
  }
  const changes = {};
  for (const [name, list] of bySubject) {
    const change = latestChange(termAverages(list));
    if (change) changes[name] = change;
  }
  return changes;
};

/** Learners per CAPS level 1–7: [{ level, learners: [{ id, name, percentage }] }]. */
export const levelDistribution = (rows) => {
  const levels = [1, 2, 3, 4, 5, 6, 7].map((level) => ({
    level,
    learners: [],
  }));
  for (const row of rows) {
    if (row.percentage === null || row.percentage === undefined || Number.isNaN(row.percentage)) continue;
    levels[capsLevel(row.percentage) - 1].learners.push(row);
  }
  for (const entry of levels) entry.learners.sort((a, b) => b.percentage - a.percentage);
  return levels;
};

/**
 * A class marksheet (GET /api/teacher/classes/:id/marksheet) as one mark per row:
 * [{ academic_year, term_number, subject_name, assessment_id, percentage }].
 */
export const marksheetMarks = (sheet) => {
  if (!sheet) return [];
  const year = sheet.class?.academic_year;
  const byId = new Map(sheet.assessments.map((a) => [a.assessment_id, a]));
  const rows = [];
  for (const learner of sheet.learners) {
    for (const [id, percentage] of Object.entries(learner.marks)) {
      const a = byId.get(id);
      if (!a || percentage == null) continue;
      rows.push({ academic_year: year, term_number: a.term_number, subject_name: a.subject_name ?? 'Other', assessment_id: id, percentage });
    }
  }
  return rows;
};

/** Average per subject from mark rows: [{ subject_name, average, assessments }]. */
export const subjectAverages = (marks) => {
  const bySubject = new Map();
  for (const m of marks) {
    if (!bySubject.has(m.subject_name)) bySubject.set(m.subject_name, { values: [], assessments: new Set() });
    const entry = bySubject.get(m.subject_name);
    entry.values.push(Number(m.percentage));
    entry.assessments.add(m.assessment_id);
  }
  return [...bySubject].map(([subject_name, { values, assessments }]) => ({
    subject_name,
    average: round1(mean(values)),
    assessments: assessments.size,
  }));
};

/**
 * One plain sentence for a parent about a child's year so far, from the average mark and
 * the grade expectation (50%, CAPS level 4). Warm, never alarming: below the expectation
 * it says the child is working towards it.
 */
export const childSummary = (child) => {
  const grade = child.grade_level ? (child.grade_level === 'R' ? 'Grade R' : `Grade ${child.grade_level}`) : 'their grade';
  const name = child.first_name;
  if (child.average === null || child.average === undefined) return `${name} has no marks yet this year.`;
  if (child.average >= 70) return `${name} is doing very well: well above what ${grade} expects.`;
  if (child.average >= 60) return `${name} is doing well: a little above what ${grade} expects.`;
  if (child.average >= EXPECTATION) return `${name} is on track with what ${grade} expects.`;
  return `${name} is still working towards what ${grade} expects. The teacher can tell you how to help at home.`;
};
