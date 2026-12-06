import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { describeActivity } from '../../src/services/activityDescriptions.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createClass, createLearner, createSchool, createUser } from '../helpers/factories.js';

describe('GET /api/super-admin/statistics', () => {
  beforeEach(resetDb);

  it('summarises the platform and lists schools needing an admin', async () => {
    const admin = await createUser({ role: 'super_admin' });
    const school = await createSchool({ school_name: 'Needs Admin' });
    const klass = await createClass({ school_id: school.school_id, grade_level: '2' });
    await createLearner({ klass });
    await createUser({ role: 'teacher', school_id: school.school_id });
    await pool.query(
      `INSERT INTO activity_logs (user_id, action_type, action_details)
       VALUES ($1, 'POST /api/super-admin/schools', '{"statusCode": 201}'),
              ($1, 'GET /api/super-admin/schools', '{"statusCode": 200}'),
              ($1, 'POST /api/auth/login', '{"statusCode": 200}'),
              ($1, 'POST /login', '{"statusCode": 200}'),
              ($1, 'PATCH /users/abc/toggle-active', '{"statusCode": 200}'),
              ($1, 'USER_ACTIVATED', '{}'),
              (NULL, 'POST /api/super-admin/schools', '{"statusCode": 201}'),
              ($1, 'POST /api/super-admin/curricula', '{"statusCode": 409}')`,
      [admin.user_id]
    );

    const res = await request(app).get('/api/super-admin/statistics').set(authHeader(admin));

    expect(res.status).toBe(200);
    const { summary, growth, learnersByGrade, recentActivity, attention } = res.body.data;
    expect(summary).toMatchObject({ schools: 1, active_schools: 1, teachers: 1, learners: 1, pending_invites: 1 });
    expect(growth).toHaveLength(12);
    expect(growth.at(-1)).toMatchObject({ schools: 1, learners: 1 });
    expect(learnersByGrade).toEqual([{ grade: '2', learners: 1 }]);
    // Page views, sign-ins, legacy-format rows, anonymous rows and failed requests are left out.
    expect(recentActivity.map((a) => a.description)).toEqual(['Added a school']);
    expect(attention.schoolsWithoutAdmin.map((s) => s.school_name)).toEqual(['Needs Admin']);
  });
});

describe('the activity feed', () => {
  beforeEach(resetDb);

  it('folds a run of the same change by the same person into one entry, and leaves out reading', async () => {
    const admin = await createUser({ role: 'super_admin' });
    const other = await createUser({ role: 'super_admin', first_name: 'Other' });
    const at = (minutesAgo) => new Date(Date.now() - minutesAgo * 60000);
    const log = (user, action, minutesAgo) =>
      pool.query(
        `INSERT INTO activity_logs (user_id, action_type, action_details, created_at) VALUES ($1, $2, '{"statusCode": 200}', $3)`,
        [user.user_id, action, at(minutesAgo)]
      );
    await log(admin, 'POST /api/super-admin/schools', 1);
    await log(admin, 'POST /api/super-admin/schools', 30);
    await log(admin, 'POST /api/super-admin/schools', 60);
    await log(admin, 'POST /api/notifications/abc/read', 70);
    await log(other, 'POST /api/super-admin/schools', 80);
    await log(admin, 'POST /api/super-admin/schools', 90);
    await log(admin, 'POST /api/super-admin/schools', 60 * 5); // hours later: a new entry

    const res = await request(app).get('/api/super-admin/statistics').set(authHeader(admin));

    expect(res.body.data.recentActivity.map((a) => [a.actor.split(' ')[0], a.description, a.count])).toEqual([
      [admin.first_name, 'Added a school', 3],
      ['Other', 'Added a school', 1],
      [admin.first_name, 'Added a school', 1],
      [admin.first_name, 'Added a school', 1],
    ]);
  });
});

describe('describeActivity', () => {
  it.each([
    ['POST /api/auth/login', 'Signed in'],
    ['PATCH /api/super-admin/schools/5d0c0b1e-1111-4222-8333-444455556666/status', 'Changed a school’s status'],
    ['PUT /api/teacher/assessments/abc/marks', 'Recorded marks'],
    ['DELETE /api/school-admin/classes/5d0c0b1e-1111-4222-8333-444455556666/learners/5d0c0b1e-1111-4222-8333-444455556666', 'Took a learner out of a class'],
    ['DELETE /api/super-admin/topics/5d0c0b1e-1111-4222-8333-444455556666', 'Deleted a topic'],
    ['POST /api/parent/children/5d0c0b1e-1111-4222-8333-444455556666/phonics/sessions', 'Played a phonics game at home'],
    ['POST /api/school-admin/learners/abc/consents', 'Recorded a consent form'],
    ['PUT /classes', 'Updated classes'],
  ])('%s → %s', (actionType, expected) => {
    expect(describeActivity(actionType)).toBe(expected);
  });
});
