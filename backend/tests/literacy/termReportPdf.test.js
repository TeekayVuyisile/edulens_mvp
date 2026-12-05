import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import pool from '../../src/config/database.js';
import { renderTermReport, tidy } from '../../src/services/termReportPdf.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createClass, createLearner, createUser } from '../helpers/factories.js';

// The printable term report: letterhead, learner details, tables, pages.
const pdfText = (body) => body.toString('latin1')
  .replace(/<([0-9a-fA-F]+)>/g, (_, hex) => Buffer.from(hex, 'hex').toString('latin1'))
  .replace(/-?\d+(?:\.\d+)?/g, '')
  .replace(/\s+/g, '');
const pageCount = (body) => (body.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

const REPORT = {
  school_name: 'Sunflower Primary',
  school: { contact_phone: '053 832 1100', contact_email: 'office@sunflower.example', city: 'Kimberley', province: 'Northern Cape' },
  year: 2026,
  term: 3,
  learner: { learner_id: 'x', first_name: 'Amahle', last_name: 'Dlamini' },
  admission_number: 'SP-017',
  class_teacher: 'Thandi Nkosi',
  class_name: 'Grade 1A',
  grade_level: '1',
  subjects: [
    { subject_name: 'Mathematics', average: 61.3, assessments: 5, caps_level: 5 },
    { subject_name: 'Life Skills', average: 37, assessments: 3, caps_level: 2 },
  ],
  reading: [{ subtask: 'letter_sounds', label: 'Letter sounds', score: 34, previous_score: 21, level: 'urgent', provisional: true }],
  provisional: true,
  pathway: { done: 4, total: 7, focus: ['Sound out three-letter words'] },
  comment: 'Amahle has grown in confidence this term.',
};

describe('term report layout', () => {
  it('a usual report is one page with the school, learner, levels in words and signatures', async () => {
    const pdf = await renderTermReport(REPORT, 'staff', { now: new Date('2026-12-04T10:00:00+02:00') });
    const text = pdfText(pdf);
    expect(pageCount(pdf)).toBe(1);
    for (const words of [
      'SunflowerPrimary', 'Kimberley,NorthernCape', 'STAFFCOPY', 'AmahleDlamini', 'ThandiNkosi', 'SP',
      'Mathematics', 'Substantial', 'Elementary', 'perminute', 'Needsurgentsupport*', 'Provisionalbenchmark',
      'Learningpathway', 'activitiesdone', "Teacher'scomment", 'Classteachersignature', 'Parentorguardiansignature',
      'IssuedDecember', 'Pageof',
    ]) {
      expect(text).toContain(words);
    }
  });

  it('the parent copy has no staff tag, pathway or at-risk words', async () => {
    const parent = {
      ...REPORT,
      reading: [{ subtask: 'letter_sounds', label: 'Letter sounds', score: 34, previous_score: 21, level: 'extra_help' }],
      provisional: undefined,
      pathway: undefined,
      levels_pending: true,
    };
    const text = pdfText(await renderTermReport(parent, 'parent'));
    expect(text).toContain('Gettingextrahelp');
    expect(text).toContain('withoutalevel');
    expect(text).not.toMatch(/STAFFCOPY|Staffcopy|Learningpathway|urgent|Needssupport|Provisional/);
  });

  it('a long report runs onto more pages with a running head and page numbers', async () => {
    const long = {
      ...REPORT,
      subjects: Array.from({ length: 14 }, (_, i) => ({ subject_name: `Subject ${i + 1}`, average: 30 + i * 5, assessments: 2, caps_level: 3 })),
      comment: 'A long comment. '.repeat(80),
    };
    const pdf = await renderTermReport(long, 'staff');
    const text = pdfText(pdf);
    expect(pageCount(pdf)).toBeGreaterThan(1);
    expect(text).toContain('Termreport·'); // the running head on later pages
    expect(text).toContain('Classteachersignature');
  });

  it('draws names in any South African language, falling back to plain letters only where the font must', () => {
    expect(tidy('Zoë Müller-Ndlovu “Thabo” – café')).toBe('Zoë Müller-Ndlovu “Thabo” – café');
    expect(tidy('Muṱhuphei Ṋemaḓuṋe')).toBe('Muthuphei Nemadune');
    expect(tidy('Lerato 😊')).toBe('Lerato ');
  });
});

describe('term report details', () => {
  beforeEach(resetDb);

  it('include the school contact, admission number and class teacher', async () => {
    const teacher = await createUser({ role: 'teacher', first_name: 'Thandi', last_name: 'Nkosi' });
    const klass = await createClass({ school_id: teacher.school_id });
    await assignTeacher(teacher, klass);
    await pool.query("UPDATE schools SET city = 'Kimberley', contact_phone = '053 832 1100' WHERE school_id = $1", [teacher.school_id]);
    const learner = await createLearner({ klass, admission_number: 'SP-017' });

    const res = await request(app).get(`/api/teacher/learners/${learner.learner_id}/term-report?year=${klass.academic_year}&term=1`).set(authHeader(teacher));
    expect(res.status).toBe(200);
    expect(res.body.data.report).toMatchObject({
      admission_number: 'SP-017',
      class_teacher: 'Thandi Nkosi',
      school: { city: 'Kimberley', contact_phone: '053 832 1100' },
    });

    const pdf = await request(app).get(`/api/teacher/learners/${learner.learner_id}/term-report.pdf?year=${klass.academic_year}&term=1`).set(authHeader(teacher)).buffer(true);
    expect(pdf.status).toBe(200);
    expect(pdfText(pdf.body)).toContain('ThandiNkosi');
  });
});
