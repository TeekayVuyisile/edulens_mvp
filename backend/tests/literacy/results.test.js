import { randomUUID } from 'node:crypto';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { anonymiseLearners } from '../../src/services/retention.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

const GRADE_1 = STARTER_FORMS[0].form_id;
const GRADE_2 = STARTER_FORMS[1].form_id;

let school;
let teacher;
let otherTeacher;
let admin;
let klass;
let learner;

// A typical Grade 1 sitting: 34 of 40 letters, a story read to word 30, and the questions on it.
const sitting = (overrides = {}) => ({
  learner_id: learner.learner_id,
  form_id: GRADE_1,
  recorded_at: '2026-05-12T09:30:00+02:00',
  results: [
    { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: [1, 5, 9, 14, 22, 30] },
    { subtask: 'oral_reading', seconds_used: 60, last_attempted: 29, incorrect: [3, 17] },
    { subtask: 'reading_comprehension', answers: ['correct', 'correct', 'incorrect', null, null] },
  ],
  ...overrides,
});

const record = (user, body) => request(app).post('/api/teacher/literacy/assessments').set(authHeader(user)).send(body);

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterContent);
  admin = await createUser({ role: 'school_admin' });
  school = admin.school_id;
  teacher = await createUser({ role: 'teacher', school_id: school, first_name: 'Thandi' });
  otherTeacher = await createUser({ role: 'teacher', school_id: school });
  klass = await createClass({ school_id: school, class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 });
  await assignTeacher(teacher, klass);
  learner = await createLearner({ klass, first_name: 'Amahle' });
});

describe('recording a literacy assessment (teacher)', () => {
  it('scores what the device sent and stores it against the learner’s class and term', async () => {
    const res = await record(teacher, sitting());
    expect(res.status).toBe(201);
    const { assessment } = res.body.data;
    expect(assessment).toMatchObject({
      learner_id: learner.learner_id,
      learner_first_name: 'Amahle',
      class_id: klass.class_id,
      class_name: 'Grade 1A',
      grade_level: '1',
      language: 'English',
      form_title: 'English Grade 1 · Form A',
      academic_year: 2026,
      term: 2,
      assessor_first_name: 'Thandi',
    });
    expect(assessment.results).toEqual([
      expect.objectContaining({ subtask: 'letter_sounds', items_attempted: 40, items_correct: 34, score: 34 }),
      expect.objectContaining({ subtask: 'oral_reading', items_attempted: 30, items_correct: 28, score: 28 }),
      expect.objectContaining({ subtask: 'reading_comprehension', items_attempted: 3, items_correct: 2, score: 40 }),
    ]);
    expect(assessment.results[0].responses).toEqual({ last_attempted: 39, incorrect: [1, 5, 9, 14, 22, 30] });
  });

  it('stores a result sent twice only once (offline resend)', async () => {
    const id = randomUUID();
    expect((await record(teacher, sitting({ id }))).status).toBe(201);
    const again = await record(teacher, sitting({ id }));
    expect(again.status).toBe(200);
    expect(again.body.data.assessment.literacy_assessment_id).toBe(id);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM literacy_assessments');
    expect(rows[0].n).toBe(1);

    // Someone else's id reveals nothing.
    await assignTeacher(otherTeacher, klass, { is_primary: false });
    expect((await record(otherTeacher, sitting({ id }))).status).toBe(404);
  });

  it('explains bad responses next to the subtask they belong to', async () => {
    const res = await record(teacher, sitting({
      results: [{ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 5, incorrect: [8] }],
    }));
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ path: 'results[0].incorrect', msg: expect.any(String) }]);

    const missing = await record(teacher, { learner_id: learner.learner_id, form_id: GRADE_1, results: [] });
    expect(missing.status).toBe(400);
    expect(missing.body.errors.map((e) => e.path)).toContain('results');

    const future = await record(teacher, sitting({ recorded_at: '2099-01-01T00:00:00Z' }));
    expect(future.status).toBe(400);
    expect(future.body.errors[0].path).toBe('recorded_at');
  });

  it('can use any published form, but not drafts or archived ones', async () => {
    // A Grade 1 learner may be assessed with an easier or harder form; the grade stored is their class's.
    const grade2 = await record(teacher, sitting({
      form_id: GRADE_2,
      results: [{ subtask: 'nonwords', seconds_used: 60, last_attempted: 9, incorrect: [] }],
    }));
    expect(grade2.status).toBe(201);
    expect(grade2.body.data.assessment.grade_level).toBe('1');

    await pool.query("UPDATE literacy_forms SET status = 'archived' WHERE form_id = $1", [GRADE_2]);
    expect((await record(teacher, sitting({ form_id: GRADE_2 }))).body.message).toMatch(/archived/);
    await pool.query("UPDATE literacy_forms SET status = 'draft' WHERE form_id = $1", [GRADE_2]);
    expect((await record(teacher, sitting({ form_id: GRADE_2 }))).status).toBe(404);
    await request(app).get(`/api/teacher/literacy/forms/${GRADE_2}`).set(authHeader(teacher)).expect(404);
  });

  it('only for learners in the teacher’s own active classes', async () => {
    const otherClass = await createClass({ school_id: school });
    const stranger = await createLearner({ klass: otherClass });
    expect((await record(teacher, sitting({ learner_id: stranger.learner_id }))).status).toBe(404);

    const otherSchool = await createLearner({ klass: await createClass() });
    expect((await record(teacher, sitting({ learner_id: otherSchool.learner_id }))).status).toBe(404);

    await pool.query('UPDATE classes SET is_active = false WHERE class_id = $1', [klass.class_id]);
    const closed = await record(teacher, sitting());
    expect(closed.status).toBe(400);
    expect(closed.body.message).toMatch(/no longer active/);
  });

  it('tells the assessment screen whether the learner’s class is active, and its language', async () => {
    await pool.query("UPDATE classes SET language_of_teaching = 'English' WHERE class_id = $1", [klass.class_id]);
    const res = await request(app).get(`/api/teacher/learners/${learner.learner_id}`).set(authHeader(teacher));
    expect(res.body.data.learner).toMatchObject({ class_is_active: true, language_of_teaching: 'English', grade_level: '1' });
  });

  it('lists the published forms, with their content for running a sitting', async () => {
    const list = await request(app).get('/api/teacher/literacy/forms?grade=1&language=English').set(authHeader(teacher));
    expect(list.body.data.forms.map((f) => f.form_id)).toEqual([GRADE_1]);
    const form = await request(app).get(`/api/teacher/literacy/forms/${GRADE_1}`).set(authHeader(teacher));
    expect(form.body.data.form.subtasks[0]).toMatchObject({ subtask: 'initial_sound', instructions: expect.any(String) });
  });
});

