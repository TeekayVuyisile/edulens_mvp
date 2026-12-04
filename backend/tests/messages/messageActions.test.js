import { beforeEach, describe, it, expect } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

// Messaging upgrade (M1): edit, delete while unseen, reply, and delivered/seen ticks.
// Grade 1A has a class teacher and a support teacher; Amahle's mother writes to the school.
let admin;
let teacher;
let support;
let mother;
let father;
let amahle;
let conversationId;
let first; // the mother's opening message

const as = (user) => ({
  get: (path) => request(app).get(`/api/messages${path}`).set(authHeader(user)),
  post: (path, body = {}) => request(app).post(`/api/messages${path}`).set(authHeader(user)).send(body),
  patch: (path, body = {}) => request(app).patch(`/api/messages${path}`).set(authHeader(user)).send(body),
  delete: (path) => request(app).delete(`/api/messages${path}`).set(authHeader(user)),
});

const messagesFor = async (user) => (await as(user).get(`/conversations/${conversationId}`)).body.data.messages;
const statusOf = async (user, messageId) => (await messagesFor(user)).find((m) => m.message_id === messageId).status;
const send = (user, body, extra = {}) => as(user).post(`/conversations/${conversationId}/messages`, { body, ...extra });
const messagePath = (messageId) => `/conversations/${conversationId}/messages/${messageId}`;

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin', first_name: 'Lindiwe' });
  const grade1 = await createClass({ school_id: admin.school_id, class_name: 'Grade 1A' });
  teacher = await createUser({ role: 'teacher', school_id: admin.school_id, first_name: 'Thandi', last_name: 'Nkosi' });
  support = await createUser({ role: 'teacher', school_id: admin.school_id, first_name: 'Sipho' });
  await assignTeacher(teacher, grade1);
  await assignTeacher(support, grade1, { is_primary: false });
  amahle = await createLearner({ klass: grade1, first_name: 'Amahle', last_name: 'Dlamini' });
  mother = await createUser({ role: 'parent', school_id: null, first_name: 'Zanele', last_name: 'Dlamini' });
  father = await createUser({ role: 'parent', school_id: null, first_name: 'Musa' });
  await linkGuardian(mother, amahle);
  await linkGuardian(father, amahle, 'Father');
  const started = await as(mother).post('/conversations', { learner_id: amahle.learner_id, body: 'Is the reading homework due Friday?' });
  conversationId = started.body.data.conversation.conversation_id;
  first = started.body.data.message;
});

describe('delivered and seen ticks', () => {
  it('a parent’s message is sent, then delivered when a teacher’s app fetches it, then seen when a teacher opens it', async () => {
    expect(first).toMatchObject({ status: 'sent', deleted: false, edited_at: null, reply_to: null });

    // The teacher's app checks for unread messages: delivered, not yet seen.
    await as(teacher).get('/unread');
    const forMother = await as(mother).get(`/conversations/${conversationId}`);
    expect(forMother.body.data.messages[0].status).toBe('delivered');

    // The father (the parent's side) opening it doesn't count; his own conversation is separate anyway.
    await as(teacher).get(`/conversations/${conversationId}`);
    expect(await statusOf(mother, first.message_id)).toBe('seen');
  });

  it('a staff message is seen only when the parent opens it, not when another teacher does', async () => {
    const reply = (await send(teacher, 'Yes, on Friday.')).body.data.message;
    expect(reply.status).toBe('sent');
    await as(support).get(`/conversations/${conversationId}`);
    await as(admin).get(`/conversations/${conversationId}`);
    expect(await statusOf(teacher, reply.message_id)).toBe('sent');

    await as(mother).get('/conversations');
    expect(await statusOf(teacher, reply.message_id)).toBe('delivered');
    await as(mother).get(`/conversations/${conversationId}`);
    expect(await statusOf(teacher, reply.message_id)).toBe('seen');
  });

  it('a school admin opening a parent’s message counts as seen', async () => {
    await as(admin).get(`/conversations/${conversationId}`);
    expect(await statusOf(mother, first.message_id)).toBe('seen');
  });
});

