import ClassModel from '../../models/Class.js';
import { LiteracyAssessment, LiteracyForm } from '../../models/Literacy.js';
import ReadingGroup from '../../models/ReadingGroup.js';
import { withTransaction } from '../../db/transaction.js';
import { scoreSitting, termOn } from '../../services/literacy/subtasks.js';
import { badRequest, notFound } from '../../utils/httpError.js';
import { levelCounts } from '../../services/literacy/profile.js';
import { created, ok, pageParams } from '../../utils/respond.js';
import { findClassForTeacher, findLearnerForTeacher, requireActiveClass } from './scope.js';

// Teachers read published literacy forms and record learners' results.
// The device may choose a sitting's id, so a result sent twice is stored once
// (docs/conventions.md). Scores are worked out here from the raw responses.

const pagination = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

// GET /api/teacher/literacy/forms?language=&grade=
export const listForms = async (req, res) => {
  const forms = await LiteracyForm.list({ language: req.query.language, grade: req.query.grade, status: 'published' });
  ok(res, { forms });
};

// GET /api/teacher/literacy/forms/:formId (published, or archived for reading old results)
export const getForm = async (req, res) => {
  const form = await LiteracyForm.find(req.params.formId);
  if (!form || form.status === 'draft') throw notFound('Form not found');
  ok(res, { form });
};

const findSittingOr404 = async (user, id) => {
  const sitting = await LiteracyAssessment.findFor(user, id);
  if (!sitting) throw notFound('Result not found');
  return sitting;
};

// POST /api/teacher/literacy/assessments
//   { id?, learner_id, form_id, recorded_at?, term?, notes?, results: [{ subtask, ... }] }
export const createSitting = async (req, res) => {
  const { user } = req;
  const { id, learner_id: learnerId, form_id: formId, notes, results } = req.body;

  if (id) {
    const existing = await LiteracyAssessment.findRaw(id);
    if (existing) {
      if (existing.assessor_id !== user.userId || existing.school_id !== user.schoolId) throw notFound('Result not found');
      return ok(res, { assessment: await findSittingOr404(user, id) }, 'Already saved');
    }
  }

  const learner = await findLearnerForTeacher(learnerId, user);
  const klass = requireActiveClass(await findClassForTeacher(learner.current_class_id, user.userId));

  const form = await LiteracyForm.find(formId);
  if (!form || form.status === 'draft') throw notFound('Form not found');
  if (form.status !== 'published') throw badRequest('This form has been archived; choose another one');

  const scored = scoreSitting(form.subtasks, results);
  const recordedAt = req.body.recorded_at ? new Date(req.body.recorded_at) : new Date();
  if (recordedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw badRequest('The time recorded is in the future; check the device’s clock', {
      errors: [{ path: 'recorded_at', msg: 'Can’t be in the future' }],
    });
  }

  const { id: sittingId } = await withTransaction((client) =>
    LiteracyAssessment.create(
      {
        id,
        schoolId: user.schoolId,
        learnerId,
        classId: klass.class_id,
        gradeLevel: klass.grade_level,
        formId,
        language: form.language,
        assessorId: user.userId,
        academicYear: klass.academic_year,
        term: req.body.term ? Number(req.body.term) : termOn(recordedAt),
        notes: notes?.trim() || null,
        recordedAt,
      },
      scored,
      client
    )
  );

  created(res, { assessment: await findSittingOr404(user, sittingId) }, 'Result saved');
};

// GET /api/teacher/literacy/assessments?class_id=|learner_id=&year=&term=
export const listSittings = async (req, res) => {
  const { user } = req;
  const { class_id: classId, learner_id: learnerId } = req.query;
  if (classId) await findClassForTeacher(classId, user.userId);
  if (learnerId) await findLearnerForTeacher(learnerId, user);

  const { page, limit } = pageParams(req.query, { defaultLimit: 50, maxLimit: 200 });
  const { sittings, total } = await LiteracyAssessment.listFor(user, {
    classId,
    learnerId,
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    page,
    limit,
  });
  ok(res, { assessments: sittings, pagination: pagination(page, limit, total) });
};

// GET /api/teacher/literacy/assessments/:literacyAssessmentId
export const getSitting = async (req, res) => {
  ok(res, { assessment: await findSittingOr404(req.user, req.params.literacyAssessmentId) });
};

// GET /api/teacher/literacy/profiles?class_id= — each current learner's profile for the class's year
export const classProfiles = async (req, res) => {
  const klass = await findClassForTeacher(req.query.class_id, req.user.userId);
  const learners = await ClassModel.learners(klass.class_id);
  const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { user: req.user, year: klass.academic_year });
  ok(res, { year: klass.academic_year, profiles, counts: levelCounts(profiles) });
};

// GET /api/teacher/literacy/learners/:learnerId/profile
export const learnerProfile = async (req, res) => {
  const learner = await findLearnerForTeacher(req.params.learnerId, req.user);
  const [[profile], group] = await Promise.all([
    LiteracyAssessment.profiles([learner.learner_id], { user: req.user }),
    ReadingGroup.forLearner(learner.learner_id),
  ]);
  ok(res, { profile, group: group ?? null });
};

// DELETE /api/teacher/literacy/assessments/:literacyAssessmentId
// Only the teacher who recorded it, while the class is still active (for mistakes,
// such as assessing with the wrong learner selected).
export const deleteSitting = async (req, res) => {
  const sitting = await findSittingOr404(req.user, req.params.literacyAssessmentId);
  if (sitting.assessor_id !== req.user.userId) throw badRequest('Only the teacher who recorded this result can delete it');
  const klass = sitting.class_id ? await ClassModel.findForTeacher(sitting.class_id, req.user.userId) : null;
  if (!klass) throw badRequest('This result was recorded in a class you no longer teach, so it can’t be deleted');
  requireActiveClass(klass);
  await LiteracyAssessment.remove(sitting.literacy_assessment_id);
  ok(res, undefined, 'Result deleted');
};
