import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { resetDb } from '../helpers/db.js';
import {
  assignTeacher,
  authHeader,
  createAssessment,
  createClass,
  createLearner,
  createSchool,
  createUser,
  linkGuardian,
} from '../helpers/factories.js';

const find = (user, q) => request(app).get('/api/search').query({ q }).set(authHeader(user));
const titles = (res, type) => res.body.data.groups.find((g) => g.type === type)?.items.map((i) => i.title) ?? [];

let school;
let other;
let teacher;
let admin;
let klass;
let otherClass;
let amahle;

beforeEach(async () => {
  await resetDb();
  school = await createSchool({ school_name: 'Galeshewe Primary' });
  other = await createSchool({ school_name: 'Other Primary' });
  teacher = await createUser({ role: 'teacher', school_id: school.school_id, first_name: 'Thandi', last_name: 'Nkosi' });
  admin = await createUser({ role: 'school_admin', school_id: school.school_id });
  klass = await createClass({ school_id: school.school_id, class_name: 'Grade 1A' });
  otherClass = await createClass({ school_id: school.school_id, class_name: 'Grade 1B' });
  await assignTeacher(teacher, klass);
  amahle = await createLearner({ klass, first_name: 'Amahle', last_name: 'Dlamini', admission_number: 'GP-001' });
  await createLearner({ klass: otherClass, first_name: 'Amahle', last_name: 'Zulu' });
  await createLearner({ school_id: other.school_id, first_name: 'Amahle', last_name: 'Botha' });
  await createAssessment({ teacher, klass, assessment_name: 'Phonics test 2' });
});

describe('GET /api/search', () => {
  it('needs a sign-in', async () => {
    expect((await request(app).get('/api/search?q=am')).status).toBe(401);
  });

  it('gives a teacher only learners, classes and assessments in their own classes', async () => {
    const res = await find(teacher, 'amahle');
    expect(res.status).toBe(200);
    expect(titles(res, 'learners')).toEqual(['Amahle Dlamini']);
    expect(res.body.data.groups[0].items[0]).toMatchObject({ subtitle: 'Grade 1A', link: `/teacher/learners/${amahle.learner_id}` });

    expect(titles(await find(teacher, 'grade 1'), 'classes')).toEqual(['Grade 1A']);
    expect(titles(await find(teacher, 'phonics'), 'assessments')).toEqual(['Phonics test 2']);
  });

  it('gives a school admin everyone at their school, but nobody at another school', async () => {
    const res = await find(admin, 'amahle');
    expect(titles(res, 'learners').sort()).toEqual(['Amahle Dlamini', 'Amahle Zulu']);
    expect(titles(await find(admin, 'GP-001'), 'learners')).toEqual(['Amahle Dlamini']);
    expect(titles(await find(admin, 'thandi'), 'teachers')).toEqual(['Thandi Nkosi']);
    expect(titles(await find(admin, 'grade'), 'classes').sort()).toEqual(['Grade 1A', 'Grade 1B']);
  });

  it('gives a parent only their own children', async () => {
    const parent = await createUser({ role: 'parent', school_id: null });
    await linkGuardian(parent, amahle);
    const res = await find(parent, 'amahle');
    expect(res.body.data.groups).toHaveLength(1);
    expect(titles(res, 'children')).toEqual(['Amahle Dlamini']);
    expect(res.body.data.groups[0].items[0].link).toBe(`/parent/children/${amahle.learner_id}`);
  });

  it('gives the super admin schools and staff, never learners', async () => {
    const superAdmin = await createUser({ role: 'super_admin' });
    expect(titles(await find(superAdmin, 'galeshewe'), 'schools')).toEqual(['Galeshewe Primary']);
    expect(titles(await find(superAdmin, 'thandi'), 'users')).toEqual(['Thandi Nkosi']);
    const res = await find(superAdmin, 'amahle');
    expect(res.body.data.groups).toEqual([]);
  });

  it('leaves out anonymised learners, ignores one-letter searches and treats % and _ literally', async () => {
    await pool.query('UPDATE learners SET anonymised_at = NOW() WHERE learner_id = $1', [amahle.learner_id]);
    expect(titles(await find(admin, 'dlamini'), 'learners')).toEqual([]);
    expect((await find(admin, 'a')).body.data.groups).toEqual([]);
    expect((await find(admin, '%%')).body.data.groups).toEqual([]);
    expect((await find(admin, '__')).body.data.groups).toEqual([]);
  });

  it('refuses very long searches', async () => {
    expect((await find(admin, 'x'.repeat(101))).status).toBe(400);
  });
});
