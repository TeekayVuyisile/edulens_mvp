import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

const GRADE_1 = STARTER_FORMS[0].form_id;

let school;
let teacher;
let admin;
let klass;
let amahle;
let bongani;

// Grade 1, term 2 (May). The starter benchmarks for it: letter sounds on track at 20 per
// minute and at risk below 10; oral reading 8 and 4; reading comprehension 40% and 20%.
const record = (learner, results, overrides = {}) =>
  request(app)
    .post('/api/teacher/literacy/assessments')
    .set(authHeader(teacher))
    .send({ learner_id: learner.learner_id, form_id: GRADE_1, recorded_at: '2026-05-12T09:30:00+02:00', results, ...overrides });

const LETTERS_7 = { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 9, incorrect: [1, 3, 5] };
const LETTERS_34 = { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: [1, 5, 9, 14, 22, 30] };
const STORY_28 = { subtask: 'oral_reading', seconds_used: 60, last_attempted: 29, incorrect: [3, 17] };

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterContent);
  admin = await createUser({ role: 'school_admin' });
  school = admin.school_id;
  teacher = await createUser({ role: 'teacher', school_id: school });
  klass = await createClass({ school_id: school, class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 });
  await assignTeacher(teacher, klass);
  amahle = await createLearner({ klass, first_name: 'Amahle', last_name: 'Zulu' });
  bongani = await createLearner({ klass, first_name: 'Bongani', last_name: 'Dube' });
});

describe('reading levels on results', () => {
  it('each score carries the benchmark for the grade and term, and its band', async () => {
    const res = await record(amahle, [LETTERS_7, STORY_28]);
    expect(res.body.data.assessment.results).toEqual([
      expect.objectContaining({ subtask: 'letter_sounds', score: 7, on_track: 20, at_risk: 10, provisional: true, band: 'urgent' }),
      expect.objectContaining({ subtask: 'oral_reading', score: 28, on_track: 8, at_risk: 4, provisional: true, band: 'on_track' }),
    ]);
    const list = await request(app).get(`/api/teacher/literacy/assessments?learner_id=${amahle.learner_id}`).set(authHeader(teacher));
    expect(list.body.data.assessments[0].results[0].band).toBe('urgent');
  });

  it('has no band where no benchmark is set (Grade 1 oral reading in term 1)', async () => {
    const res = await record(amahle, [STORY_28], { recorded_at: '2026-02-12T09:30:00+02:00' });
    expect(res.body.data.assessment.results[0]).toMatchObject({ on_track: null, band: null });
  });
});

describe('literacy profiles (teachers)', () => {
  it('a class: every current learner, their level, and how many are at each', async () => {
    await record(amahle, [LETTERS_7, STORY_28]);
    await record(bongani, [LETTERS_34, STORY_28]);
    const third = await createLearner({ klass, first_name: 'Cebo' });

    const res = await request(app).get(`/api/teacher/literacy/profiles?class_id=${klass.class_id}`).set(authHeader(teacher));
    expect(res.status).toBe(200);
    const { year, profiles, counts } = res.body.data;
    expect(year).toBe(2026);
    expect(counts).toEqual({ on_track: 1, needs_support: 0, urgent: 1, no_level: 1 });
    const byId = Object.fromEntries(profiles.map((p) => [p.learner_id, p]));
    expect(byId[amahle.learner_id]).toMatchObject({ level: 'urgent', provisional: true, latest: { term: 2 } });
    expect(byId[bongani.learner_id].level).toBe('on_track');
    expect(byId[third.learner_id]).toMatchObject({ level: null, latest: null, skills: [] });
  });

  it('a learner: each skill’s latest score with the one before, to show progress', async () => {
    await record(amahle, [LETTERS_7, STORY_28]);
    await record(amahle, [LETTERS_34], { recorded_at: '2026-08-12T09:30:00+02:00' });

    const res = await request(app).get(`/api/teacher/literacy/learners/${amahle.learner_id}/profile`).set(authHeader(teacher));
    const { profile } = res.body.data;
    expect(profile.latest.term).toBe(3);
    expect(profile.level).toBe('on_track');
    expect(profile.watch).toEqual([]);
    expect(profile.skills).toEqual([
      expect.objectContaining({ subtask: 'letter_sounds', score: 34, term: 3, band: 'on_track', previous: expect.objectContaining({ score: 7, term: 2 }) }),
      expect.objectContaining({ subtask: 'oral_reading', score: 28, term: 2, previous: null }),
    ]);
  });

  it('only for the teacher’s own classes and learners', async () => {
    const stranger = await createUser({ role: 'teacher', school_id: school });
    expect((await request(app).get(`/api/teacher/literacy/profiles?class_id=${klass.class_id}`).set(authHeader(stranger))).status).toBe(404);
    expect((await request(app).get(`/api/teacher/literacy/learners/${amahle.learner_id}/profile`).set(authHeader(stranger))).status).toBe(404);
    expect((await request(app).get('/api/teacher/literacy/profiles').set(authHeader(teacher))).status).toBe(400);
  });
});

