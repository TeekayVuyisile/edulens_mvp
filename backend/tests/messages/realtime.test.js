import { afterAll, afterEach, beforeAll, beforeEach, describe, it, expect } from 'vitest';
import { createServer } from 'node:http';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import app from '../../src/app.js';
import { attachRealtime, closeRealtime, SOCKET_PATH } from '../../src/services/realtime.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian, tokenFor } from '../helpers/factories.js';

// Live messaging (M2) against a real socket.io server: who receives what, and that
// receipts don't bounce back and forth between two open screens.
let server;
let url;
let admin;
let teacher;
let support;
let otherTeacher;
let mother;
let amahle;
let sockets = [];

beforeAll(async () => {
  server = createServer(app);
  attachRealtime(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await closeRealtime();
});

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin' });
  const grade1 = await createClass({ school_id: admin.school_id, class_name: 'Grade 1A' });
  const grade2 = await createClass({ school_id: admin.school_id, class_name: 'Grade 2A', grade_level: '2' });
  teacher = await createUser({ role: 'teacher', school_id: admin.school_id, first_name: 'Thandi', last_name: 'Nkosi' });
  support = await createUser({ role: 'teacher', school_id: admin.school_id });
  otherTeacher = await createUser({ role: 'teacher', school_id: admin.school_id });
  await assignTeacher(teacher, grade1);
  await assignTeacher(support, grade1, { is_primary: false });
  await assignTeacher(otherTeacher, grade2);
  amahle = await createLearner({ klass: grade1, first_name: 'Amahle' });
  mother = await createUser({ role: 'parent', school_id: null, first_name: 'Zanele', last_name: 'Dlamini' });
  await linkGuardian(mother, amahle);
});

afterEach(async () => {
  for (const socket of sockets) socket.disconnect();
  sockets = [];
  // Let any publishing still under way finish before the next test empties the database.
  await new Promise((resolve) => setTimeout(resolve, 150));
});

/** A connected socket for a user (or a raw token); rejects with the server's reason. */
const online = (userOrToken) =>
  new Promise((resolve, reject) => {
    const token = typeof userOrToken === 'string' ? userOrToken : tokenFor(userOrToken);
    const socket = connect(url, { path: SOCKET_PATH, auth: { token }, transports: ['websocket'], forceNew: true, reconnection: false });
    sockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (error) => reject(error));
  });

