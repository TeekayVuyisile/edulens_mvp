import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import emailService from '../../src/services/emailService.js';
import { PRIVACY_NOTICE_VERSION } from '../../src/services/privacy.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

let admin;
let teacher;
let klass;
let amahle;
let mother;
let father;

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin' });
  await pool.query(
    `UPDATE schools SET school_name = 'Sunflower Primary', information_officer_name = 'Mr P Botha',
       information_officer_email = 'privacy@sunflower.example.com' WHERE school_id = $1`,
    [admin.school_id]
  );
  klass = await createClass({ school_id: admin.school_id, class_name: 'Grade 1A' });
  teacher = await createUser({ role: 'teacher', school_id: admin.school_id, first_name: 'Thandi', last_name: 'Nkosi' });
  await assignTeacher(teacher, klass);
  amahle = await createLearner({ klass, first_name: 'Amahle', last_name: 'Dlamini' });
  mother = await createUser({ role: 'parent', school_id: null, first_name: 'Zanele', last_name: 'Dlamini' });
  father = await createUser({ role: 'parent', school_id: null, first_name: 'Musa', last_name: 'Dlamini' });
  await linkGuardian(mother, amahle);
  await linkGuardian(father, amahle, 'Father');
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.SMTP_HOST;
});

const as = (user) => ({
  get: (path) => request(app).get(path).set(authHeader(user)),
  put: (path, body) => request(app).put(path).set(authHeader(user)).send(body),
  post: (path, body = {}) => request(app).post(path).set(authHeader(user)).send(body),
});

const ALL_YES = { data_processing: true, messaging: true, ai_materials: true };

describe('a parent’s choices', () => {
  it('asks for an answer per child, with the school’s Information Officer', async () => {
    const res = await as(mother).get('/api/parent/consents');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ notice_version: PRIVACY_NOTICE_VERSION, retention_years: 10 });
    expect(res.body.data.children).toEqual([
      expect.objectContaining({
        first_name: 'Amahle',
        information_officer_name: 'Mr P Botha',
        needs_answer: true,
        answers: { data_processing: null, messaging: null, ai_materials: null },
      }),
    ]);
  });

  it('saves answers, keeps the history, and only stores what changed', async () => {
    const first = await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES);
    expect(first.status).toBe(200);
    expect(first.body.data.child).toMatchObject({ needs_answer: false, answers: { messaging: { granted: true, method: 'parent_portal' } } });

    const same = await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES);
    expect(same.body.message).toMatch(/up to date/);

    await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, ai_materials: false });
    const { rows } = await pool.query('SELECT purpose, granted FROM consents ORDER BY created_at');
    expect(rows).toHaveLength(4);
    expect(rows.at(-1)).toEqual({ purpose: 'ai_materials', granted: false });
  });

  it('needs a yes or no for every purpose', async () => {
    const res = await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, { data_processing: true, messaging: 'maybe' });

    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.path).sort()).toEqual(['ai_materials', 'messaging']);
  });

  it('only for the parent’s own children, while they are at school', async () => {
    const other = await createUser({ role: 'parent', school_id: null });
    expect((await as(other).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES)).status).toBe(404);

    await pool.query("UPDATE learners SET academic_status = 'inactive' WHERE learner_id = $1", [amahle.learner_id]);
    expect((await as(mother).get('/api/parent/consents')).body.data.children).toEqual([]);
  });
});

