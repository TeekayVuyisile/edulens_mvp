import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { withTransaction } from '../../src/db/transaction.js';
import { buildClassAnalytics } from '../../src/services/literacy/analytics.js';
import { ensureStarterContent, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';
import { anonymiseLearners } from '../../src/services/retention.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser, linkGuardian } from '../helpers/factories.js';

const GRADE_1 = STARTER_FORMS[0].form_id;
const LETTERS_7 = { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 9, incorrect: [1, 3, 5] };
const LETTERS_34 = { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: [1, 5, 9, 14, 22, 30] };

let school;
let teacher;
let admin;
let parent;
let klass;
let amahle;

const record = (learner, results, overrides = {}) =>
  request(app)
    .post('/api/teacher/literacy/assessments')
    .set(authHeader(teacher))
    .send({ learner_id: learner.learner_id, form_id: GRADE_1, recorded_at: '2026-05-12T09:30:00+02:00', results, ...overrides });

beforeEach(async () => {
  await resetDb();
  await withTransaction(ensureStarterContent);
  admin = await createUser({ role: 'school_admin' });
  school = admin.school_id;
  teacher = await createUser({ role: 'teacher', school_id: school });
  parent = await createUser({ role: 'parent', school_id: null });
  klass = await createClass({ school_id: school, class_name: 'Grade 1A', grade_level: '1', academic_year: 2026 });
  await assignTeacher(teacher, klass);
  amahle = await createLearner({ klass, first_name: 'Amahle', last_name: 'Zulu' });
  await linkGuardian(parent, amahle);
});

describe('class analytics', () => {
  it('counts levels, and who moved up since the previous term', () => {
    const sittings = new Map([
      ['a', [
        { term: 3, results: [{ subtask: 'letter_sounds', score: 34, band: 'on_track', provisional: true }] },
        { term: 2, results: [{ subtask: 'letter_sounds', score: 7, band: 'urgent', provisional: true }] },
      ]],
    ]);
    const view = buildClassAnalytics({
      learners: [{ learner_id: 'a', first_name: 'Amahle', last_name: 'Zulu' }],
      sittingsById: sittings,
      year: 2026,
      term: 3,
    });
    expect(view.skills.find((skill) => skill.subtask === 'letter_sounds').this_term).toMatchObject({ on_track: 1, average: 34 });
    expect(view.moved).toEqual([expect.objectContaining({ direction: 'up', from: 'urgent', to: 'on_track' })]);
    expect(view.not_assessed).toEqual([]);
    expect(view.provisional).toBe(true);
  });

  it('is limited to a class the teacher teaches', async () => {
    await record(amahle, [LETTERS_7]);
    await record(amahle, [LETTERS_34], { recorded_at: '2026-08-12T09:30:00+02:00' });
    const res = await request(app).get(`/api/teacher/classes/${klass.class_id}/analytics?term=3`).set(authHeader(teacher));
    expect(res.status).toBe(200);
    expect(res.body.data.analytics.moved[0]).toMatchObject({ first_name: 'Amahle', direction: 'up' });

    const outsider = await createUser({ role: 'teacher', school_id: school });
    await request(app).get(`/api/teacher/classes/${klass.class_id}/analytics`).set(authHeader(outsider)).expect(404);
    const otherSchool = await request(app).get(`/api/school-admin/literacy/analytics?year=2026&term=3`).set(authHeader(await createUser({ role: 'school_admin' })));
    expect(otherSchool.body.data.analytics.learners).toBe(0);
  });
});

describe('term report PDF', () => {
  it('gives staff the level words and parents only the plain version', async () => {
    await pool.query('UPDATE literacy_benchmarks SET is_provisional = false WHERE grade_level = $1 AND term = 2', ['1']);
    await record(amahle, [LETTERS_7]);

    const staff = await request(app).get(`/api/teacher/learners/${amahle.learner_id}/term-report.pdf?term=2&year=2026`).set(authHeader(teacher));
    expect(staff.headers['content-type']).toMatch(/application\/pdf/);
    expect(staff.body.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfText = (body) => body.toString('latin1')
      .replace(/<([0-9a-fA-F]+)>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'))
      .replace(/-?\d+(?:\.\d+)?/g, '')
      .replace(/\s+/g, '');
    const staffText = pdfText(staff.body);
    expect(staffText).toContain('Needsurgentsupport');
    expect(staffText).toContain('Amahle');

    const family = await request(app).get(`/api/parent/children/${amahle.learner_id}/term-report.pdf?term=2&year=2026`).set(authHeader(parent));
    const parentText = pdfText(family.body);
    expect(parentText).toContain('Gettingextrahelp');
    expect(parentText).not.toMatch(/urgent|atrisk|Needssupport/i);

    await request(app).get(`/api/teacher/learners/${amahle.learner_id}/term-report.pdf`).set(authHeader(parent)).expect(403);
  });

  it('saves a comment once, includes it in the export, and clears it on anonymisation', async () => {
    const id = '6b1c2a10-1c3e-4f2a-9c0d-0a1b2c3d4e5f';
    const saved = await request(app)
      .put(`/api/teacher/learners/${amahle.learner_id}/term-report`)
      .set(authHeader(teacher))
      .send({ id, year: 2026, term: 2, comment: 'Reading more words on her own.' });
    expect(saved.status).toBe(201);
    const again = await request(app)
      .put(`/api/teacher/learners/${amahle.learner_id}/term-report`)
      .set(authHeader(teacher))
      .send({ id, year: 2026, term: 2, comment: 'A different comment' });
    expect(again.status).toBe(200);
    expect(again.body.data.comment.comment).toBe('Reading more words on her own.');

    const stranger = await createUser({ role: 'teacher', school_id: school });
    await assignTeacher(stranger, klass);
    await request(app)
      .put(`/api/teacher/learners/${amahle.learner_id}/term-report`)
      .set(authHeader(stranger))
      .send({ id, year: 2026, term: 2, comment: 'Stolen' })
      .expect(404);

    const exported = await request(app).get(`/api/school-admin/learners/${amahle.learner_id}/export`).set(authHeader(admin));
    expect(exported.body.data.term_report_comments[0].comment).toBe('Reading more words on her own.');

    await pool.query(`UPDATE learners SET academic_status = 'inactive', current_class_id = NULL WHERE learner_id = $1`, [amahle.learner_id]);
    await pool.query(`UPDATE learners SET left_at = NOW() - INTERVAL '11 years' WHERE learner_id = $1`, [amahle.learner_id]);
    expect(await anonymiseLearners([amahle.learner_id])).toBe(1);
    const { rows } = await pool.query('SELECT comment FROM term_report_comments WHERE learner_id = $1', [amahle.learner_id]);
    expect(rows[0].comment).toBeNull();
  });
});

describe('reading export and platform counts', () => {
  it('exports the class as CSV and counts assessments without learner names', async () => {
    await record(amahle, [LETTERS_34]);
    const csv = await request(app).get('/api/school-admin/literacy/export?year=2026&term=2').set(authHeader(admin));
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain('Amahle');
    expect(csv.text).toContain('Letter sounds');

    const summary = await request(app).get('/api/super-admin/literacy/summary?year=2026&term=2').set(authHeader(await createUser({ role: 'super_admin' })));
    expect(summary.body.data.summary.assessments).toBe(1);
    expect(summary.body.data.summary.learners_assessed).toBe(1);
    expect(JSON.stringify(summary.body)).not.toContain('Amahle');
  });
});
