import pool from '../../config/database.js';
import Consent from '../../models/Consent.js';
import { CURRENT_STATUSES } from '../../models/Learner.js';
import { CONSENT_PURPOSES, PRIVACY_NOTICE_VERSION, retentionYears } from '../../services/privacy.js';
import { notFound } from '../../utils/httpError.js';
import { ok } from '../../utils/respond.js';

// /api/parent/consents: a parent's own answers about each of their children.

const childrenOf = async (guardianId) => {
  const { rows } = await pool.query(
    `SELECT l.learner_id, l.first_name, l.last_name, l.academic_status,
            s.school_name, s.information_officer_name, s.information_officer_email, s.information_officer_phone,
            s.contact_email AS school_email, s.contact_phone AS school_phone
     FROM guardian_links gl
     JOIN learners l ON l.learner_id = gl.learner_id
     JOIN schools s ON s.school_id = l.school_id AND s.is_active
     WHERE gl.guardian_id = $1 AND l.academic_status = ANY($2)
     ORDER BY l.first_name`,
    [guardianId, CURRENT_STATUSES]
  );
  return rows;
};

/** A child with this parent's answers; `needs_answer` when any purpose is unanswered or from an older notice. */
const withAnswers = async (guardianId, child) => {
  const answers = await Consent.answersBy(guardianId, child.learner_id);
  const needsAnswer = CONSENT_PURPOSES.some((p) => !answers[p] || answers[p].notice_version !== PRIVACY_NOTICE_VERSION);
  return {
    ...child,
    answers: Object.fromEntries(
      CONSENT_PURPOSES.map((p) => [p, answers[p] ? { granted: answers[p].granted, answered_at: answers[p].created_at, method: answers[p].method } : null])
    ),
    needs_answer: needsAnswer,
  };
};

// GET /api/parent/consents
export const listConsents = async (req, res) => {
  const children = await childrenOf(req.user.userId);
  ok(res, {
    notice_version: PRIVACY_NOTICE_VERSION,
    retention_years: retentionYears(),
    children: await Promise.all(children.map((c) => withAnswers(req.user.userId, c))),
  });
};

// PUT /api/parent/consents/:learnerId { data_processing, messaging, ai_materials } (all booleans)
// Stores an answer for each purpose that is new or changed (or was given under an older notice).
export const saveConsents = async (req, res) => {
  const child = (await childrenOf(req.user.userId)).find((c) => c.learner_id === req.params.learnerId);
  if (!child) throw notFound('Child not found');

  const current = await Consent.answersBy(req.user.userId, child.learner_id);
  const changes = CONSENT_PURPOSES.filter(
    (p) => !current[p] || current[p].granted !== req.body[p] || current[p].notice_version !== PRIVACY_NOTICE_VERSION
  ).map((purpose) => ({
    learnerId: child.learner_id,
    purpose,
    granted: req.body[purpose],
    guardianId: req.user.userId,
    method: 'parent_portal',
    recordedBy: req.user.userId,
  }));
  if (changes.length === 0) {
    return ok(res, { child: await withAnswers(req.user.userId, child) }, `Your choices for ${child.first_name} are up to date`);
  }

  await Consent.record(changes);
  ok(res, { child: await withAnswers(req.user.userId, child) }, `Your choices for ${child.first_name} were saved`);
};