describe('what staff see', () => {
  it('the learner record shows the answers that apply, messaging per parent', async () => {
    await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES);
    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, messaging: false, ai_materials: false });

    for (const [user, path] of [
      [admin, `/api/school-admin/learners/${amahle.learner_id}`],
      [teacher, `/api/teacher/learners/${amahle.learner_id}`],
    ]) {
      const { consents } = (await as(user).get(path)).body.data;
      expect(consents.data_processing).toMatchObject({ granted: true, guardian_first_name: 'Musa' });
      expect(consents.ai_materials).toMatchObject({ granted: false, guardian_first_name: 'Musa' });
      expect(consents.messaging.map((m) => [m.guardian_first_name, m.granted]).sort()).toEqual([
        ['Musa', false],
        ['Zanele', true],
      ]);
    }
  });

  it('a school admin records a signed paper form', async () => {
    const res = await as(admin).post(`/api/school-admin/learners/${amahle.learner_id}/consents`, {
      purpose: 'data_processing',
      granted: true,
      note: 'Admission form 2026',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.history[0]).toMatchObject({
      method: 'paper_form',
      note: 'Admission form 2026',
      guardian_id: null,
      recorded_by_first_name: admin.first_name,
    });
    expect(res.body.data.consents.data_processing.granted).toBe(true);
  });

  it('a paper form about messages names one of the learner’s parents', async () => {
    const stranger = await createUser({ role: 'parent', school_id: null });
    const url = `/api/school-admin/learners/${amahle.learner_id}/consents`;

    expect((await as(admin).post(url, { purpose: 'messaging', granted: false })).body.errors[0].path).toBe('guardian_id');
    expect((await as(admin).post(url, { purpose: 'messaging', granted: false, guardian_id: stranger.user_id })).status).toBe(400);
    expect((await as(admin).post(url, { purpose: 'messaging', granted: false, guardian_id: father.user_id })).status).toBe(200);
  });

  it('counts answers across the school', async () => {
    const lwazi = await createLearner({ klass });
    await as(mother).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES);
    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, messaging: false });

    const res = await as(admin).get('/api/school-admin/privacy');

    expect(res.body.data.consents).toEqual({
      data_processing: { given: 1, declined: 0, not_answered: 1 },
      messaging: { given: 0, declined: 1, not_answered: 1 },
      ai_materials: { given: 1, declined: 0, not_answered: 1 },
    });
    expect(lwazi).toBeTruthy();
  });

  it('a school admin names the Information Officer', async () => {
    const bad = await as(admin).put('/api/school-admin/privacy/information-officer', { name: '', email: 'nope' });
    expect(bad.status).toBe(400);

    const res = await as(admin).put('/api/school-admin/privacy/information-officer', {
      name: 'Ms L Mokoena',
      email: 'Privacy@School.co.za',
      phone: '011 555 0100',
    });
    expect(res.body.data.information_officer).toEqual({ name: 'Ms L Mokoena', email: 'privacy@school.co.za', phone: '011 555 0100' });
  });

  it('the privacy notice details are public', async () => {
    const res = await request(app).get('/api/privacy');
    expect(res.body.data).toEqual({ notice_version: PRIVACY_NOTICE_VERSION, retention_years: 10 });
  });
});

describe('turning messages off', () => {
  const start = (user, extra = {}) =>
    as(user).post('/api/messages/conversations', { learner_id: amahle.learner_id, body: 'Hello', ...extra });

  it('stops the school writing to that parent, but not to the other one', async () => {
    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, messaging: false });

    const toFather = await start(teacher, { guardian_id: father.user_id });
    expect(toFather.status).toBe(400);
    expect(toFather.body.message).toBe('Musa Dlamini has turned off messages about Amahle');
    expect((await start(teacher, { guardian_id: mother.user_id })).status).toBe(201);

    const guardians = (await as(teacher).get(`/api/messages/learners/${amahle.learner_id}/guardians`)).body.data.guardians;
    expect(guardians.find((g) => g.first_name === 'Musa').messaging_declined).toBe(true);
  });

  it('closes an existing conversation, for the parent too, until they turn messages back on', async () => {
    const { conversation } = (await start(father)).body.data;
    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, messaging: false });

    const view = await as(teacher).get(`/api/messages/conversations/${conversation.conversation_id}`);
    expect(view.body.data).toMatchObject({ can_reply: false, closed_reason: expect.stringMatching(/turned off messages/) });
    expect((await as(father).post(`/api/messages/conversations/${conversation.conversation_id}/messages`, { body: 'Hi' })).status).toBe(400);
    expect((await start(father)).body.message).toMatch(/You’ve turned off messages about Amahle/);

    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, ALL_YES);
    expect((await as(teacher).post(`/api/messages/conversations/${conversation.conversation_id}/messages`, { body: 'Hi' })).status).toBe(201);
  });

  it('announcements still show in the app, but are not emailed to that parent', async () => {
    process.env.SMTP_HOST = 'smtp.test';
    const send = vi.spyOn(emailService, 'send').mockResolvedValue({});
    await as(father).put(`/api/parent/consents/${amahle.learner_id}`, { ...ALL_YES, messaging: false });

    const res = await as(teacher).post('/api/messages/announcements', { class_id: klass.class_id, title: 'Outing', body: 'Zoo on Friday' });

    expect(res.body.message).toBe('Sent to 2 parents');
    expect(send.mock.calls.map(([mail]) => mail.to)).toEqual([mother.email]);
    const { rows } = await pool.query("SELECT user_id FROM notifications WHERE kind = 'announcement'");
    expect(rows).toHaveLength(2);
  });
});
