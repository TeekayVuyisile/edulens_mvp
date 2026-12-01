import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import emailService from '../../src/services/emailService.js';
import { MESSAGES_PER_HOUR } from '../../src/controllers/messages/conversationsController.js';
import { resetDb } from '../helpers/db.js';
import {
  assignTeacher,
  authHeader,
  createClass,
  createLearner,
  createUser,
  linkGuardian,
} from '../helpers/factories.js';

// A school with Grade 1A (class teacher + support teacher), Amahle in it with
// two parents on separate accounts, Grade 2A with its own teacher, and
// another school's admin.
let school;
let admin;
let teacher;
let support;
let otherTeacher;
let mother;
let father;
let stranger;
let amahle;

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin', first_name: 'Lindiwe' });
  school = admin.school_id;
  const grade1 = await createClass({ school_id: school, class_name: 'Grade 1A' });
  const grade2 = await createClass({ school_id: school, class_name: 'Grade 2A', grade_level: '2' });
  teacher = await createUser({ role: 'teacher', school_id: school, first_name: 'Thandi', last_name: 'Nkosi' });
  support = await createUser({ role: 'teacher', school_id: school, first_name: 'Sipho', last_name: 'Ndlovu' });
  otherTeacher = await createUser({ role: 'teacher', school_id: school });
  await assignTeacher(teacher, grade1);
  await assignTeacher(support, grade1, { is_primary: false });
  await assignTeacher(otherTeacher, grade2);
  amahle = await createLearner({ klass: grade1, first_name: 'Amahle', last_name: 'Dlamini' });
  mother = await createUser({ role: 'parent', school_id: null, first_name: 'Zanele', last_name: 'Dlamini' });
  father = await createUser({ role: 'parent', school_id: null, first_name: 'Musa', last_name: 'Dlamini' });
  stranger = await createUser({ role: 'parent', school_id: null });
  await linkGuardian(mother, amahle);
  await linkGuardian(father, amahle, 'Father');
});

afterEach(() => {
  vi.restoreAllMocks();
});

const as = (user) => ({
  get: (path) => request(app).get(`/api/messages${path}`).set(authHeader(user)),
  post: (path, body = {}) => request(app).post(`/api/messages${path}`).set(authHeader(user)).send(body),
});

const notificationsOf = async (user) =>
  (await pool.query('SELECT kind, title, link, read_at FROM notifications WHERE user_id = $1 ORDER BY created_at', [user.user_id]))
    .rows;

const start = (user, body = 'Good morning. How is Amahle settling in?', extra = {}) =>
  as(user).post('/conversations', { learner_id: amahle.learner_id, body, ...extra });

describe('starting a conversation', () => {
  it('a parent writes to the school; the class and support teachers are told, admins are not', async () => {
    const res = await start(mother);

    expect(res.status).toBe(201);
    expect(res.body.data.conversation).toMatchObject({
      learner_first_name: 'Amahle',
      guardian_first_name: 'Zanele',
      class_name: 'Grade 1A',
      last_message: 'Good morning. How is Amahle settling in?',
      last_message_mine: true,
      unread_count: 0,
    });
    expect(res.body.data.message).toMatchObject({ sender_first_name: 'Zanele', sender_role: 'parent' });

    const id = res.body.data.conversation.conversation_id;
    for (const staff of [teacher, support]) {
      expect(await notificationsOf(staff)).toEqual([
        { kind: 'message', title: 'Zanele Dlamini sent a message about Amahle Dlamini', link: `/teacher/messages/${id}`, read_at: null },
      ]);
    }
    expect(await notificationsOf(admin)).toEqual([]);
    expect(await notificationsOf(otherTeacher)).toEqual([]);
    expect(await notificationsOf(mother)).toEqual([]);
  });

  it('a teacher writes to a chosen parent, who is told by name of the child only', async () => {
    const res = await start(teacher, 'Amahle read beautifully today!', { guardian_id: mother.user_id });

    expect(res.status).toBe(201);
    const id = res.body.data.conversation.conversation_id;
    expect(await notificationsOf(mother)).toEqual([
      { kind: 'message', title: 'Thandi Nkosi sent you a message about Amahle', link: `/parent/messages/${id}`, read_at: null },
    ]);
    expect(await notificationsOf(father)).toEqual([]);
    expect(await notificationsOf(support)).toHaveLength(1);
  });

  it('reuses the conversation between the same parent and learner', async () => {
    const first = await start(mother);
    const second = await start(teacher, 'Hello again', { guardian_id: mother.user_id });

    expect(second.body.data.conversation.conversation_id).toBe(first.body.data.conversation.conversation_id);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM conversations')).rows[0].n).toBe(1);
  });

  it('staff must choose one of the learner’s active parents', async () => {
    const none = await start(teacher, 'Hi');
    expect(none.status).toBe(400);
    expect(none.body.errors).toEqual([{ path: 'guardian_id', msg: 'Choose a parent' }]);

    const notLinked = await start(teacher, 'Hi', { guardian_id: stranger.user_id });
    expect(notLinked.status).toBe(400);

    await pool.query('UPDATE users SET is_active = false WHERE user_id = $1', [father.user_id]);
    const inactive = await start(teacher, 'Hi', { guardian_id: father.user_id });
    expect(inactive.status).toBe(400);
  });

  it('only about learners the caller can reach', async () => {
    const outsiderAdmin = await createUser({ role: 'school_admin' });

    for (const [user, extra] of [
      [stranger, {}],
      [otherTeacher, { guardian_id: mother.user_id }],
      [outsiderAdmin, { guardian_id: mother.user_id }],
    ]) {
      const res = await start(user, 'Hi', extra);
      expect(res.status).toBe(404);
    }
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM messages')).rows[0].n).toBe(0);
  });

  it('not about a learner who has left', async () => {
    await pool.query("UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1", [
      amahle.learner_id,
    ]);

    const res = await start(mother);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/has left the school/);
  });

  it('validates the message', async () => {
    const empty = await start(mother, '   ');
    expect(empty.status).toBe(400);
    expect(empty.body.errors[0]).toMatchObject({ path: 'body', msg: 'Write a message' });

    const long = await start(mother, 'x'.repeat(2001));
    expect(long.status).toBe(400);
  });
});

