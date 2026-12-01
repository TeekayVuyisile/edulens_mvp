import { beforeEach, describe, it, expect } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { ANNOUNCEMENTS_PER_DAY } from '../../src/controllers/messages/announcementsController.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

let admin;
let teacher;
let grade1;
let grade2;
let parent1;
let parent2;
let parentGrade2;
let parentLeft;

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin' });
  await pool.query("UPDATE schools SET school_name = 'Sunflower Primary' WHERE school_id = $1", [admin.school_id]);
  grade1 = await createClass({ school_id: admin.school_id, class_name: 'Grade 1A' });
  grade2 = await createClass({ school_id: admin.school_id, class_name: 'Grade 2A', grade_level: '2' });
  teacher = await createUser({ role: 'teacher', school_id: admin.school_id });
  await assignTeacher(teacher, grade1);

  const amahle = await createLearner({ klass: grade1 });
  const lwazi = await createLearner({ klass: grade1 });
  const thabo = await createLearner({ klass: grade2 });
  const left = await createLearner({ klass: grade1, academic_status: 'inactive' });
  parent1 = await createUser({ role: 'parent', school_id: null });
  parent2 = await createUser({ role: 'parent', school_id: null });
  parentGrade2 = await createUser({ role: 'parent', school_id: null });
  parentLeft = await createUser({ role: 'parent', school_id: null });
  await linkGuardian(parent1, amahle);
  await linkGuardian(parent1, lwazi); // two children in the class: told once
  await linkGuardian(parent2, lwazi);
  await linkGuardian(parentGrade2, thabo);
  await linkGuardian(parentLeft, left);
});

const as = (user) => ({
  get: (path) => request(app).get(`/api/messages${path}`).set(authHeader(user)),
  post: (path, body = {}) => request(app).post(`/api/messages${path}`).set(authHeader(user)).send(body),
});

const announce = (user, extra = {}) =>
  as(user).post('/announcements', { title: 'Sports day', body: 'Sports day is on Friday. Bring a hat.', ...extra });

const notified = async () =>
  (await pool.query("SELECT user_id, title, link FROM notifications WHERE kind = 'announcement'")).rows;

describe('class announcements', () => {
  it('a teacher writes to the parents of their class, each told once', async () => {
    const res = await announce(teacher, { class_id: grade1.class_id });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Sent to 2 parents');
    const id = res.body.data.announcement.announcement_id;
    expect(res.body.data.announcement).toMatchObject({ class_name: 'Grade 1A', recipient_count: 2, is_read: true });
    const rows = await notified();
    expect(rows.map((r) => r.user_id).sort()).toEqual([parent1.user_id, parent2.user_id].sort());
    expect(rows[0]).toMatchObject({ title: 'Grade 1A: Sports day', link: `/parent/announcements/${id}` });
  });

  it('parents of the class see it unread until they open it; other parents never see it', async () => {
    const id = (await announce(teacher, { class_id: grade1.class_id })).body.data.announcement.announcement_id;

    const list = await as(parent1).get('/announcements');
    expect(list.body.data.announcements).toMatchObject([{ announcement_id: id, is_read: false, title: 'Sports day' }]);
    expect((await as(parent1).get('/unread')).body.data).toMatchObject({ announcements: 1, notifications: 1 });

    const opened = await as(parent1).get(`/announcements/${id}`);
    expect(opened.body.data.announcement.is_read).toBe(true);
    expect((await as(parent1).get('/unread')).body.data).toMatchObject({ announcements: 0, notifications: 0 });

    for (const other of [parentGrade2, parentLeft]) {
      expect((await as(other).get('/announcements')).body.data.announcements).toEqual([]);
      expect((await as(other).get(`/announcements/${id}`)).status).toBe(404);
    }
  });

  it('teachers write only to their own active classes', async () => {
    const noClass = await announce(teacher);
    expect(noClass.status).toBe(400);
    expect(noClass.body.errors).toEqual([{ path: 'class_id', msg: 'Choose the class to write to' }]);

    expect((await announce(teacher, { class_id: grade2.class_id })).status).toBe(404);

    await pool.query('UPDATE classes SET is_active = false WHERE class_id = $1', [grade1.class_id]);
    expect((await announce(teacher, { class_id: grade1.class_id })).status).toBe(400);
  });

  it('parents cannot post', async () => {
    expect((await announce(parent1, { class_id: grade1.class_id })).status).toBe(403);
  });
});

describe('school-wide announcements', () => {
  it('a school admin writes to every current parent at the school; teachers see it too', async () => {
    const res = await announce(admin);

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Sent to 3 parents');
    expect((await notified())[0].title).toBe('Sunflower Primary: Sports day');
    expect((await as(teacher).get('/announcements')).body.data.announcements).toHaveLength(1);
    expect((await as(parentGrade2).get('/announcements')).body.data.announcements).toHaveLength(1);
    expect((await as(parentLeft).get('/announcements')).body.data.announcements).toEqual([]);
  });

  it('a teacher does not see announcements for classes they don’t teach', async () => {
    await announce(admin, { class_id: grade2.class_id });

    expect((await as(teacher).get('/announcements')).body.data.announcements).toEqual([]);
    expect((await as(admin).get('/announcements')).body.data.announcements).toHaveLength(1);
  });

  it('stays inside the school', async () => {
    const id = (await announce(admin)).body.data.announcement.announcement_id;
    const outsider = await createUser({ role: 'school_admin' });

    expect((await as(outsider).get(`/announcements/${id}`)).status).toBe(404);
    expect((await announce(outsider, { class_id: grade1.class_id })).status).toBe(404);
  });

  it('says so when no parent has an account yet', async () => {
    await pool.query('DELETE FROM guardian_links');

    const res = await announce(admin);

    expect(res.body.message).toBe('Posted. No parents have accounts yet, so nobody was notified.');
  });
});

describe('safe to resend, and limited', () => {
  it('the same device id posts once', async () => {
    const id = crypto.randomUUID();
    const first = await announce(teacher, { id, class_id: grade1.class_id });
    const again = await announce(teacher, { id, class_id: grade1.class_id });

    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM announcements')).rows[0].n).toBe(1);
    expect(await notified()).toHaveLength(2);
    expect((await announce(admin, { id })).status).toBe(404);
  });

  it('allows a limited number a day', async () => {
    await pool.query(
      `INSERT INTO announcements (school_id, class_id, author_id, title, body)
       SELECT $1, $2, $3, 'Note', 'Hi' FROM generate_series(1, $4::int)`,
      [admin.school_id, grade1.class_id, teacher.user_id, ANNOUNCEMENTS_PER_DAY]
    );

    expect((await announce(teacher, { class_id: grade1.class_id })).status).toBe(429);
  });
});