/** Collects every event of each name a socket receives. */
const recorder = (socket) => {
  const seen = {};
  socket.onAny((event, payload) => {
    (seen[event] ??= []).push(payload);
  });
  return seen;
};

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves with the next `event` (rejects after a while). */
const next = (socket, event, ms = 2000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event} within ${ms}ms`)), ms);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

const api = (user) => ({
  get: (path) => request(app).get(`/api/messages${path}`).set(authHeader(user)),
  post: (path, body = {}) => request(app).post(`/api/messages${path}`).set(authHeader(user)).send(body),
  patch: (path, body = {}) => request(app).patch(`/api/messages${path}`).set(authHeader(user)).send(body),
  delete: (path) => request(app).delete(`/api/messages${path}`).set(authHeader(user)),
});

const startConversation = async () => {
  const res = await api(mother).post('/conversations', { learner_id: amahle.learner_id, body: 'Hello from home' });
  return { conversationId: res.body.data.conversation.conversation_id, message: res.body.data.message };
};

describe('connecting', () => {
  it('needs a valid token from a parent, teacher or school admin', async () => {
    await expect(online('not-a-token')).rejects.toThrow('Invalid token');
    await expect(online(await createUser({ role: 'super_admin' }))).rejects.toThrow('Not authorized');
    await expect(online(await createUser({ role: 'teacher', is_active: false }))).rejects.toThrow('Account has been deactivated');
    expect((await online(mother)).connected).toBe(true);
  });
});

describe('messages arrive live', () => {
  it('a new message reaches everyone who can see the conversation (and the sender’s other devices), nobody else', async () => {
    const [t, s, a, o, m] = await Promise.all([online(teacher), online(support), online(admin), online(otherTeacher), online(mother)]);
    const outsider = recorder(o);
    const arrivals = [t, s, a, m].map((socket) => next(socket, 'message:new'));
    const { conversationId } = await startConversation();

    for (const payload of await Promise.all(arrivals)) {
      expect(payload).toMatchObject({ conversation_id: conversationId, message: { body: 'Hello from home', sender_first_name: 'Zanele' } });
    }
    await wait();
    expect(outsider['message:new']).toBeUndefined();
  });

  it('edits and deletions arrive as updates', async () => {
    const { conversationId, message } = await startConversation();
    const t = await online(teacher);
    const path = `/conversations/${conversationId}/messages/${message.message_id}`;

    const edited = next(t, 'message:updated');
    await api(mother).patch(path, { body: 'Hello again' });
    expect((await edited).message).toMatchObject({ body: 'Hello again', deleted: false });

    const removed = next(t, 'message:updated');
    await api(mother).delete(path);
    expect((await removed).message).toMatchObject({ body: null, deleted: true });
  });

  it('a new announcement reaches the class’s parents', async () => {
    const m = await online(mother);
    const arrived = next(m, 'announcement:new');
    const res = await request(app)
      .post('/api/messages/announcements')
      .set(authHeader(teacher))
      .send({ title: 'Sports day', body: 'Friday. Bring a hat.', class_id: amahle.current_class_id });
    expect(res.status).toBe(201);
    expect(await arrived).toEqual({ announcement_id: res.body.data.announcement.announcement_id });
  });
});

describe('ticks arrive live', () => {
  it('a teacher’s app receiving the message turns it “delivered” for the parent', async () => {
    const { conversationId, message } = await startConversation();
    const m = await online(mother);
    const receipt = next(m, 'receipts');
    const t = await online(teacher); // coming online receives what was waiting
    expect(await receipt).toEqual({ conversation_id: conversationId });
    const thread = (await api(mother).get(`/conversations/${conversationId}`)).body.data.messages;
    expect(thread.find((x) => x.message_id === message.message_id).status).toBe('delivered');

    // A later message is acknowledged over the socket as it arrives.
    const reply = (await api(mother).post(`/conversations/${conversationId}/messages`, { body: 'Are you there?' })).body.data.message;
    const second = next(m, 'receipts');
    t.emit('delivered', { conversation_id: conversationId });
    await second;
    const after = (await api(mother).get(`/conversations/${conversationId}`)).body.data.messages;
    expect(after.find((x) => x.message_id === reply.message_id).status).toBe('delivered');
  });

  it('opening the conversation turns it “seen” once; opening it again sends nothing (no ping-pong)', async () => {
    const { conversationId } = await startConversation();
    const m = await online(mother);
    const t = await online(teacher);
    await wait();
    const forMother = recorder(m);
    const forTeacher = recorder(t);

    await api(teacher).get(`/conversations/${conversationId}`);
    await wait();
    expect(forMother.receipts).toEqual([{ conversation_id: conversationId }]);
    expect(forTeacher.unread).toEqual([{}]); // the teacher's other devices update their badge

    await api(teacher).get(`/conversations/${conversationId}`);
    await api(mother).get(`/conversations/${conversationId}`); // nothing new for her to read
    await wait();
    expect(forMother.receipts).toHaveLength(1);
    expect(forTeacher.receipts).toHaveLength(1); // only the first one, which everyone gets
  });
});

describe('typing', () => {
  it('is shown to the others in the conversation, not to the typist or outsiders', async () => {
    const { conversationId } = await startConversation();
    const [t, m, o] = await Promise.all([online(teacher), online(mother), online(otherTeacher)]);
    await wait();
    const forMother = recorder(m);
    const forOutsider = recorder(o);

    const shown = next(t, 'typing');
    m.emit('typing', { conversation_id: conversationId });
    expect(await shown).toMatchObject({ conversation_id: conversationId, name: 'Zanele Dlamini', role: 'parent', typing: true });

    // An outsider can't type into (or learn about) a conversation they can't see.
    o.emit('typing', { conversation_id: conversationId });
    o.emit('typing', { conversation_id: 'not-a-uuid' });
    await wait();
    expect(forMother.typing).toBeUndefined();
    expect(forOutsider.typing).toBeUndefined();

    const stopped = next(t, 'typing');
    m.emit('typing', { conversation_id: conversationId, typing: false });
    expect((await stopped).typing).toBe(false);
  });
});
