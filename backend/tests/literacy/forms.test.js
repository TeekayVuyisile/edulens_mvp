import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createUser } from '../helpers/factories.js';

let superAdmin;
const api = (method, path) => request(app)[method](`/api/super-admin/literacy${path}`).set(authHeader(superAdmin));

const newDraft = async (overrides = {}) => {
  const res = await api('post', '/forms').send({ language: 'English', grade_level: '1', title: 'Form B', ...overrides });
  expect(res.status).toBe(201);
  return res.body.data.form;
};

beforeEach(async () => {
  await resetDb();
  superAdmin = await createUser({ role: 'super_admin' });
});

describe('literacy forms (super admin)', () => {
  it('builds a draft subtask by subtask, then publishes it', async () => {
    const form = await newDraft({ source: 'Written by the teacher committee', licence: 'CC BY 4.0' });
    expect(form).toMatchObject({ status: 'draft', subtasks: [], result_count: 0 });

    await api('put', `/forms/${form.form_id}/subtasks/oral_reading`).send({ passage: 'The dog ran to the big red ball.' }).expect(200);
    const saved = await api('put', `/forms/${form.form_id}/subtasks/reading_comprehension`).send({
      questions: [{ prompt: 'What did the dog run to?', answer: 'The ball', after_word: 8 }],
    });
    expect(saved.status).toBe(200);
    expect(saved.body.data.form.subtasks.map((s) => s.subtask)).toEqual(['oral_reading', 'reading_comprehension']);
    expect(saved.body.data.form.subtasks[0].time_limit_seconds).toBe(60);

    const published = await api('patch', `/forms/${form.form_id}/status`).send({ status: 'published' });
    expect(published.status).toBe(200);
    expect(published.body.data.form).toMatchObject({ status: 'published', published_at: expect.any(String) });

    const list = await api('get', '/forms?grade=1&status=published');
    expect(list.body.data.forms.map((f) => f.title)).toEqual(['Form B']);
    expect(list.body.data.forms[0].subtasks).toEqual(['oral_reading', 'reading_comprehension']);
  });

  it('explains content problems next to the right field', async () => {
    const form = await newDraft();
    const res = await api('put', `/forms/${form.form_id}/subtasks/familiar_words`).send({ items: ['cat', 'big dog'] });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ path: 'items', msg: expect.stringMatching(/one word/) }]);

    const comprehension = await api('put', `/forms/${form.form_id}/subtasks/reading_comprehension`).send({
      questions: [{ prompt: 'Q', answer: 'A', after_word: 1 }],
    });
    expect(comprehension.status).toBe(400);
    expect(comprehension.body.errors[0].msg).toMatch(/oral reading passage first/);

    await api('put', `/forms/${form.form_id}/subtasks/unknown`).send({}).expect(400);
  });

  it('won’t publish an empty form, or one whose comprehension lost its passage', async () => {
    const form = await newDraft();
    const empty = await api('patch', `/forms/${form.form_id}/status`).send({ status: 'published' });
    expect(empty.status).toBe(400);
    expect(empty.body.message).toMatch(/Add at least one subtask/);

    await api('put', `/forms/${form.form_id}/subtasks/oral_reading`).send({ passage: 'one two three four five' }).expect(200);
    await api('put', `/forms/${form.form_id}/subtasks/reading_comprehension`)
      .send({ questions: [{ prompt: 'Q', answer: 'A', after_word: 5 }] })
      .expect(200);

    // The passage can't be removed, or made too short for the questions.
    expect((await api('delete', `/forms/${form.form_id}/subtasks/oral_reading`)).body.message).toMatch(/Remove reading comprehension first/);
    const shorter = await api('put', `/forms/${form.form_id}/subtasks/oral_reading`).send({ passage: 'one two' });
    expect(shorter.status).toBe(400);
    expect(shorter.body.errors[0].path).toBe('passage');
  });

  it('locks a published form; a copy is a new draft to change', async () => {
    const form = await newDraft();
    await api('put', `/forms/${form.form_id}/subtasks/letter_sounds`).send({ items: ['a', 's', 't'] }).expect(200);
    await api('patch', `/forms/${form.form_id}/status`).send({ status: 'published' }).expect(200);

    const locked = await api('put', `/forms/${form.form_id}/subtasks/letter_sounds`).send({ items: ['m'] });
    expect(locked.status).toBe(400);
    expect(locked.body.message).toMatch(/Make a copy/);
    await api('put', `/forms/${form.form_id}`).send({ title: 'Renamed' }).expect(400);

    const copy = await api('post', `/forms/${form.form_id}/copy`);
    expect(copy.status).toBe(201);
    expect(copy.body.data.form).toMatchObject({ title: 'Form B (copy)', status: 'draft' });
    expect(copy.body.data.form.subtasks[0].items).toEqual(['a', 's', 't']);
    const again = await api('post', `/forms/${form.form_id}/copy`);
    expect(again.body.data.form.title).toBe('Form B (copy 2)');
  });

  it('archives and restores, and refuses a duplicate title', async () => {
    const form = await newDraft();
    await api('put', `/forms/${form.form_id}/subtasks/letter_sounds`).send({ items: ['a'] }).expect(200);
    await api('patch', `/forms/${form.form_id}/status`).send({ status: 'archived' }).expect(400);
    await api('patch', `/forms/${form.form_id}/status`).send({ status: 'published' }).expect(200);
    await api('patch', `/forms/${form.form_id}/status`).send({ status: 'archived' }).expect(200);
    await api('patch', `/forms/${form.form_id}/status`).send({ status: 'published' }).expect(200);

    const duplicate = await api('post', '/forms').send({ language: 'English', grade_level: '1', title: 'Form B' });
    expect(duplicate.status).toBe(409);
    await api('post', '/forms').send({ language: 'Klingon', grade_level: '9', title: '' }).expect(400);
  });

  it('deletes an unused form, but not one with results', async () => {
    const unused = await newDraft();
    await api('delete', `/forms/${unused.form_id}`).expect(200);
    await api('get', `/forms/${unused.form_id}`).expect(404);

    const used = await newDraft({ title: 'Used' });
    await pool.query("UPDATE literacy_forms SET status = 'published' WHERE form_id = $1", [used.form_id]);
    const school = (await createUser({ role: 'school_admin' })).school_id;
    const { rows: [learner] } = await pool.query(
      "INSERT INTO learners (school_id, first_name, last_name) VALUES ($1, 'A', 'B') RETURNING learner_id",
      [school]
    );
    await pool.query(
      `INSERT INTO literacy_assessments (school_id, learner_id, grade_level, form_id, language, academic_year, term, recorded_at)
       VALUES ($1, $2, '1', $3, 'English', 2026, 1, NOW())`,
      [school, learner.learner_id, used.form_id]
    );
    const res = await api('delete', `/forms/${used.form_id}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Archive it instead/);
  });

  it('is only for the super admin', async () => {
    for (const role of ['school_admin', 'teacher', 'parent']) {
      const user = await createUser({ role });
      await request(app).get('/api/super-admin/literacy/forms').set(authHeader(user)).expect(403);
    }
  });
});

describe('literacy benchmarks (super admin)', () => {
  const benchmark = { language: 'English', grade_level: '2', subtask: 'oral_reading', term: 4, on_track: 50, at_risk: 25, is_provisional: false, source: 'Teacher committee, 2027' };

  it('sets one per language, grade, subtask and term, replacing the old value', async () => {
    const first = await api('put', '/benchmarks').send(benchmark);
    expect(first.status).toBe(200);
    expect(first.body.data.benchmark).toMatchObject({ on_track: 50, at_risk: 25, is_provisional: false });

    const second = await api('put', '/benchmarks').send({ ...benchmark, on_track: 55 });
    expect(second.body.data.benchmark).toMatchObject({ benchmark_id: first.body.data.benchmark.benchmark_id, on_track: 55 });

    const list = await api('get', '/benchmarks?grade=2');
    expect(list.body.data.benchmarks).toHaveLength(1);

    await api('delete', `/benchmarks/${first.body.data.benchmark.benchmark_id}`).expect(200);
    expect((await api('get', '/benchmarks')).body.data.benchmarks).toEqual([]);
  });

  it('keeps “at risk” at or below “on track”', async () => {
    const res = await api('put', '/benchmarks').send({ ...benchmark, at_risk: 60 });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ path: 'at_risk', msg: expect.any(String) }]);
    await api('put', '/benchmarks').send({ ...benchmark, term: 5 }).expect(400);
  });
});

describe('starter content', () => {
  it('loads published English forms and provisional benchmarks once, so deletions stay deleted', async () => {
    expect(await withTransaction(ensureStarterContent)).toBe(true);
    const forms = await api('get', '/forms?language=English');
    expect(forms.body.data.forms.map((f) => [f.title, f.status])).toEqual(STARTER_FORMS.map((f) => [f.title, 'published']));
    const benchmarks = (await api('get', '/benchmarks?grade=1')).body.data.benchmarks;
    expect(benchmarks.length).toBeGreaterThan(0);
    expect(benchmarks.every((b) => b.is_provisional)).toBe(true);

    await api('delete', `/forms/${STARTER_FORMS[0].form_id}`).expect(200);
    expect(await withTransaction(ensureStarterContent)).toBe(false);
    await api('get', `/forms/${STARTER_FORMS[0].form_id}`).expect(404);
  });
});
