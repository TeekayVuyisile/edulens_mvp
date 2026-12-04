import pool from '../../config/database.js';
import Consent from '../../models/Consent.js';
import Learner, { CURRENT_STATUSES } from '../../models/Learner.js';
import { LiteracyAssessment } from '../../models/Literacy.js';
import ReadingGroup from '../../models/ReadingGroup.js';
import { LearningPathway } from '../../models/Pathway.js';
import Phonics from '../../models/Phonics.js';
import { PRIVACY_NOTICE_VERSION, retentionYears } from '../../services/privacy.js';
import { anonymiseLearners, dueForAnonymisation } from '../../services/retention.js';
import { badRequest } from '../../utils/httpError.js';
import { ok } from '../../utils/respond.js';
import { findLearnerOr404 } from './scope.js';

// /api/school-admin/privacy and the privacy tools on a learner's record.

const informationOfficer = async (schoolId) => {
  const { rows } = await pool.query(
    `SELECT information_officer_name AS name, information_officer_email AS email, information_officer_phone AS phone
     FROM schools WHERE school_id = $1`,
    [schoolId]
  );
  return rows[0];
};

// GET /api/school-admin/privacy
export const getPrivacy = async (req, res) => {
  const schoolId = req.user.schoolId;
  const [officer, due, consents] = await Promise.all([
    informationOfficer(schoolId),
    dueForAnonymisation({ schoolId }),
    Consent.schoolSummary(schoolId, CURRENT_STATUSES),
  ]);
  ok(res, {
    information_officer: officer,
    notice_version: PRIVACY_NOTICE_VERSION,
    retention_years: retentionYears(),
    due_for_anonymisation: due,
    consents,
  });
};

// PUT /api/school-admin/privacy/information-officer { name, email, phone? }
export const updateInformationOfficer = async (req, res) => {
  await pool.query(
    `UPDATE schools SET information_officer_name = $2, information_officer_email = $3, information_officer_phone = $4,
       updated_at = CURRENT_TIMESTAMP
     WHERE school_id = $1`,
    [req.user.schoolId, req.body.name, req.body.email, req.body.phone || null]
  );
  ok(res, { information_officer: await informationOfficer(req.user.schoolId) }, 'Information Officer saved');
};

// POST /api/school-admin/privacy/anonymise { learner_ids }
// Only records at this school whose retention period has passed are touched.
export const anonymise = async (req, res) => {
  const due = await dueForAnonymisation({ schoolId: req.user.schoolId });
  const allowed = new Set(due.map((l) => l.learner_id));
  const ids = req.body.learner_ids.filter((id) => allowed.has(id));
  if (ids.length === 0) throw badRequest('None of these records are due to be anonymised');
  const count = await anonymiseLearners(ids);
  ok(res, { anonymised: count }, `${count} record${count === 1 ? ' was' : 's were'} anonymised`);
};

// GET /api/school-admin/learners/:learnerId/consents
export const learnerConsents = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  const [summary, history] = await Promise.all([Consent.summary(learner.learner_id), Consent.history(learner.learner_id)]);
  ok(res, { consents: summary, history });
};

// POST /api/school-admin/learners/:learnerId/consents { purpose, granted, guardian_id?, note? }
// Records an answer from a signed paper form.
export const recordPaperConsent = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  if (learner.anonymised_at) throw badRequest('This record has been anonymised');
  const { purpose, granted, guardian_id: guardianId, note } = req.body;

  if (purpose === 'messaging' && !guardianId) {
    throw badRequest('Choose the parent', { errors: [{ path: 'guardian_id', msg: 'Messages are turned on or off for one parent' }] });
  }
  if (guardianId) {
    const { rows } = await pool.query('SELECT 1 FROM guardian_links WHERE guardian_id = $1 AND learner_id = $2', [
      guardianId,
      learner.learner_id,
    ]);
    if (!rows[0]) {
      throw badRequest('This parent isn’t linked to the learner', { errors: [{ path: 'guardian_id', msg: 'Choose one of the learner’s parents' }] });
    }
  }

  await Consent.record([
    { learnerId: learner.learner_id, purpose, granted, guardianId, method: 'paper_form', recordedBy: req.user.userId, note },
  ]);
  ok(res, { consents: await Consent.summary(learner.learner_id), history: await Consent.history(learner.learner_id) }, 'Consent recorded');
};

// GET /api/school-admin/learners/:learnerId/export
// Everything Edulens holds about a learner, for a POPIA access request.
export const exportLearner = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  const id = learner.learner_id;
  const [history, marks, literacy, readingGroups, pathways, worksheetAttempts, termReports, guardians, consents, conversations, school] = await Promise.all([
    Learner.history(id),
    Learner.marks(id),
    LiteracyAssessment.forLearnerExport(id),
    ReadingGroup.forLearnerExport(id),
    LearningPathway.forLearnerExport(id),
    pool.query(
      `SELECT w.worksheet_title, w.level, s.concept, a.marks_obtained, a.total_marks, a.answers, a.recorded_at
       FROM worksheet_attempts a
       JOIN worksheet_library w ON w.worksheet_id = a.worksheet_id
       LEFT JOIN worksheet_sets s ON s.set_id = w.set_id
       WHERE a.learner_id = $1
       ORDER BY a.recorded_at`,
      [id]
    ),
    pool.query(
      `SELECT academic_year, term, comment, updated_at FROM term_report_comments WHERE learner_id = $1 ORDER BY academic_year, term`,
      [id]
    ),
    pool.query(
      `SELECT u.first_name, u.last_name, u.email, u.phone, gl.relationship, gl.created_at AS linked_at
       FROM guardian_links gl JOIN users u ON u.user_id = gl.guardian_id WHERE gl.learner_id = $1`,
      [id]
    ),
    Consent.history(id),
    pool.query(
      `SELECT cv.conversation_id, g.first_name || ' ' || g.last_name AS parent, cv.created_at,
              COALESCE(json_agg(json_build_object(
                'sent_at', m.created_at, 'from', u.first_name || ' ' || u.last_name, 'role', u.role,
                'message', COALESCE(m.body, '(deleted)'), 'edited_at', m.edited_at)
                ORDER BY m.created_at) FILTER (WHERE m.message_id IS NOT NULL), '[]') AS messages
       FROM conversations cv
       JOIN users g ON g.user_id = cv.guardian_id
       LEFT JOIN messages m ON m.conversation_id = cv.conversation_id
       LEFT JOIN users u ON u.user_id = m.sender_id
       WHERE cv.learner_id = $1
       GROUP BY cv.conversation_id, g.first_name, g.last_name`,
      [id]
    ),
    pool.query('SELECT school_name FROM schools WHERE school_id = $1', [req.user.schoolId]),
  ]);

  const data = {
    exported_at: new Date().toISOString(),
    exported_by_school: school.rows[0].school_name,
    learner,
    class_history: history,
    marks,
    literacy_assessments: literacy,
    reading_groups: readingGroups,
    learning_pathways: pathways,
    worksheet_attempts: worksheetAttempts.rows,
    term_report_comments: termReports.rows,
    phonics_practice: await Phonics.forExport(id),
    parents: guardians.rows,
    consents,
    conversations: conversations.rows,
  };
  const name = `${learner.first_name}-${learner.last_name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  res.setHeader('Content-Disposition', `attachment; filename="learner-data-${name}.json"`);
  res.json({ status: 'success', data });
};