describe('editing', () => {
  it('the sender edits at any time; it shows as edited and the old wording is kept for school admins only', async () => {
    await as(teacher).get(`/conversations/${conversationId}`); // seen: editing is still allowed
    const edited = await as(mother).patch(messagePath(first.message_id), { body: 'Is the reading homework due on Thursday?' });
    expect(edited.status).toBe(200);
    expect(edited.body.message).toBe('Message edited');
    expect(edited.body.data.message).toMatchObject({ body: 'Is the reading homework due on Thursday?', status: 'seen' });
    expect(edited.body.data.message.edited_at).toBeTruthy();

    await as(mother).patch(messagePath(first.message_id), { body: 'Is it due on Thursday?' });
    const history = await as(admin).get(`${messagePath(first.message_id)}/history`);
    expect(history.status).toBe(200);
    expect(history.body.data.versions.map((v) => v.body)).toEqual([
      'Is the reading homework due Friday?',
      'Is the reading homework due on Thursday?',
    ]);
    expect(history.body.data.message.body).toBe('Is it due on Thursday?');

    // Nobody else can read earlier versions, and the conversation shows only the current text.
    for (const user of [mother, teacher]) expect((await as(user).get(`${messagePath(first.message_id)}/history`)).status).toBe(403);
    expect((await messagesFor(teacher))[0].body).toBe('Is it due on Thursday?');
  });

  it('the same text changes nothing', async () => {
    const res = await as(mother).patch(messagePath(first.message_id), { body: 'Is the reading homework due Friday?' });
    expect(res.body.message).toBe('No changes');
    expect(res.body.data.message.edited_at).toBeNull();
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM message_edits');
    expect(rows[0].n).toBe(0);
  });

  it('only your own messages, in an open conversation, with valid text', async () => {
    expect((await as(teacher).patch(messagePath(first.message_id), { body: 'Changed' })).status).toBe(403);
    expect((await as(mother).patch(messagePath(first.message_id), { body: '   ' })).status).toBe(400);
    expect((await as(father).patch(messagePath(first.message_id), { body: 'Changed' })).status).toBe(404);
    expect((await as(mother).patch(messagePath(crypto.randomUUID()), { body: 'Changed' })).status).toBe(404);

    await pool.query("UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1", [amahle.learner_id]);
    const closed = await as(mother).patch(messagePath(first.message_id), { body: 'Changed' });
    expect(closed.status).toBe(400);
    expect(closed.body.message).toMatch(/has left the school/);
  });
});

describe('deleting', () => {
  it('while unseen: the text is erased (with its history) and both sides see a placeholder', async () => {
    await as(mother).patch(messagePath(first.message_id), { body: 'Is it due on Thursday?' });
    await as(teacher).get('/unread'); // delivered is fine; only "seen" stops a delete

    const res = await as(mother).delete(messagePath(first.message_id));
    expect(res.status).toBe(200);
    expect(res.body.data.message).toMatchObject({ body: null, deleted: true });
    const { rows } = await pool.query('SELECT body, deleted_at FROM messages WHERE message_id = $1', [first.message_id]);
    expect(rows[0].body).toBeNull();
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM message_edits')).rows[0].n).toBe(0);

    const forTeacher = await as(teacher).get('/conversations');
    expect(forTeacher.body.data.conversations[0]).toMatchObject({ last_message: null, last_message_deleted: true, unread_count: 0 });
    expect((await messagesFor(teacher))[0]).toMatchObject({ body: null, deleted: true });
    // Deleting again is harmless; a deleted message can't be edited or replied to.
    expect((await as(mother).delete(messagePath(first.message_id))).body.message).toBe('Already deleted');
    expect((await as(mother).patch(messagePath(first.message_id), { body: 'Back' })).status).toBe(400);
    expect((await send(teacher, 'Which one?', { reply_to_id: first.message_id })).status).toBe(400);
  });

  it('not once the other side has seen it', async () => {
    await as(support).get(`/conversations/${conversationId}`);
    const res = await as(mother).delete(messagePath(first.message_id));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already seen this message/);
  });

  it('only your own', async () => {
    expect((await as(teacher).delete(messagePath(first.message_id))).status).toBe(403);
    expect((await as(admin).delete(messagePath(first.message_id))).status).toBe(403);
  });
});

describe('replying to a message', () => {
  it('quotes the message it answers', async () => {
    const res = await send(teacher, 'Yes, on Friday.', { reply_to_id: first.message_id });
    expect(res.status).toBe(201);
    expect(res.body.data.message.reply_to).toMatchObject({
      message_id: first.message_id,
      body: 'Is the reading homework due Friday?',
      deleted: false,
      sender_first_name: 'Zanele',
    });
    // If the original is later edited, the quote follows it.
    await as(mother).patch(messagePath(first.message_id), { body: 'Is the homework due Friday?' });
    expect((await messagesFor(mother))[1].reply_to.body).toBe('Is the homework due Friday?');
  });

  it('only to a message in the same conversation', async () => {
    const other = await as(father).post('/conversations', { learner_id: amahle.learner_id, body: 'Hello from Musa' });
    const res = await send(teacher, 'Reply', { reply_to_id: other.body.data.message.message_id });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].path).toBe('reply_to_id');
    expect((await send(teacher, 'Reply', { reply_to_id: 'not-a-uuid' })).status).toBe(400);
  });
});

describe('the data export', () => {
  it('shows deleted messages as deleted and marks edits', async () => {
    const second = (await send(mother, 'Thank you')).body.data.message;
    await as(mother).delete(messagePath(second.message_id));
    await as(mother).patch(messagePath(first.message_id), { body: 'Is it due Thursday?' });
    const res = await request(app).get(`/api/school-admin/learners/${amahle.learner_id}/export`).set(authHeader(admin));
    const exported = res.body.conversations ?? res.body.data?.conversations;
    const messages = exported.find((c) => c.conversation_id === conversationId).messages;
    expect(messages.map((m) => m.message)).toEqual(['Is it due Thursday?', '(deleted)']);
    expect(messages[0].edited_at).toBeTruthy();
  });
});
