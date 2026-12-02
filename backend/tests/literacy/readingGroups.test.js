import { randomUUID } from 'node:crypto';
import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

const GRADE_1 = STARTER_FORMS[0].form_id;

let admin;
let school;
let teacher;
let klass;
let learners;

// Grade 1, term 2: letter sounds on track at 20 per minute, at risk below 10.
const letters = (correct) => ({ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: Array.from({ length: 40 - correct }, (_, i) => 39 - i) });
const assess = (learner, correct) =>
  request(app)
    .post('/api/teacher/literacy/assessments')
    .set(authHeader(teacher))
    .send({ learner_id: learner.learner_id, form_id: GRADE_1, recorded_at: '2026-05-12T09:30:00+02:00', results: [letters(correct)] });

const groupsUrl = () => `/api/teacher/classes/${klass.class_id}/reading-groups`;
const get = (user = teacher) => request(app).get(groupsUrl()).set(authHeader(user));
const post = (body, user = teacher) => request(app).post(groupsUrl()).set(authHeader(user)).send(body);

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterContent);
  admin = await createUser({ role: 'school_admin' });
  school = admin.school_id;
  teacher = await createUser({ role: 'teacher', school_id: school });
  klass = await createClass({ school_id: school, class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 });
  await assignTeacher(teacher, klass);
  learners = [];
  for (const name of ['Amahle', 'Bongani', 'Cebo', 'Dineo']) learners.push(await createLearner({ klass, first_name: name }));
});

describe('suggested reading groups', () => {
  it('are offered from the reading levels, and set up in one go', async () => {
    await assess(learners[0], 5); // needs urgent support
    await assess(learners[1], 8); // needs urgent support
    await assess(learners[2], 30); // on track
    // Dineo isn't assessed.

    const before = (await get()).body.data;
    expect(before.groups).toEqual([]);
    expect(before.ungrouped).toHaveLength(4);
    expect(before.suggestion.groups).toEqual([
      expect.objectContaining({ name: 'Sunbirds', level: 'urgent', focus_skill: 'letter_sounds', learner_ids: [learners[0].learner_id, learners[1].learner_id] }),
      expect.objectContaining({ name: 'Springboks', level: 'on_track', learner_ids: [learners[2].learner_id] }),
    ]);
    expect(before.suggestion.not_grouped).toEqual([learners[3].learner_id]);

    const res = await request(app).post(`${groupsUrl()}/suggested`).set(authHeader(teacher));
    expect(res.status).toBe(201);
    expect(res.body.data.groups.map((g) => [g.name, g.members.map((m) => [m.first_name, m.level])])).toEqual([
      ['Sunbirds', [['Amahle', 'urgent'], ['Bongani', 'urgent']]],
      ['Springboks', [['Cebo', 'on_track']]],
    ]);
    expect(res.body.data.ungrouped.map((l) => l.first_name)).toEqual(['Dineo']);

    // Sent again (or after groups were made), it changes nothing.
    const again = await request(app).post(`${groupsUrl()}/suggested`).set(authHeader(teacher));
    expect(again.status).toBe(200);
    expect(again.body.data.groups).toHaveLength(2);
  });

  it('need at least one assessed learner', async () => {
    const res = await request(app).post(`${groupsUrl()}/suggested`).set(authHeader(teacher));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Assess their reading first/);
  });
});

