import { randomUUID } from 'node:crypto';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { ensureStarterActivities, STARTER_ACTIVITIES } from '../../src/services/literacy/starterActivities.js';
import { anonymiseLearners } from '../../src/services/retention.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

const GRADE_1 = STARTER_FORMS[0].form_id;
const activityId = (title) => STARTER_ACTIVITIES.find((a) => a.title === title).activity_id;

let admin;
let school;
let teacher;
let klass;
let amahle;
let bongani;

// Grade 1: letter sounds on track at 20 per minute (term 2) and 30 (term 3), at risk below half.
const letters = (correct) => ({ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: Array.from({ length: 40 - correct }, (_, i) => 39 - i) });
const assess = (learner, correct, recordedAt = '2026-05-12T09:30:00+02:00') =>
  request(app)
    .post('/api/teacher/literacy/assessments')
    .set(authHeader(teacher))
    .send({ learner_id: learner.learner_id, form_id: GRADE_1, recorded_at: recordedAt, results: [letters(correct)] });

const pathwayUrl = (learner) => `/api/teacher/learners/${learner.learner_id}/pathway`;
const getPathway = (learner, user = teacher) => request(app).get(pathwayUrl(learner)).set(authHeader(user));
const start = (learner, body = {}, user = teacher) => request(app).post(pathwayUrl(learner)).set(authHeader(user)).send(body);
const titles = (steps) => steps.map((s) => s.title);

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterContent);
  await withTransaction(ensureStarterActivities);
  admin = await createUser({ role: 'school_admin' });
  school = admin.school_id;
  teacher = await createUser({ role: 'teacher', school_id: school });
  klass = await createClass({ school_id: school, class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 });
  await assignTeacher(teacher, klass);
  amahle = await createLearner({ klass, first_name: 'Amahle' });
  bongani = await createLearner({ klass, first_name: 'Bongani' });
});

