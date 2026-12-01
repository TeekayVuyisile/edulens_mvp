import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { HOME_LANGUAGES, normaliseLanguage, TEACHING_LANGUAGES } from '../../src/services/languages.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

let admin;
let headers;
const YEAR = new Date().getFullYear();

beforeEach(async () => {
  await resetDb();
  admin = await createUser({ role: 'school_admin' });
  headers = authHeader(admin);
});

const api = (method, path) => request(app)[method](`/api/school-admin${path}`).set(headers);

const bornYearsAgo = (age) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - age);
  date.setMonth(date.getMonth() - 1);
  return date.toISOString().slice(0, 10);
};

describe('normaliseLanguage', () => {
  it.each([
    ['isiZulu', 'isiZulu'],
    ['ZULU', 'isiZulu'],
    [' northern  sotho ', 'Sepedi'],
    ['Swazi', 'siSwati'],
    ['SASL', 'South African Sign Language'],
    ['other', 'Other'],
    ['Klingon', null],
    ['', null],
  ])('%s → %s', (text, expected) => {
    expect(normaliseLanguage(text)).toBe(expected);
  });

  it('lists the 12 official languages, and "Other" only for home languages', () => {
    expect(TEACHING_LANGUAGES).toHaveLength(12);
    expect(HOME_LANGUAGES).toEqual([...TEACHING_LANGUAGES, 'Other']);
    expect(normaliseLanguage('other', TEACHING_LANGUAGES)).toBeNull();
  });
});

describe('class language of teaching', () => {
  it('is saved on create, shown in the list, changed and cleared', async () => {
    const created = await api('post', '/classes').send({
      class_name: 'Grade 1B', grade_level: '1', academic_year: YEAR, language_of_teaching: 'isiXhosa',
    });
    expect(created.status).toBe(201);
    expect(created.body.data.class.language_of_teaching).toBe('isiXhosa');
    const id = created.body.data.class.class_id;

    const list = await api('get', '/classes');
    expect(list.body.data.classes[0].language_of_teaching).toBe('isiXhosa');

    const changed = await api('put', `/classes/${id}`).send({ language_of_teaching: 'Afrikaans' });
    expect(changed.body.data.class.language_of_teaching).toBe('Afrikaans');

    const cleared = await api('put', `/classes/${id}`).send({ language_of_teaching: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.class.language_of_teaching).toBeNull();
  });

  it('is optional, but must be an official language', async () => {
    const without = await api('post', '/classes').send({ class_name: 'Grade 1C', grade_level: '1', academic_year: YEAR });
    expect(without.status).toBe(201);
    expect(without.body.data.class.language_of_teaching).toBeNull();

    const other = await api('post', '/classes').send({
      class_name: 'Grade 1D', grade_level: '1', academic_year: YEAR, language_of_teaching: 'Other',
    });
    expect(other.status).toBe(400);
    expect(other.body.errors[0].path).toBe('language_of_teaching');
  });

  it('is enforced by the database too', async () => {
    const klass = await createClass({ school_id: admin.school_id });
    await expect(
      pool.query("UPDATE classes SET language_of_teaching = 'Zulu' WHERE class_id = $1", [klass.class_id])
    ).rejects.toThrow(/classes_language_of_teaching_check/);
  });

  it("carries into next year's classes at year end", async () => {
    await createClass({ school_id: admin.school_id, class_name: 'Grade 1A', language_of_teaching: 'Setswana' });

    const res = await api('post', '/year-end/next-classes').send({ from_year: YEAR });

    expect(res.status).toBe(201);
    const { rows } = await pool.query(
      "SELECT language_of_teaching FROM classes WHERE academic_year = $1 AND class_name = 'Grade 1A'",
      [YEAR + 1]
    );
    expect(rows[0]).toEqual({ language_of_teaching: 'Setswana' });
  });

  it("is shown in a teacher's class list", async () => {
    const teacher = await createUser({ role: 'teacher', school_id: admin.school_id });
    const klass = await createClass({ school_id: admin.school_id, language_of_teaching: 'Sesotho' });
    await assignTeacher(teacher, klass);

    const res = await request(app).get('/api/teacher/classes').set(authHeader(teacher));

    expect(res.status).toBe(200);
    expect(res.body.data.classes[0].language_of_teaching).toBe('Sesotho');
  });
});

describe('learner home language', () => {
  const learner = (overrides = {}) => ({
    first_name: 'Amahle', last_name: 'Dlamini', date_of_birth: bornYearsAgo(7), ...overrides,
  });

  it('is saved, listed on the register, changed and cleared', async () => {
    const created = await api('post', '/learners').send(learner({ home_language: 'isiZulu' }));
    expect(created.status).toBe(201);
    expect(created.body.data.learner.home_language).toBe('isiZulu');
    const id = created.body.data.learner.learner_id;

    const register = await api('get', '/learners');
    expect(register.body.data.learners[0].home_language).toBe('isiZulu');

    const changed = await api('put', `/learners/${id}`).send({ home_language: 'Other' });
    expect(changed.body.data.learner.home_language).toBe('Other');

    const cleared = await api('put', `/learners/${id}`).send({ home_language: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.learner.home_language).toBeNull();
  });

  it('must come from the list', async () => {
    const res = await api('post', '/learners').send(learner({ home_language: 'Zulu' }));

    expect(res.status).toBe(400);
    expect(res.body.errors[0].path).toBe('home_language');
  });

  it('can be set by the class teacher', async () => {
    const teacher = await createUser({ role: 'teacher', school_id: admin.school_id });
    const klass = await createClass({ school_id: admin.school_id });
    await assignTeacher(teacher, klass);
    const pupil = await createLearner({ klass });

    const res = await request(app)
      .put(`/api/teacher/learners/${pupil.learner_id}`)
      .set(authHeader(teacher))
      .send({ home_language: 'Xitsonga' });

    expect(res.status).toBe(200);
    const { rows } = await pool.query('SELECT home_language FROM learners WHERE learner_id = $1', [pupil.learner_id]);
    expect(rows[0].home_language).toBe('Xitsonga');
  });

  it('is read from a "Home language" column in a spreadsheet import', async () => {
    const dob = bornYearsAgo(7);
    const file = [
      'First name,Surname,Date of birth,Home language',
      `Amahle,Dlamini,${dob},zulu`,
      `Pieter,Botha,${dob},Afrikaans`,
      `Lwazi,Dlamini,${dob},Klingon`,
      `Naledi,Mokoena,${dob},`,
    ].join('\n');

    const res = await api('post', '/learners/import')
      .field('dry_run', 'true')
      .attach('file', Buffer.from(file), 'register.csv');

    expect(res.status).toBe(200);
    const rows = res.body.data.rows;
    expect(rows.map((r) => r.data.home_language)).toEqual(['isiZulu', 'Afrikaans', null, null]);
    expect(rows[2].errors).toEqual([expect.objectContaining({ field: 'home_language' })]);
    expect(rows[3].errors).toEqual([]);
  });
});