describe('managing reading groups', () => {
  it('a teacher adds a group with learners; a resend with the same id stores it once', async () => {
    const id = randomUUID();
    const body = { id, name: 'Proteas', focus_skill: 'oral_reading', notes: 'Read with a finger under the words', learner_ids: [learners[0].learner_id] };
    const res = await post(body);
    expect(res.status).toBe(201);
    expect(res.body.data.group).toMatchObject({ group_id: id, name: 'Proteas', focus_skill: 'oral_reading', members: [expect.objectContaining({ first_name: 'Amahle' })] });
    expect((await post(body)).status).toBe(200);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM reading_groups');
    expect(rows[0].n).toBe(1);
  });

  it('keeps a learner in one group per class: adding them elsewhere moves them', async () => {
    const a = (await post({ name: 'Proteas', learner_ids: [learners[0].learner_id, learners[1].learner_id] })).body.data.group;
    const b = (await post({ name: 'Meerkats', learner_ids: [learners[1].learner_id] })).body.data.group;
    expect(b.members.map((m) => m.first_name)).toEqual(['Bongani']);

    const view = (await get()).body.data;
    const byName = Object.fromEntries(view.groups.map((g) => [g.name, g.members.map((m) => m.first_name)]));
    expect(byName).toEqual({ Proteas: ['Amahle'], Meerkats: ['Bongani'] });

    const members = await request(app)
      .put(`/api/teacher/reading-groups/${a.group_id}/members`)
      .set(authHeader(teacher))
      .send({ learner_ids: [learners[2].learner_id, learners[3].learner_id] });
    expect(members.body.data.group.members.map((m) => m.first_name)).toEqual(['Cebo', 'Dineo']);
    expect((await get()).body.data.ungrouped.map((l) => l.first_name)).toEqual(['Amahle']);
  });

  it('renames with a check that nobody changed it meanwhile, refuses duplicate names, and deletes', async () => {
    const group = (await post({ name: 'Proteas' })).body.data.group;
    await post({ name: 'Meerkats' });
    const put = (body) => request(app).put(`/api/teacher/reading-groups/${group.group_id}`).set(authHeader(teacher)).send(body);

    expect((await put({ name: 'Meerkats' })).status).toBe(409);
    const saved = await put({ name: 'Baobabs', notes: '', updated_at: group.updated_at });
    expect(saved.status).toBe(200);
    expect(saved.body.data.group).toMatchObject({ name: 'Baobabs', notes: null });
    const stale = await put({ name: 'Zebras', updated_at: group.updated_at });
    expect(stale.status).toBe(409);
    expect(stale.body.group.name).toBe('Baobabs');

    expect((await request(app).delete(`/api/teacher/reading-groups/${group.group_id}`).set(authHeader(teacher))).status).toBe(200);
    expect((await get()).body.data.groups.map((g) => g.name)).toEqual(['Meerkats']);
  });

  it('only learners in the class, only the class’s teachers, and read-only once the class is inactive', async () => {
    const other = await createClass({ school_id: school, class_name: 'Grade 1B', grade_level: '1', academic_year: 2026 });
    const outsider = await createLearner({ klass: other });
    const bad = await post({ name: 'Proteas', learner_ids: [outsider.learner_id] });
    expect(bad.status).toBe(400);
    expect(bad.body.errors[0].path).toBe('learner_ids');

    const group = (await post({ name: 'Proteas' })).body.data.group;
    const stranger = await createUser({ role: 'teacher', school_id: school });
    expect((await get(stranger)).status).toBe(404);
    expect((await request(app).put(`/api/teacher/reading-groups/${group.group_id}`).set(authHeader(stranger)).send({ name: 'X' })).status).toBe(404);
    expect((await request(app).delete(`/api/teacher/reading-groups/${group.group_id}`).set(authHeader(stranger))).status).toBe(404);

    await pool.query('UPDATE classes SET is_active = false WHERE class_id = $1', [klass.class_id]);
    expect((await get()).status).toBe(200);
    expect((await get()).body.data.suggestion).toBeUndefined();
    expect((await post({ name: 'Meerkats' })).status).toBe(400);
    expect((await request(app).delete(`/api/teacher/reading-groups/${group.group_id}`).set(authHeader(teacher))).status).toBe(400);
  });

  it('a learner who leaves the class drops out of the group list', async () => {
    await post({ name: 'Proteas', learner_ids: [learners[0].learner_id, learners[1].learner_id] });
    await pool.query("UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1", [learners[0].learner_id]);
    expect((await get()).body.data.groups[0].members.map((m) => m.first_name)).toEqual(['Bongani']);
  });
});

describe('reading groups elsewhere', () => {
  it('school admins read them; other schools can’t', async () => {
    await post({ name: 'Proteas', learner_ids: [learners[0].learner_id] });
    const res = await request(app).get(`/api/school-admin/classes/${klass.class_id}/reading-groups`).set(authHeader(admin));
    expect(res.body.data.groups[0].name).toBe('Proteas');
    expect(res.body.data.suggestion).toBeUndefined();
    const otherAdmin = await createUser({ role: 'school_admin' });
    expect((await request(app).get(`/api/school-admin/classes/${klass.class_id}/reading-groups`).set(authHeader(otherAdmin))).status).toBe(404);
  });

  it('the learner’s profile names their group, and the data export lists it', async () => {
    await post({ name: 'Proteas', learner_ids: [learners[0].learner_id] });
    const profile = await request(app).get(`/api/teacher/literacy/learners/${learners[0].learner_id}/profile`).set(authHeader(teacher));
    expect(profile.body.data.group).toMatchObject({ name: 'Proteas' });
    const none = await request(app).get(`/api/teacher/literacy/learners/${learners[1].learner_id}/profile`).set(authHeader(teacher));
    expect(none.body.data.group).toBeNull();

    const exported = await request(app).get(`/api/school-admin/learners/${learners[0].learner_id}/export`).set(authHeader(admin));
    expect(exported.body.reading_groups ?? exported.body.data?.reading_groups).toEqual([
      expect.objectContaining({ group_name: 'Proteas', class_name: 'Grade 1A', academic_year: 2026 }),
    ]);
  });

  it('parents can’t reach them', async () => {
    const parent = await createUser({ role: 'parent', school_id: null });
    expect((await request(app).get(groupsUrl()).set(authHeader(parent))).status).toBe(403);
  });
});