describe('a learner’s pathway', () => {
  it('is previewed from the reading profile, then started once (device id)', async () => {
    await assess(amahle, 5); // urgent
    const preview = (await getPathway(amahle)).body.data;
    expect(preview.pathway).toBeNull();
    expect(preview.plan.skills).toEqual([{ skill: 'letter_sounds', reason: 'urgent' }]);
    expect(titles(preview.plan.steps)).toEqual(['Sky writing with sounds', 'Letter sound flash and swap', 'Beat the clock: letter sounds']);

    const id = randomUUID();
    const res = await start(amahle, { id });
    expect(res.status).toBe(201);
    expect(res.body.data.pathway).toMatchObject({ pathway_id: id, status: 'open' });
    expect(res.body.data.pathway.steps.map((s) => [s.title, s.status, s.reason])).toEqual([
      ['Sky writing with sounds', 'todo', 'urgent'],
      ['Letter sound flash and swap', 'todo', 'urgent'],
      ['Beat the clock: letter sounds', 'todo', 'urgent'],
    ]);
    expect(res.body.data.plan).toBeNull();

    expect((await start(amahle, { id })).status).toBe(200);
    expect((await start(amahle)).body.message).toBe('This learner already has a pathway');
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM learning_pathways');
    expect(rows[0].n).toBe(1);
  });

  it('needs a reading level first', async () => {
    const res = await start(bongani);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/assess this learner’s reading first/);
  });

  it('records each step done or skipped with a note, and takes activities from the library', async () => {
    await assess(amahle, 5);
    const { pathway } = (await start(amahle)).body.data;
    const [first, second] = pathway.steps;
    const put = (step, body) => request(app).put(`/api/teacher/pathways/${pathway.pathway_id}/steps/${step.step_id}`).set(authHeader(teacher)).send(body);

    const done = await put(first, { status: 'done', note: 'Knew s, a, t' });
    expect(done.body.data.pathway.steps[0]).toMatchObject({ status: 'done', note: 'Knew s, a, t' });
    expect(done.body.data.pathway.steps[0].completed_at).toBeTruthy();
    await put(second, { status: 'skipped' });
    const undone = await put(first, { status: 'todo' });
    expect(undone.body.data.pathway.steps[0]).toMatchObject({ status: 'todo', completed_at: null, note: 'Knew s, a, t' });

    const add = (id) => request(app).post(`/api/teacher/pathways/${pathway.pathway_id}/steps`).set(authHeader(teacher)).send({ activity_id: id });
    const added = await add(activityId('Echo reading'));
    expect(added.status).toBe(201);
    expect(added.body.data.pathway.steps.at(-1)).toMatchObject({ title: 'Echo reading', reason: 'teacher', skill: 'oral_reading' });
    expect((await add(activityId('Echo reading'))).status).toBe(409);
  });

  it('after a newer assessment is flagged stale and re-planned, keeping finished steps', async () => {
    await assess(amahle, 5);
    const { pathway } = (await start(amahle)).body.data;
    await request(app).put(`/api/teacher/pathways/${pathway.pathway_id}/steps/${pathway.steps[0].step_id}`).set(authHeader(teacher)).send({ status: 'done' });

    // Term 3: letter sounds on track (32 ≥ 30), so the plan moves to a stretch activity.
    await assess(amahle, 32, '2026-08-12T09:30:00+02:00');
    const view = (await getPathway(amahle)).body.data;
    expect(view.stale).toBe(true);
    expect(view.plan.skills).toEqual([{ skill: 'letter_sounds', reason: 'stretch' }]);

    const res = await request(app).post(`/api/teacher/pathways/${pathway.pathway_id}/replan`).set(authHeader(teacher));
    expect(res.body.data.stale).toBe(false);
    expect(res.body.data.pathway.steps.map((s) => [s.title, s.status])).toEqual([
      ['Sky writing with sounds', 'done'],
      ['Beat the clock: letter sounds', 'todo'],
    ]);
  });

  it('can be closed, and a new one started; finished activities aren’t suggested again', async () => {
    await assess(amahle, 5);
    const { pathway } = (await start(amahle)).body.data;
    await request(app).put(`/api/teacher/pathways/${pathway.pathway_id}/steps/${pathway.steps[0].step_id}`).set(authHeader(teacher)).send({ status: 'done' });
    expect((await request(app).post(`/api/teacher/pathways/${pathway.pathway_id}/close`).set(authHeader(teacher))).status).toBe(200);

    const again = await start(amahle);
    expect(again.status).toBe(201);
    expect(titles(again.body.data.pathway.steps)).toEqual(['Letter sound flash and swap', 'Beat the clock: letter sounds']);
    expect((await request(app).post(`/api/teacher/pathways/${pathway.pathway_id}/replan`).set(authHeader(teacher))).status).toBe(400);
  });

  it('only for the class’s teachers; read only once the class is inactive; school admins read it', async () => {
    await assess(amahle, 5);
    const { pathway } = (await start(amahle)).body.data;
    const stranger = await createUser({ role: 'teacher', school_id: school });
    expect((await getPathway(amahle, stranger)).status).toBe(404);
    expect((await request(app).post(`/api/teacher/pathways/${pathway.pathway_id}/close`).set(authHeader(stranger))).status).toBe(404);

    const adminView = await request(app).get(`/api/school-admin/learners/${amahle.learner_id}/pathway`).set(authHeader(admin));
    expect(adminView.body.data).toMatchObject({ pathway: { pathway_id: pathway.pathway_id }, plan: null });
    const otherAdmin = await createUser({ role: 'school_admin' });
    expect((await request(app).get(`/api/school-admin/learners/${amahle.learner_id}/pathway`).set(authHeader(otherAdmin))).status).toBe(404);

    await pool.query('UPDATE classes SET is_active = false WHERE class_id = $1', [klass.class_id]);
    expect((await getPathway(amahle)).body.data.plan).toBeNull();
    const step = pathway.steps[0];
    expect((await request(app).put(`/api/teacher/pathways/${pathway.pathway_id}/steps/${step.step_id}`).set(authHeader(teacher)).send({ status: 'done' })).status).toBe(400);
  });
});

