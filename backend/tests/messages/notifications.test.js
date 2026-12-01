import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { notify } from '../../src/services/notifications.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createUser } from '../helpers/factories.js';

let teacher;
let other;

beforeEach(async () => {
  await resetDb();
  teacher = await createUser({ role: 'teacher' });
  other = await createUser({ role: 'teacher' });
});

const api = (user, method, path) => request(app)[method](`/api/notifications${path}`).set(authHeader(user));

const tell = (user, title) =>
  notify([{ user_id: user.user_id, email: user.email, first_name: user.first_name, role: user.role }], {
    kind: 'message',
    title,
    link: '/teacher/messages',
  });

describe('notifications', () => {
  it('lists your own, newest first, with the unread count', async () => {
    await tell(teacher, 'First');
    await pool.query("UPDATE notifications SET created_at = NOW() - INTERVAL '1 hour'");
    await tell(teacher, 'Second');
    await tell(other, 'Not yours');

    const res = await api(teacher, 'get', '');

    expect(res.status).toBe(200);
    expect(res.body.data.notifications.map((n) => n.title)).toEqual(['Second', 'First']);
    expect(res.body.data).toMatchObject({ unread_count: 2, pagination: { total: 2 } });
  });

  it('marks one or all as read, but only your own', async () => {
    await tell(teacher, 'One');
    await tell(teacher, 'Two');
    await tell(other, 'Theirs');
    const [first] = (await api(teacher, 'get', '')).body.data.notifications;
    const [theirs] = (await api(other, 'get', '')).body.data.notifications;

    expect((await api(teacher, 'post', `/${first.notification_id}/read`)).status).toBe(200);
    expect((await api(teacher, 'get', '?unread=true')).body.data.notifications).toHaveLength(1);
    expect((await api(teacher, 'post', `/${theirs.notification_id}/read`)).status).toBe(404);

    await api(teacher, 'post', '/read-all');
    expect((await api(teacher, 'get', '')).body.data.unread_count).toBe(0);
    expect((await api(other, 'get', '')).body.data.unread_count).toBe(1);
  });

  it('works for every role, including the super admin', async () => {
    const superAdmin = await createUser({ role: 'super_admin' });
    const res = await api(superAdmin, 'get', '');

    expect(res.status).toBe(200);
    expect(res.body.data.notifications).toEqual([]);
  });

  it('refuses unknown kinds', async () => {
    await expect(
      notify([{ user_id: teacher.user_id }], { kind: 'gossip', title: 'x', link: '/' })
    ).rejects.toThrow(/Unknown notification kind/);
  });
});
