import { beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import emailService from '../../src/services/emailService.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createUser } from '../helpers/factories.js';

let teacher;

beforeEach(async () => {
  await resetDb();
  teacher = await createUser({ role: 'teacher', email: 'thandi@school.co.za' });
});

// Tokens carry whole seconds, so a token from the same second as the change is
// still valid; wait so "older" tokens really are older.
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

const change = (headers, body) => request(app).post('/api/auth/change-password').set(headers).send(body);

describe('changing your password', () => {
  it('needs the current password, then signs out other devices and keeps this one signed in', async () => {
    const oldToken = authHeader(teacher);
    await nextSecond();

    const res = await change(oldToken, { current_password: teacher.password, new_password: 'A-new-password-1' });

    expect(res.status).toBe(200);
    expect((await request(app).get('/api/auth/profile').set(oldToken)).status).toBe(401);
    const fresh = { Authorization: `Bearer ${res.body.data.token}` };
    expect((await request(app).get('/api/auth/profile').set(fresh)).status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({ email: 'thandi@school.co.za', password: 'A-new-password-1' });
    expect(login.status).toBe(200);
  });

  it('explains what is wrong', async () => {
    const wrong = await change(authHeader(teacher), { current_password: 'nope', new_password: 'A-new-password-1' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.errors).toEqual([{ path: 'current_password', msg: 'This isn’t your current password' }]);

    const same = await change(authHeader(teacher), { current_password: teacher.password, new_password: teacher.password });
    expect(same.body.errors[0].path).toBe('new_password');

    const short = await change(authHeader(teacher), { current_password: teacher.password, new_password: 'short' });
    expect(short.status).toBe(400);
    expect(short.body.errors[0].path).toBe('new_password');
  });

  it('emails the user that their password changed (when email is set up)', async () => {
    process.env.SMTP_HOST = 'smtp.test';
    const send = vi.spyOn(emailService, 'send').mockResolvedValue({});
    try {
      await change(authHeader(teacher), { current_password: teacher.password, new_password: 'A-new-password-1' });

      expect(send).toHaveBeenCalledTimes(1);
      const [mail] = send.mock.calls[0];
      expect(mail).toMatchObject({ to: 'thandi@school.co.za', subject: 'Your Edulens password was changed' });
      expect(mail.html).not.toContain('A-new-password-1');
    } finally {
      delete process.env.SMTP_HOST;
      send.mockRestore();
    }
  });

  it('is refused for the shared demo accounts', async () => {
    const demo = await createUser({ role: 'teacher', email: 'demo.teacher@example.com' });

    const res = await change(authHeader(demo), { current_password: demo.password, new_password: 'A-new-password-1' });

    expect(res.status).toBe(403);
    const { rows } = await pool.query('SELECT password_changed_at FROM users WHERE user_id = $1', [demo.user_id]);
    expect(rows[0].password_changed_at).toBeNull();
  });

  it('needs a signed-in user', async () => {
    expect((await change({}, { current_password: 'x', new_password: 'A-new-password-1' })).status).toBe(401);
  });
});
