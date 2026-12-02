import ClassModel from '../../models/Class.js';
import { LiteracyAssessment, LiteracyForm } from '../../models/Literacy.js';
import ReadingGroup from '../../models/ReadingGroup.js';
import { levelCounts } from '../../services/literacy/profile.js';
import { classGroupsView } from '../../services/readingGroups.js';
import { pathwayView } from '../../services/pathways.js';
import { notFound } from '../../utils/httpError.js';
import { ok, pageParams } from '../../utils/respond.js';
import { findClassOr404, findLearnerOr404 } from './scope.js';

// School admins read every literacy result and profile at their school. Recording
// results is the teachers' job (teacher/literacyController.js).

const pagination = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

// GET /api/school-admin/literacy/assessments?class_id=&learner_id=&year=&term=&page=&limit=
export const listSittings = async (req, res) => {
  const { page, limit } = pageParams(req.query, { defaultLimit: 50, maxLimit: 200 });
  const { sittings, total } = await LiteracyAssessment.listFor(req.user, {
    classId: req.query.class_id,
    learnerId: req.query.learner_id,
    year: req.query.year ? Number(req.query.year) : undefined,
    term: req.query.term ? Number(req.query.term) : undefined,
    page,
    limit,
  });
  ok(res, { assessments: sittings, pagination: pagination(page, limit, total) });
};

// GET /api/school-admin/literacy/assessments/:literacyAssessmentId
export const getSitting = async (req, res) => {
  const sitting = await LiteracyAssessment.findFor(req.user, req.params.literacyAssessmentId);
  if (!sitting) throw notFound('Result not found');
  ok(res, { assessment: sitting });
};

// GET /api/school-admin/literacy/forms/:formId — a form's content, to show the marks behind a result
export const getForm = async (req, res) => {
  const form = await LiteracyForm.find(req.params.formId);
  if (!form || form.status === 'draft') throw notFound('Form not found');
  ok(res, { form });
};

// GET /api/school-admin/literacy/profiles?class_id= — each current learner's profile for the class's year
export const classProfiles = async (req, res) => {
  const klass = await findClassOr404(req.query.class_id, req.user.schoolId);
  const learners = await ClassModel.learners(klass.class_id);
  const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { user: req.user, year: klass.academic_year });
  ok(res, { year: klass.academic_year, profiles, counts: levelCounts(profiles) });
};

// GET /api/school-admin/literacy/learners/:learnerId/profile
export const learnerProfile = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  const [[profile], group] = await Promise.all([
    LiteracyAssessment.profiles([learner.learner_id], { user: req.user }),
    ReadingGroup.forLearner(learner.learner_id),
  ]);
  ok(res, { profile, group: group ?? null });
};

// GET /api/school-admin/learners/:learnerId/pathway — the learner's open pathway in their current class, read only
export const learnerPathway = async (req, res) => {
  const learner = await findLearnerOr404(req.params.learnerId, req.user.schoolId);
  if (!learner.current_class_id) return ok(res, { pathway: null, stale: false, plan: null });
  const klass = await findClassOr404(learner.current_class_id, req.user.schoolId);
  ok(res, await pathwayView(learner.learner_id, klass, { user: req.user, withPlan: false }));
};

// GET /api/school-admin/classes/:classId/reading-groups — the teachers' reading groups, read only
export const classGroups = async (req, res) => {
  const klass = await findClassOr404(req.params.classId, req.user.schoolId);
  ok(res, await classGroupsView(klass, req.user));
};
