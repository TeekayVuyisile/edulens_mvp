import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import {
  anonymiseFormerParents,
  dueForAnonymisation,
  pruneActivityLogs,
  runRetention,
} from '../../src/services/retention.js';
import { resetDb } from '../helpers/db.js';
import {
  assignTeacher,
  authHeader,
  createAssessment,
  createClass,
  createGrade,
  createLearner,
  createUser,
  linkGuardian,
} from '../helpers/factories.js';

let admin;
let teacher;
let klass;
let parent;
let gone;
let recent;
let current;

/** Marks a learner as having left `years` ago. */
const leftYearsAgo = async (learner, years) => {
  await pool.query(
    `UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1;`,
    [learner.learner_id]
  );
  await pool.query(`UPDATE learners SET left_at = NOW() - ($2 || ' years')::interval WHERE learner_id = $1`, [
    learner.learner_id,
    String(years),
  ]);
};

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin' });
  klass = await createClass({ school_id: admin.school_id });
  teacher = await createUser({ role: 'teacher', school_id: admin.school_id });
  await assignTeacher(teacher, klass);
  parent = await createUser({ role: 'parent', school_id: null, first_name: 'Zanele' });

  gone = await createLearner({ klass, first_name: 'Amahle', last_name: 'Dlamini', admission_number: 'A-1' });
  recent = await createLearner({ klass, first_name: 'Lwazi' });
  current = await createLearner({ klass, first_name: 'Thabo' });
  await pool.query(
    `UPDATE learners SET guardian_name = 'Zanele Dlamini', guardian_phone = '082 555 1234',
       medical_notes = 'Asthma', special_needs_notes = 'Reading support', has_special_needs = true, home_language = 'isiZulu'
     WHERE learner_id = $1`,
    [gone.learner_id]
  );
  await linkGuardian(parent, gone);

  const assessment = await createAssessment({ teacher, klass });
  await createGrade({ assessment, learner: gone, teacher, percentage: 72 });
  await pool.query("UPDATE grades SET teacher_feedback = 'Amahle tries hard' WHERE learner_id = $1", [gone.learner_id]);
  const { rows: [conversation] } = await pool.query(
    `INSERT INTO conversations (school_id, learner_id, guardian_id) VALUES ($1, $2, $3) RETURNING conversation_id`,
    [admin.school_id, gone.learner_id, parent.user_id]
  );
  await pool.query("INSERT INTO messages (conversation_id, sender_id, body) VALUES ($1, $2, 'About Amahle')", [
    conversation.conversation_id,
    parent.user_id,
  ]);
  await pool.query(
    "INSERT INTO notifications (user_id, kind, title, source_id) VALUES ($1, 'message', 'Zanele sent a message about Amahle', $2)",
    [teacher.user_id, conversation.conversation_id]
  );
  await pool.query(
    `INSERT INTO consents (learner_id, purpose, granted, guardian_id, method, notice_version)
     VALUES ($1, 'messaging', true, $2, 'parent_portal', 'x')`,
    [gone.learner_id, parent.user_id]
  );

  await leftYearsAgo(gone, 11);
  await leftYearsAgo(recent, 3);
});

describe('when a learner left', () => {
  it('is recorded whenever their status changes, and cleared when they come back', async () => {
    await pool.query("UPDATE learners SET academic_status = 'graduated' WHERE learner_id = $1", [current.learner_id]);
    let { rows } = await pool.query('SELECT left_at FROM learners WHERE learner_id = $1', [current.learner_id]);
    expect(rows[0].left_at).not.toBeNull();

    // Moving between "left" statuses keeps the original date.
    const before = (await pool.query('SELECT left_at FROM learners WHERE learner_id = $1', [gone.learner_id])).rows[0].left_at;
    await pool.query("UPDATE learners SET academic_status = 'archived' WHERE learner_id = $1", [gone.learner_id]);
    ({ rows } = await pool.query('SELECT left_at FROM learners WHERE learner_id = $1', [gone.learner_id]));
    expect(rows[0].left_at).toEqual(before);

    await request(app)
      .patch(`/api/school-admin/learners/${recent.learner_id}/status`)
      .set(authHeader(admin))
      .send({ academic_status: 'active' });
    ({ rows } = await pool.query('SELECT left_at FROM learners WHERE learner_id = $1', [recent.learner_id]));
    expect(rows[0].left_at).toBeNull();
  });
});