describe('reading results', () => {
  it('a teacher lists by class or learner, and sees learners’ earlier results from other classes', async () => {
    const first = (await record(teacher, sitting())).body.data.assessment;
    await request(app).get('/api/teacher/literacy/assessments').set(authHeader(teacher)).expect(400);

    const byClass = await request(app).get(`/api/teacher/literacy/assessments?class_id=${klass.class_id}`).set(authHeader(teacher));
    expect(byClass.body.data.assessments.map((a) => a.literacy_assessment_id)).toEqual([first.literacy_assessment_id]);
    // Lists carry scores, not the item-by-item responses.
    expect(byClass.body.data.assessments[0].results[0].responses).toBeUndefined();

    // The learner moves to another teacher's class: that teacher sees the earlier result too.
    const nextClass = await createClass({ school_id: school, grade_level: '2' });
    await assignTeacher(otherTeacher, nextClass);
    await pool.query('UPDATE learners SET current_class_id = $1 WHERE learner_id = $2', [nextClass.class_id, learner.learner_id]);
    const byLearner = await request(app)
      .get(`/api/teacher/literacy/assessments?learner_id=${learner.learner_id}`)
      .set(authHeader(otherTeacher));
    expect(byLearner.body.data.assessments).toHaveLength(1);
    await request(app).get(`/api/teacher/literacy/assessments/${first.literacy_assessment_id}`).set(authHeader(otherTeacher)).expect(200);

    // A teacher with no link to the class or learner sees nothing.
    const outsider = await createUser({ role: 'teacher', school_id: school });
    await request(app).get(`/api/teacher/literacy/assessments/${first.literacy_assessment_id}`).set(authHeader(outsider)).expect(404);
    await request(app).get(`/api/teacher/literacy/assessments?class_id=${klass.class_id}`).set(authHeader(outsider)).expect(404);
  });

  it('a school admin reads every result at their school, filtered, and none from other schools', async () => {
    const mine = (await record(teacher, sitting())).body.data.assessment;
    const list = await request(app).get('/api/school-admin/literacy/assessments?term=2&year=2026').set(authHeader(admin));
    expect(list.body.data.assessments.map((a) => a.literacy_assessment_id)).toEqual([mine.literacy_assessment_id]);
    expect(list.body.data.pagination).toMatchObject({ total: 1 });
    expect((await request(app).get('/api/school-admin/literacy/assessments?term=3').set(authHeader(admin))).body.data.assessments).toEqual([]);

    const detail = await request(app).get(`/api/school-admin/literacy/assessments/${mine.literacy_assessment_id}`).set(authHeader(admin));
    expect(detail.body.data.assessment.results[0].responses).toBeDefined();

    const otherAdmin = await createUser({ role: 'school_admin' });
    await request(app).get(`/api/school-admin/literacy/assessments/${mine.literacy_assessment_id}`).set(authHeader(otherAdmin)).expect(404);
    expect((await request(app).get('/api/school-admin/literacy/assessments').set(authHeader(otherAdmin))).body.data.assessments).toEqual([]);
  });

  it('parents can’t reach any of it', async () => {
    const parent = await createUser({ role: 'parent', school_id: null });
    await request(app).get(`/api/teacher/literacy/assessments?class_id=${klass.class_id}`).set(authHeader(parent)).expect(403);
    await request(app).get('/api/school-admin/literacy/assessments').set(authHeader(parent)).expect(403);
  });
});