describe('reading and replying', () => {
  let conversationId;

  beforeEach(async () => {
    conversationId = (await start(mother)).body.data.conversation.conversation_id;
  });

  it('counts unread messages per person and clears them (and the notification) when opened', async () => {
    const before = await as(teacher).get('/conversations');
    expect(before.body.data.conversations).toMatchObject([{ conversation_id: conversationId, unread_count: 1 }]);
    expect((await as(teacher).get('/unread')).body.data).toEqual({ conversations: 1, announcements: 0, notifications: 1 });

    const opened = await as(teacher).get(`/conversations/${conversationId}`);
    expect(opened.status).toBe(200);
    expect(opened.body.data).toMatchObject({ can_reply: true, closed_reason: null, has_more: false });
    expect(opened.body.data.messages.map((m) => m.body)).toEqual(['Good morning. How is Amahle settling in?']);

    expect((await as(teacher).get('/unread')).body.data).toEqual({ conversations: 0, announcements: 0, notifications: 0 });
    // The support teacher has their own unread state.
    expect((await as(support).get('/unread')).body.data.conversations).toBe(1);
  });

  it('a reply goes back to the parent; the other teachers see it too', async () => {
    const reply = await as(teacher).post(`/conversations/${conversationId}/messages`, { body: 'She is doing well!' });

    expect(reply.status).toBe(201);
    expect(await notificationsOf(mother)).toEqual([
      expect.objectContaining({ title: 'Thandi Nkosi sent you a message about Amahle' }),
    ]);
    const forSupport = await as(support).get(`/conversations/${conversationId}`);
    expect(forSupport.body.data.messages.map((m) => m.sender_first_name)).toEqual(['Zanele', 'Thandi']);
  });

  it('school admins read every conversation and may reply; the other parent and other staff cannot see it', async () => {
    const list = await as(admin).get('/conversations');
    expect(list.body.data.conversations).toHaveLength(1);
    expect((await as(admin).post(`/conversations/${conversationId}/messages`, { body: 'From the office' })).status).toBe(201);

    const outsiderAdmin = await createUser({ role: 'school_admin' });
    for (const user of [father, stranger, otherTeacher, outsiderAdmin]) {
      expect((await as(user).get(`/conversations/${conversationId}`)).status).toBe(404);
      expect((await as(user).post(`/conversations/${conversationId}/messages`, { body: 'Hi' })).status).toBe(404);
      expect((await as(user).get('/conversations')).body.data.conversations).toEqual([]);
    }
  });

  it('a teacher loses access when the learner leaves their class; a parent when unlinked', async () => {
    await pool.query('UPDATE learners SET current_class_id = NULL WHERE learner_id = $1', [amahle.learner_id]);
    expect((await as(teacher).get(`/conversations/${conversationId}`)).status).toBe(404);

    await pool.query('DELETE FROM guardian_links WHERE guardian_id = $1', [mother.user_id]);
    expect((await as(mother).get(`/conversations/${conversationId}`)).status).toBe(404);
  });

  it('closes when the learner leaves the school or the parent can no longer sign in', async () => {
    await pool.query('UPDATE users SET is_active = false WHERE user_id = $1', [mother.user_id]);

    const view = await as(admin).get(`/conversations/${conversationId}`);
    expect(view.body.data).toMatchObject({ can_reply: false, closed_reason: expect.stringMatching(/can no longer sign in/) });
    const send = await as(admin).post(`/conversations/${conversationId}/messages`, { body: 'Hello?' });
    expect(send.status).toBe(400);
  });

  it('pages back through older messages', async () => {
    await pool.query(
      `INSERT INTO messages (conversation_id, sender_id, body, created_at)
       SELECT $1, $2, 'Message ' || n, NOW() - (n || ' minutes')::interval FROM generate_series(1, 60) n`,
      [conversationId, teacher.user_id]
    );

    const latest = await as(mother).get(`/conversations/${conversationId}`);
    expect(latest.body.data.messages).toHaveLength(50);
    expect(latest.body.data.has_more).toBe(true);
    expect(latest.body.data.messages.at(-1).body).toBe('Good morning. How is Amahle settling in?');

    const older = await as(mother).get(`/conversations/${conversationId}?before=${encodeURIComponent(latest.body.data.messages[0].created_at)}`);
    expect(older.body.data.messages).toHaveLength(11);
    expect(older.body.data.has_more).toBe(false);
    expect(older.body.data.messages[0].body).toBe('Message 60');
  });

  it('a resent message (same device id) is stored and announced once', async () => {
    const id = crypto.randomUUID();
    const first = await as(mother).post(`/conversations/${conversationId}/messages`, { id, body: 'Sent from the taxi' });
    const again = await as(mother).post(`/conversations/${conversationId}/messages`, { id, body: 'Sent from the taxi' });

    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body.data.message.message_id).toBe(id);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM messages WHERE message_id = $1', [id]);
    expect(rows[0].n).toBe(1);
    expect(await notificationsOf(teacher)).toHaveLength(2); // the first message and this one, not three

    // Someone else's id can't be used to read their message.
    const stolen = await as(teacher).post(`/conversations/${conversationId}/messages`, { id, body: 'x' });
    expect(stolen.status).toBe(404);
  });

  it('limits how many messages one person sends in an hour', async () => {
    await pool.query(
      `INSERT INTO messages (conversation_id, sender_id, body)
       SELECT $1, $2, 'Hi' FROM generate_series(1, $3::int)`,
      [conversationId, mother.user_id, MESSAGES_PER_HOUR - 1]
    );

    const res = await as(mother).post(`/conversations/${conversationId}/messages`, { body: 'One more' });

    expect(res.status).toBe(429);
  });
});

