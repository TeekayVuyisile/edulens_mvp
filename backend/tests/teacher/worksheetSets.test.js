import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import pool from '../../src/config/database.js';
import { anonymiseLearners } from '../../src/services/retention.js';
import { buildSetPrompt } from '../../src/services/worksheets/generator.js';
import { levelForGroup, scoreAttempt } from '../../src/services/worksheets/levels.js';
import { validateWorksheet } from '../../src/services/worksheets/schema.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

const generateWorksheetSet = vi.fn();
const generateWorksheet = vi.fn();
vi.mock('../../src/services/worksheets/generator.js', async (importOriginal) => ({
  ...(await importOriginal()),
  generateWorksheetSet: (...args) => generateWorksheetSet(...args),
  generateWorksheet: (...args) => generateWorksheet(...args),
}));
const { default: app } = await import('../../src/app.js');

const sheet = (title) => validateWorksheet({
  title,
  instructions: 'Tap the answer.',
  teacher_notes: 'For the teacher.',
  questions: [
    { type: 'multiple_choice', prompt: 'Which word starts with b?', options: ['ball', 'sun', 'cat'], pairs: [], answer: 'ball', marks: 1 },
    { type: 'true_false', prompt: 'Bat starts with b.', options: [], pairs: [], answer: 'True', marks: 1 },
  ],
}).worksheet;

const LEVELS = () => ({ support: sheet('Words that start with b'), core: sheet('Find the b sound'), extend: sheet('Think about the b sound') });

let teacher;
let klass;
let learner;
let api;

beforeEach(async () => {
  await resetDb();
  process.env.OPENAI_API_KEY = 'sk-test-key-not-real';
  generateWorksheetSet.mockReset();
  generateWorksheet.mockReset();
  teacher = await createUser({ role: 'teacher' });
  klass = await createClass({ school_id: teacher.school_id, grade_level: '1', class_name: 'Grade 1A' });
  await assignTeacher(teacher, klass);
  learner = await createLearner({ klass, first_name: 'Amahle', last_name: 'Dlamini' });
  api = (method, path, as = teacher) => request(app)[method](`/api/teacher${path}`).set(authHeader(as));
});

afterEach(() => {
  process.env.OPENAI_API_KEY = '';
  delete process.env.WORKSHEET_DAILY_LIMIT;
});

const body = (overrides = {}) => ({
  concept: 'the b sound',
  skill: 'letter_sounds',
  grade_level: '1',
  language: 'English',
  class_id: klass.class_id,
  ...overrides,
});

describe('worksheet set rules', () => {
  it('builds the prompt from the idea, skill, grade and language only', () => {
    const prompt = buildSetPrompt({
      concept: 'the b sound', skill: 'letter_sounds', gradeLevel: '1', language: 'English',
      learnerName: 'Amahle Dlamini', learner_id: '11111111-1111-1111-1111-111111111111',
    });

    expect(prompt).toContain('"""the b sound"""');
    expect(prompt).toContain('Letter sounds');
    expect(prompt).toContain('support:');
    expect(prompt).not.toContain('Amahle');
    expect(prompt).not.toContain('11111111');
  });

  it('picks the closer level, and the one that needs more help when a group is mixed', () => {
    expect(levelForGroup([{ level: 'urgent' }, { level: 'urgent' }, { level: 'on_track' }])).toBe('support');
    expect(levelForGroup([{ level: 'on_track' }])).toBe('extend');
    expect(levelForGroup([{ level: 'needs_support' }, { level: 'on_track' }])).toBe('core');
    expect(levelForGroup([{ level: null }])).toBe('core');
  });

  it('marks tapped answers and refuses a short list', () => {
    const worksheet = sheet('Words');
    expect(scoreAttempt(worksheet, ['ball', 'True'])).toMatchObject({ marks_obtained: 2, total_marks: 2 });
    expect(scoreAttempt(worksheet, ['sun', 'False']).marks_obtained).toBe(0);
    expect(scoreAttempt(worksheet, ['ball']).error).toMatch(/every question/i);
  });
});

describe('generating a set', () => {
  it('makes three levels in one request, and a set counts as one toward the daily limit', async () => {
    process.env.WORKSHEET_DAILY_LIMIT = '1';
    generateWorksheetSet.mockResolvedValue({ levels: LEVELS(), model: 'test-model', usage: { prompt_tokens: 10, completion_tokens: 30 } });

    const res = await api('post', '/worksheets/sets/generate').send(body());
    const again = await api('post', '/worksheets/sets/generate').send(body());

    expect(res.status).toBe(201);
    expect(res.body.data.request.content.levels.support.title).toBe('Words that start with b');
    expect(res.body.data.request.content.kind).toBe('set');
    expect(generateWorksheetSet).toHaveBeenCalledWith(expect.objectContaining({ concept: 'the b sound', skill: 'letter_sounds' }));
    expect(generateWorksheet).not.toHaveBeenCalled();
    expect(again.status).toBe(429);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM worksheet_requests');
    expect(rows[0].n).toBe(1);
  });

  it('falls back to three calls when the combined reply is rejected', async () => {
    const { AiGenerationError } = await import('../../src/services/worksheets/generator.js');
    generateWorksheetSet.mockRejectedValue(new AiGenerationError('not a set'));
    generateWorksheet.mockImplementation(async (spec) => ({
      worksheet: sheet(spec.topicName), model: 'fallback', usage: { prompt_tokens: 1, completion_tokens: 1 },
    }));

    const res = await api('post', '/worksheets/sets/generate').send(body());

    expect(res.status).toBe(201);
    expect(generateWorksheet).toHaveBeenCalledTimes(3);
    expect(res.body.data.request.content.levels.extend.title).toBe('the b sound');
  });

  it('hides a class the teacher is not assigned to', async () => {
    const other = await createClass({ school_id: teacher.school_id, grade_level: '1' });

    const res = await api('post', '/worksheets/sets/generate').send(body({ class_id: other.class_id }));

    expect(res.status).toBe(404);
    expect(generateWorksheetSet).not.toHaveBeenCalled();
  });
});