describe('pathways for a class and its reading groups', () => {
  it('starts pathways for several learners, skipping those with one or with nothing to plan', async () => {
    await assess(amahle, 5);
    const cebo = await createLearner({ klass, first_name: 'Cebo' });
    await assess(cebo, 15); // needs support
    await start(amahle);

    const res = await request(app)
      .post(`/api/teacher/classes/${klass.class_id}/pathways`)
      .set(authHeader(teacher))
      .send({ learner_ids: [amahle.learner_id, bongani.learner_id, cebo.learner_id] });
    expect(res.body.data.started).toBe(1);
    expect(res.body.data.skipped).toEqual([
      { learner_id: amahle.learner_id, reason: 'has_pathway' },
      { learner_id: bongani.learner_id, reason: 'not_assessed' },
    ]);
    const cebosPathway = res.body.data.pathways.find((p) => p.learner_id === cebo.learner_id);
    expect(cebosPathway).toMatchObject({ total: 2, finished: 0, next: { title: 'Letter sound flash and swap' } });
  });

  it('marks an activity done for everyone in a reading group who has it to do', async () => {
    await assess(amahle, 5);
    await assess(bongani, 6);
    await start(amahle);
    await start(bongani);
    const group = (await request(app).post(`/api/teacher/classes/${klass.class_id}/reading-groups`).set(authHeader(teacher))
      .send({ name: 'Sunbirds', learner_ids: [amahle.learner_id, bongani.learner_id] })).body.data.group;

    const url = `/api/teacher/reading-groups/${group.group_id}/activities/${activityId('Sky writing with sounds')}/done`;
    const res = await request(app).post(url).set(authHeader(teacher));
    expect(res.body.data.updated).toBe(2);
    expect(res.body.data.pathways.every((p) => p.finished === 1 && p.next.title === 'Letter sound flash and swap')).toBe(true);
    expect((await request(app).post(url).set(authHeader(teacher))).body.data.updated).toBe(0);
  });
});

describe('pathways and the learner’s record', () => {
  it('parents get the home tips of the next activities, nothing else', async () => {
    await assess(amahle, 5);
    await start(amahle);
    const parent = await createUser({ role: 'parent', school_id: null });
    await linkGuardian(parent, amahle);
    const { reading } = (await request(app).get(`/api/parent/children/${amahle.learner_id}`).set(authHeader(parent))).body.data;
    expect(reading.at_home).toEqual([
      { skill: 'letter_sounds', tip: STARTER_ACTIVITIES.find((a) => a.title === 'Sky writing with sounds').home_tip },
      { skill: 'letter_sounds', tip: STARTER_ACTIVITIES.find((a) => a.title === 'Letter sound flash and swap').home_tip },
    ]);
    expect(JSON.stringify(reading.at_home)).not.toMatch(/urgent|reason|note/);
  });

  it('are in the data export, and lose their notes on anonymisation', async () => {
    await assess(amahle, 5);
    const { pathway } = (await start(amahle)).body.data;
    await request(app).put(`/api/teacher/pathways/${pathway.pathway_id}/steps/${pathway.steps[0].step_id}`).set(authHeader(teacher)).send({ status: 'done', note: 'Confident with s' });

    const exported = await request(app).get(`/api/school-admin/learners/${amahle.learner_id}/export`).set(authHeader(admin));
    const pathways = exported.body.learning_pathways ?? exported.body.data?.learning_pathways;
    expect(pathways[0].steps[0]).toMatchObject({ activity: 'Sky writing with sounds', status: 'done', note: 'Confident with s' });

    await pool.query("UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1", [amahle.learner_id]);
    await pool.query("UPDATE learners SET left_at = NOW() - INTERVAL '11 years' WHERE learner_id = $1", [amahle.learner_id]);
    expect(await anonymiseLearners([amahle.learner_id])).toBe(1);
    const { rows } = await pool.query('SELECT note FROM learning_pathway_steps WHERE pathway_id = $1 AND note IS NOT NULL', [pathway.pathway_id]);
    expect(rows).toEqual([]);
  });
});
