import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, seedDemo } from '../../src/config/seedDemo.js';
import { resetDb } from '../helpers/db.js';
import { droppedLearners } from '../../src/services/teacherInsights.js';

describe('demo seed', () => {
  beforeEach(resetDb);

  it('creates a demo school whose accounts can all sign in, and is safe to run twice', async () => {
    const first = await seedDemo();
    const second = await seedDemo();

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    for (const account of DEMO_ACCOUNTS) {
      const res = await request(app).post('/api/auth/login').send({ email: account.email, password: DEMO_PASSWORD });
      expect(res.status, account.email).toBe(200);
    }
    const { rows: [counts] } = await pool.query(`
      SELECT (SELECT COUNT(*)::int FROM classes) AS classes,
             (SELECT COUNT(*)::int FROM learners) AS learners,
             (SELECT COUNT(*)::int FROM grades) AS marks,
             (SELECT COUNT(*)::int FROM guardian_links) AS links,
             (SELECT COUNT(*)::int FROM literacy_assessments) AS literacy,
             (SELECT COUNT(*)::int FROM literacy_forms WHERE status = 'published') AS forms`);
    expect(counts).toMatchObject({ classes: 4, learners: 26, links: 2 }); // 25 at school, 1 who left long ago
    expect(counts.marks).toBeGreaterThan(100);
    // Grades 1–3 (18 learners) each read in terms 1 and 3, using the starter forms.
    expect(counts).toMatchObject({ literacy: 36, forms: 3 });
    // Each of those classes has the suggested reading groups, with every assessed learner in one.
    const { rows: [groups] } = await pool.query(
      'SELECT COUNT(DISTINCT class_id)::int AS classes, COUNT(*)::int AS members FROM reading_group_members'
    );
    expect(groups).toEqual({ classes: 3, members: 18 });
    // And every one of them has a learning pathway, some with the first activity done.
    const { rows: [paths] } = await pool.query(
      "SELECT COUNT(DISTINCT p.pathway_id)::int AS pathways, COUNT(*) FILTER (WHERE s.status = 'done')::int AS done FROM learning_pathways p JOIN learning_pathway_steps s ON s.pathway_id = p.pathway_id"
    );
    expect(paths.pathways).toBe(18);
    expect(paths.done).toBeGreaterThan(0);
    // The demo teacher's dashboard has a learner worth a look (one learner per class slips in term 3).
    const { rows: [teacher] } = await pool.query("SELECT user_id FROM users WHERE email = 'demo.teacher@example.com'");
    expect((await droppedLearners(teacher.user_id)).length).toBeGreaterThan(0);
  });

  it('fills in genders that match names, home languages, and a conversation for the demo teacher and parent', async () => {
    await seedDemo();

    const { rows: learners } = await pool.query(
      "SELECT first_name, gender, home_language FROM learners WHERE first_name IN ('Amahle', 'Bongani', 'Lwazi')"
    );
    expect(Object.fromEntries(learners.map((l) => [l.first_name, l.gender]))).toEqual({
      Amahle: 'Female', Bongani: 'Male', Lwazi: 'Male',
    });
    expect(learners.every((l) => l.home_language)).toBe(true);

    const login = async (email) =>
      (await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD })).body.data.token;
    const teacher = await login('demo.teacher@example.com');
    const parent = await login('demo.parent@example.com');
    const unread = async (token) =>
      (await request(app).get('/api/messages/unread').set('Authorization', `Bearer ${token}`)).body.data;

    expect(await unread(teacher)).toEqual({ conversations: 1, announcements: 0, notifications: 1 });
    expect(await unread(parent)).toEqual({ conversations: 0, announcements: 1, notifications: 1 });
  });

  it('can start over with --reset, even after visitors made changes', async () => {
    await seedDemo();
    await pool.query(
      `INSERT INTO activity_logs (user_id, school_id, action_type)
       SELECT user_id, school_id, 'PUT /api/teacher/assessments/x/marks' FROM users WHERE email = 'demo.teacher@example.com'`
    );

    const again = await seedDemo({ reset: true });

    expect(again.created).toBe(true);
    const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE email LIKE 'demo.%'");
    expect(rows[0].n).toBe(DEMO_ACCOUNTS.length);
    // The old literacy results went with the old school; the forms (platform content) stayed.
    const { rows: [literacy] } = await pool.query(
      "SELECT (SELECT COUNT(*)::int FROM literacy_assessments) AS results, (SELECT COUNT(*)::int FROM literacy_forms) AS forms"
    );
    expect(literacy).toEqual({ results: 36, forms: 3 });
  });
});