describe('literacy profiles (school admins)', () => {
  it('read any class or learner at their school, and the form behind a result', async () => {
    await record(amahle, [LETTERS_7]);
    const classRes = await request(app).get(`/api/school-admin/literacy/profiles?class_id=${klass.class_id}`).set(authHeader(admin));
    expect(classRes.body.data.counts).toMatchObject({ urgent: 1, no_level: 1 });
    const learnerRes = await request(app).get(`/api/school-admin/literacy/learners/${amahle.learner_id}/profile`).set(authHeader(admin));
    expect(learnerRes.body.data.profile.level).toBe('urgent');
    const form = await request(app).get(`/api/school-admin/literacy/forms/${GRADE_1}`).set(authHeader(admin));
    expect(form.body.data.form.subtasks.length).toBeGreaterThan(0);
  });

  it('nothing from another school', async () => {
    const otherAdmin = await createUser({ role: 'school_admin' });
    expect((await request(app).get(`/api/school-admin/literacy/profiles?class_id=${klass.class_id}`).set(authHeader(otherAdmin))).status).toBe(404);
    expect((await request(app).get(`/api/school-admin/literacy/learners/${amahle.learner_id}/profile`).set(authHeader(otherAdmin))).status).toBe(404);
  });
});

describe('reading on the parent portal', () => {
  let parent;
  const child = () => request(app).get(`/api/parent/children/${amahle.learner_id}`).set(authHeader(parent));

  beforeEach(async () => {
    parent = await createUser({ role: 'parent', school_id: null });
    await linkGuardian(parent, amahle);
  });

  it('shows the scores only while the benchmarks are provisional', async () => {
    await record(amahle, [LETTERS_7, STORY_28], { notes: 'Struggled with b and d.' });
    const { reading } = (await child()).body.data;
    expect(reading).toMatchObject({ year: 2026, term: 2, levels_pending: true });
    expect(reading.skills).toEqual([
      expect.objectContaining({ subtask: 'letter_sounds', score: 7, aim: null, level: null }),
      expect.objectContaining({ subtask: 'oral_reading', score: 28, aim: null, level: null }),
    ]);
    expect(JSON.stringify(reading)).not.toMatch(/Struggled|urgent|at_risk|responses|watch/);
  });

  it('with confirmed benchmarks, the aim and “on track” or “getting extra help”', async () => {
    await pool.query('UPDATE literacy_benchmarks SET is_provisional = false');
    await record(amahle, [LETTERS_7, STORY_28]);
    const { reading } = (await child()).body.data;
    expect(reading.levels_pending).toBe(false);
    expect(reading.skills.map((s) => [s.subtask, s.aim, s.level])).toEqual([
      ['letter_sounds', 20, 'extra_help'],
      ['oral_reading', 8, 'on_track'],
    ]);
  });

  it('is empty before the first assessment', async () => {
    const { reading } = (await child()).body.data;
    expect(reading).toMatchObject({ assessed_at: null, skills: [], levels_pending: false });
  });
});