describe('saving and completing a set', () => {
  const generated = async () => {
    generateWorksheetSet.mockResolvedValue({ levels: LEVELS(), model: 'm', usage: { prompt_tokens: 1, completion_tokens: 1 } });
    return (await api('post', '/worksheets/sets/generate').send(body())).body.data.request;
  };

  const save = async (req, extra = {}) => api('post', '/worksheets/sets').send({
    request_id: req.request_id,
    class_id: klass.class_id,
    worksheets: req.content.levels,
    ...extra,
  });

  it('saves three worksheets, assigns a group, and keeps a repeated id as one set', async () => {
    const req = await generated();
    const { rows: [group] } = await pool.query(
      `INSERT INTO reading_groups (school_id, class_id, name, created_by) VALUES ($1, $2, 'Sunbirds', $3) RETURNING group_id`,
      [teacher.school_id, klass.class_id, teacher.user_id]
    );
    const id = '22222222-2222-4222-8222-222222222222';
    const saved = await save(req, { id, assignments: [{ group_id: group.group_id, level: 'support' }] });
    const again = await save(req, { id, assignments: [] });
    const outsider = await createUser({ role: 'teacher' });
    const colleague = await createUser({ role: 'teacher', school_id: teacher.school_id });
    await assignTeacher(colleague, klass);

    expect(saved.status).toBe(201);
    expect(saved.body.data.set.worksheets.map((w) => w.level)).toEqual(['support', 'core', 'extend']);
    expect(saved.body.data.set.assignments).toEqual([{ group_id: group.group_id, name: 'Sunbirds', level: 'support' }]);
    expect(again.status).toBe(200);
    expect(again.body.data.set.set_id).toBe(id);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM worksheet_sets');
    expect(rows[0].n).toBe(1);
    expect((await api('get', `/worksheets/sets/${id}`, outsider)).status).toBe(404);
    expect((await api('get', `/worksheets/sets/${id}`, colleague)).status).toBe(200);

    const groups = await api('get', `/classes/${klass.class_id}/reading-groups`);
    expect(groups.body.data.groups[0].worksheets[0]).toMatchObject({ concept: 'the b sound', worksheet_title: 'Words that start with b' });
  });

  it('records a learner’s taps once, scores them, and clears the answers when the record is anonymised', async () => {
    const req = await generated();
    const saved = await save(req);
    const worksheetId = saved.body.data.set.worksheets.find((w) => w.level === 'support').worksheet_id;
    const attempt = {
      id: '33333333-3333-4333-8333-333333333333',
      learner_id: learner.learner_id,
      answers: ['ball', 'False'],
      recorded_at: '2026-12-02T10:00:00+02:00',
    };

    const recorded = await api('post', `/worksheets/library/${worksheetId}/attempts`).send(attempt);
    const repeat = await api('post', `/worksheets/library/${worksheetId}/attempts`).send({ ...attempt, answers: ['sun', 'True'] });
    const stranger = await createUser({ role: 'teacher', school_id: teacher.school_id });
    await assignTeacher(stranger, klass);
    const other = await createLearner({ klass, first_name: 'Other' });
    const stolen = await api('post', `/worksheets/library/${worksheetId}/attempts`, stranger).send({ ...attempt, learner_id: other.learner_id });

    expect(recorded.status).toBe(201);
    expect(recorded.body.data.attempt).toMatchObject({ marks_obtained: 1, total_marks: 2 });
    expect(recorded.body.data.results).toEqual([{ correct: true }, { correct: false }]);
    expect(repeat.status).toBe(200);
    expect(repeat.body.data.attempt.marks_obtained).toBe(1);
    expect(stolen.status).toBe(404);

    const admin = await createUser({ role: 'school_admin', school_id: teacher.school_id });
    const exported = await request(app).get(`/api/school-admin/learners/${learner.learner_id}/export`).set(authHeader(admin));
    expect(exported.body.data.worksheet_attempts[0]).toMatchObject({ worksheet_title: 'Words that start with b', marks_obtained: 1 });

    await pool.query(`UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1`, [learner.learner_id]);
    await pool.query(`UPDATE learners SET left_at = NOW() - INTERVAL '11 years' WHERE learner_id = $1`, [learner.learner_id]);
    await anonymiseLearners([learner.learner_id]);
    const { rows } = await pool.query('SELECT answers, marks_obtained FROM worksheet_attempts WHERE learner_id = $1', [learner.learner_id]);
    expect(rows[0]).toEqual({ answers: [], marks_obtained: 1 });
  });
});