describe('anonymising records', () => {
  it('lists only records gone for longer than the retention period', async () => {
    expect((await dueForAnonymisation()).map((l) => l.first_name)).toEqual(['Amahle']);
    expect(await dueForAnonymisation({ years: 2 })).toHaveLength(2);

    const res = await request(app).get('/api/school-admin/privacy').set(authHeader(admin));
    expect(res.body.data.due_for_anonymisation).toEqual([expect.objectContaining({ first_name: 'Amahle' })]);
  });

  it('removes everything that identifies the learner or family, and keeps marks for reports', async () => {
    const res = await request(app)
      .post('/api/school-admin/privacy/anonymise')
      .set(authHeader(admin))
      .send({ learner_ids: [gone.learner_id, recent.learner_id, current.learner_id] });

    expect(res.status).toBe(200);
    expect(res.body.data.anonymised).toBe(1);

    const { rows: [learner] } = await pool.query('SELECT * FROM learners WHERE learner_id = $1', [gone.learner_id]);
    expect(learner).toMatchObject({
      first_name: 'Former', last_name: 'learner', date_of_birth: null, gender: null, admission_number: null,
      home_language: null, guardian_name: null, guardian_phone: null, medical_notes: null,
      special_needs_notes: null, has_special_needs: false,
    });
    expect(learner.anonymised_at).not.toBeNull();

    const count = async (sql) => (await pool.query(sql, [gone.learner_id])).rows[0].n;
    expect(await count('SELECT COUNT(*)::int AS n FROM conversations WHERE learner_id = $1')).toBe(0);
    expect(await count('SELECT COUNT(*)::int AS n FROM guardian_links WHERE learner_id = $1')).toBe(0);
    expect(await count('SELECT COUNT(*)::int AS n FROM consents WHERE learner_id = $1')).toBe(0);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM notifications')).rows[0].n).toBe(0);
    const { rows: grades } = await pool.query('SELECT percentage, teacher_feedback FROM grades WHERE learner_id = $1', [gone.learner_id]);
    expect(grades).toEqual([{ percentage: '72.00', teacher_feedback: null }]);

    // The parent had no other children, so they can no longer sign in.
    expect((await pool.query('SELECT is_active FROM users WHERE user_id = $1', [parent.user_id])).rows[0].is_active).toBe(false);
    // The others are untouched.
    expect((await pool.query('SELECT first_name FROM learners WHERE learner_id = $1', [recent.learner_id])).rows[0].first_name).toBe('Lwazi');
  });

  it('anonymised records can no longer be changed', async () => {
    await runRetention({ apply: true });

    const edit = await request(app)
      .put(`/api/school-admin/learners/${gone.learner_id}`)
      .set(authHeader(admin))
      .send({ first_name: 'Amahle' });
    expect(edit.status).toBe(400);
    expect(edit.body.message).toMatch(/anonymised/);
  });

  it('only for the admin’s own school', async () => {
    const outsider = await createUser({ role: 'school_admin' });
    const res = await request(app)
      .post('/api/school-admin/privacy/anonymise')
      .set(authHeader(outsider))
      .send({ learner_ids: [gone.learner_id] });

    expect(res.status).toBe(400);
    expect((await pool.query('SELECT anonymised_at FROM learners WHERE learner_id = $1', [gone.learner_id])).rows[0].anonymised_at).toBeNull();
  });
});

describe('the retention job', () => {
  it('reports without changing anything unless asked to apply', async () => {
    expect(await runRetention()).toEqual({ learners: 1, applied: false });
    expect((await pool.query('SELECT anonymised_at FROM learners WHERE learner_id = $1', [gone.learner_id])).rows[0].anonymised_at).toBeNull();
  });

  it('anonymises long-gone parent accounts and old activity log entries', async () => {
    const former = await createUser({ role: 'parent', school_id: null, is_active: false, email: 'old@example.com' });
    await pool.query("UPDATE users SET deactivated_at = NOW() - INTERVAL '11 years' WHERE user_id = $1", [former.user_id]);
    await pool.query(
      `INSERT INTO activity_logs (user_id, action_type, created_at) VALUES
         ($1, 'POST /api/school-admin/learners', NOW() - INTERVAL '11 years'),
         ($1, 'POST /api/school-admin/learners', NOW())`,
      [admin.user_id]
    );

    expect(await anonymiseFormerParents()).toBe(1);
    expect(await anonymiseFormerParents()).toBe(0);
    const { rows: [user] } = await pool.query('SELECT email, first_name, phone FROM users WHERE user_id = $1', [former.user_id]);
    expect(user).toEqual({ email: `former-parent-${former.user_id}@anonymised.invalid`, first_name: 'Former', phone: null });

    expect(await pruneActivityLogs()).toBe(1);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM activity_logs')).rows[0].n).toBe(1);
  });
});

describe('exporting a learner’s data', () => {
  it('gives the school everything held about a learner, as a download', async () => {
    const res = await request(app).get(`/api/school-admin/learners/${gone.learner_id}/export`).set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="learner-data-amahle-dlamini.json"');
    const { data } = res.body;
    expect(data.learner).toMatchObject({ first_name: 'Amahle', medical_notes: 'Asthma' });
    expect(data.marks).toHaveLength(1);
    expect(data.parents).toEqual([expect.objectContaining({ first_name: 'Zanele', relationship: 'Mother' })]);
    expect(data.consents).toHaveLength(1);
    expect(data.conversations[0].messages).toEqual([expect.objectContaining({ message: 'About Amahle', role: 'parent' })]);

    const outsider = await createUser({ role: 'school_admin' });
    expect((await request(app).get(`/api/school-admin/learners/${gone.learner_id}/export`).set(authHeader(outsider))).status).toBe(404);
    expect((await request(app).get(`/api/school-admin/learners/${gone.learner_id}/export`).set(authHeader(teacher))).status).toBe(403);
  });
});
