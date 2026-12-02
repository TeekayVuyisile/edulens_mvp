import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterActivities, STARTER_ACTIVITIES } from '../../src/services/literacy/starterActivities.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

let superAdmin;
let teacher;

const ACTIVITY = {
  language: 'isiZulu',
  skill: 'letter_sounds',
  stage: 1,
  grades: ['R', '1', '1'],
  title: 'Imisindo yezinhlamvu',
  summary: 'Learners say the sounds of letters while tracing them.',
  minutes: 10,
  grouping: 'group',
  steps: ['  Show a letter and say its sound.  ', 'Learners trace it and say the sound.'],
  materials: '',
  home_tip: 'Bhala uhlamvu esihlabathini.',
};

const url = '/api/super-admin/literacy/activities';

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterActivities);
  superAdmin = await createUser({ role: 'super_admin' });
  teacher = await createUser({ role: 'teacher' });
});

describe('the activity library (super admin)', () => {
  it('starts with the English starter activities, loaded once', async () => {
    const res = await request(app).get(url).set(authHeader(superAdmin));
    expect(res.body.data.activities).toHaveLength(STARTER_ACTIVITIES.length);
    expect(res.body.data.activities[0]).toMatchObject({ skill: 'initial_sound', stage: 1, licence: 'CC BY 4.0', use_count: 0 });
    expect(await withTransaction(ensureStarterActivities)).toBe(false);
  });

  it('adds an activity in another language, tidying grades, steps and empty text', async () => {
    const res = await request(app).post(url).set(authHeader(superAdmin)).send(ACTIVITY);
    expect(res.status).toBe(201);
    expect(res.body.data.activity).toMatchObject({
      language: 'isiZulu',
      grades: ['R', '1'],
      steps: ['Show a letter and say its sound.', 'Learners trace it and say the sound.'],
      materials: null,
      status: 'active',
    });
    expect((await request(app).post(url).set(authHeader(superAdmin)).send(ACTIVITY)).status).toBe(409);
  });

  it('explains what is missing', async () => {
    const res = await request(app).post(url).set(authHeader(superAdmin)).send({ ...ACTIVITY, stage: 4, grades: ['5'], steps: [], title: '' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.path).sort()).toEqual(['grades[0]', 'stage', 'steps', 'title']);
  });

  it('edits, archives and restores; an activity in use can’t be deleted', async () => {
    const id = STARTER_ACTIVITIES[0].activity_id;
    const saved = await request(app).put(`${url}/${id}`).set(authHeader(superAdmin)).send({ minutes: 12, home_tip: '' });
    expect(saved.body.data.activity).toMatchObject({ minutes: 12, home_tip: null, title: STARTER_ACTIVITIES[0].title });

    const archived = await request(app).patch(`${url}/${id}/status`).set(authHeader(superAdmin)).send({ status: 'archived' });
    expect(archived.body.data.activity.status).toBe('archived');
    const forTeachers = await request(app).get('/api/teacher/activities').set(authHeader(teacher));
    expect(forTeachers.body.data.activities.map((a) => a.activity_id)).not.toContain(id);

    // A pathway step uses it.
    const school = teacher.school_id;
    const klass = await createClass({ school_id: school, grade_level: '1' });
    const learner = await createLearner({ klass });
    const { rows: [pathway] } = await pool.query(
      'INSERT INTO learning_pathways (school_id, learner_id, class_id) VALUES ($1, $2, $3) RETURNING pathway_id',
      [school, learner.learner_id, klass.class_id]
    );
    await pool.query(
      "INSERT INTO learning_pathway_steps (pathway_id, position, activity_id, skill, reason) VALUES ($1, 1, $2, 'initial_sound', 'teacher')",
      [pathway.pathway_id, id]
    );
    const del = await request(app).delete(`${url}/${id}`).set(authHeader(superAdmin));
    expect(del.status).toBe(409);
    expect(del.body.message).toMatch(/Archive it instead/);

    const unused = STARTER_ACTIVITIES[1].activity_id;
    expect((await request(app).delete(`${url}/${unused}`).set(authHeader(superAdmin))).status).toBe(200);
  });

  it('teachers read active activities and filter them; they can’t change them', async () => {
    const res = await request(app).get('/api/teacher/activities?skill=oral_reading&grade=1').set(authHeader(teacher));
    expect(res.body.data.activities.map((a) => a.title)).toEqual(['Echo reading', 'Repeated paired reading']);
    const one = await request(app).get(`/api/teacher/activities/${STARTER_ACTIVITIES[12].activity_id}`).set(authHeader(teacher));
    expect(one.body.data.activity.steps.length).toBeGreaterThan(1);
    expect((await request(app).post(url).set(authHeader(teacher)).send(ACTIVITY)).status).toBe(403);
  });
});