describe('deleting a result', () => {
  it('only the teacher who recorded it, while the class is active', async () => {
    const result = (await record(teacher, sitting())).body.data.assessment;
    const url = `/api/teacher/literacy/assessments/${result.literacy_assessment_id}`;

    await assignTeacher(otherTeacher, klass, { is_primary: false });
    expect((await request(app).delete(url).set(authHeader(otherTeacher))).body.message).toMatch(/Only the teacher who recorded/);

    await pool.query('UPDATE classes SET is_active = false WHERE class_id = $1', [klass.class_id]);
    await request(app).delete(url).set(authHeader(teacher)).expect(400);
    await pool.query('UPDATE classes SET is_active = true WHERE class_id = $1', [klass.class_id]);

    await request(app).delete(url).set(authHeader(teacher)).expect(200);
    await request(app).get(url).set(authHeader(teacher)).expect(404);
  });
});

describe('literacy results are part of the learner’s record', () => {
  it('stop the learner being deleted, and are in the data export', async () => {
    await record(teacher, sitting({ notes: 'Tracks the words with a finger.' }));

    const del = await request(app).delete(`/api/school-admin/learners/${learner.learner_id}`).set(authHeader(admin));
    expect(del.status).toBe(409);
    expect(del.body.message).toMatch(/literacy results/);

    const exported = await request(app).get(`/api/school-admin/learners/${learner.learner_id}/export`).set(authHeader(admin));
    expect(exported.body.data.literacy_assessments).toEqual([
      expect.objectContaining({ form_title: 'English Grade 1 · Form A', notes: 'Tracks the words with a finger.', results: expect.any(Array) }),
    ]);
  });

  it('lose their notes, but keep their scores, when the learner is anonymised', async () => {
    await record(teacher, sitting({ notes: 'Tracks the words with a finger.' }));
    await pool.query("UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1", [learner.learner_id]);
    await pool.query("UPDATE learners SET left_at = NOW() - INTERVAL '11 years' WHERE learner_id = $1", [learner.learner_id]);
    expect(await anonymiseLearners([learner.learner_id])).toBe(1);

    const { rows } = await pool.query(
      `SELECT a.notes, COUNT(s.*)::int AS results FROM literacy_assessments a
       JOIN literacy_subtask_results s USING (literacy_assessment_id) GROUP BY a.notes`
    );
    expect(rows).toEqual([{ notes: null, results: 3 }]);
  });
});