describe('email', () => {
  afterEach(() => {
    delete process.env.SMTP_HOST;
  });

  it('emails a title and link (never the message) once per conversation until it has been read', async () => {
    process.env.SMTP_HOST = 'smtp.test';
    const send = vi.spyOn(emailService, 'send').mockResolvedValue({});

    const { conversation } = (await start(mother, 'Private family news')).body.data;
    await as(mother).post(`/conversations/${conversation.conversation_id}/messages`, { body: 'And one more thing' });
    expect(send).toHaveBeenCalledTimes(2); // class teacher and support teacher, first message only
    expect(send.mock.calls.map(([mail]) => mail.to).sort()).toEqual([support.email, teacher.email].sort());
    const [mail] = send.mock.calls[0];
    expect(mail.subject).toBe('Zanele Dlamini sent a message about Amahle Dlamini');
    expect(mail.html).toContain(`/teacher/messages/${conversation.conversation_id}`);
    expect(mail.html).not.toContain('Private family news');

    await as(teacher).get(`/conversations/${conversation.conversation_id}`);
    send.mockClear();
    await as(mother).post(`/conversations/${conversation.conversation_id}/messages`, { body: 'Thanks' });
    expect(send.mock.calls.map(([m]) => m.to)).toEqual([teacher.email]);
  });
});

describe('choosing who to write to', () => {
  it('lists a learner’s active parents for staff, with any open conversation', async () => {
    const { conversation } = (await start(mother)).body.data;
    await pool.query('UPDATE users SET is_active = false WHERE user_id = $1', [stranger.user_id]);

    const res = await as(teacher).get(`/learners/${amahle.learner_id}/guardians`);

    expect(res.status).toBe(200);
    expect(res.body.data.guardians).toEqual([
      expect.objectContaining({ first_name: 'Zanele', relationship: 'Mother', conversation_id: conversation.conversation_id }),
      expect.objectContaining({ first_name: 'Musa', relationship: 'Father', conversation_id: null }),
    ]);
    expect((await as(otherTeacher).get(`/learners/${amahle.learner_id}/guardians`)).status).toBe(404);
    expect((await as(mother).get(`/learners/${amahle.learner_id}/guardians`)).status).toBe(403);
  });

  it('finds learners staff can write about: a teacher’s classes, or the whole school for admins', async () => {
    const grade2 = (await pool.query("SELECT * FROM classes WHERE class_name = 'Grade 2A'")).rows[0];
    await createLearner({ klass: grade2, first_name: 'Thabo' });
    await createLearner({ school_id: school, first_name: 'Amahlephi', academic_status: 'inactive' });

    const forTeacher = await as(teacher).get('/learners');
    expect(forTeacher.body.data.learners).toEqual([
      { learner_id: amahle.learner_id, first_name: 'Amahle', last_name: 'Dlamini', class_name: 'Grade 1A', guardian_count: 2 },
    ]);

    const forAdmin = await as(admin).get('/learners?search=th');
    expect(forAdmin.body.data.learners.map((l) => l.first_name)).toEqual(['Thabo']);
    expect((await as(admin).get('/learners?search=amahle')).body.data.learners).toHaveLength(1); // not the one who left
    expect((await as(mother).get('/learners')).status).toBe(403);
  });

  it('is closed to the super admin', async () => {
    const superAdmin = await createUser({ role: 'super_admin' });
    expect((await as(superAdmin).get('/conversations')).status).toBe(403);
  });
});
