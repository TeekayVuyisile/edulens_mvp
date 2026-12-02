import ClassModel from '../../models/Class.js';
import { LearningActivity, LearningPathway } from '../../models/Pathway.js';
import ReadingGroup from '../../models/ReadingGroup.js';
import { withTransaction } from '../../db/transaction.js';
import { pathwayView, planFor } from '../../services/pathways.js';
import { badRequest, conflict, notFound } from '../../utils/httpError.js';
import { created, ok } from '../../utils/respond.js';
import { findClassForTeacher, findLearnerForTeacher, requireActiveClass } from './scope.js';

// Learning pathways (migration 016): an ordered list of activities for each learner,
// planned from their reading profile (services/literacy/pathways.js). Any teacher of
// the learner's class can start, follow and re-plan it while the class is active.

const NO_PLAN = 'There is nothing to plan yet: assess this learner’s reading first.';

/** The learner (currently in one of the teacher's classes) and that class. */
const learnerAndClass = async (learnerId, user) => {
  const learner = await findLearnerForTeacher(learnerId, user);
  const klass = await findClassForTeacher(learner.current_class_id, user.userId);
  return { learner, klass };
};

/** An open or closed pathway in a class the teacher teaches, and that class. */
const findPathwayForTeacher = async (pathwayId, user) => {
  const pathway = await LearningPathway.find(pathwayId);
  if (!pathway || pathway.school_id !== user.schoolId) throw notFound('Pathway not found');
  const klass = await ClassModel.findForTeacher(pathway.class_id, user.userId);
  if (!klass) throw notFound('Pathway not found');
  return { pathway, klass };
};

const requireOpen = (pathway) => {
  if (pathway.status !== 'open') throw badRequest('This pathway is closed');
  return pathway;
};

// GET /api/teacher/learners/:learnerId/pathway
export const getPathway = async (req, res) => {
  const { learner, klass } = await learnerAndClass(req.params.learnerId, req.user);
  ok(res, await pathwayView(learner.learner_id, klass, { user: req.user, withPlan: klass.is_active }));
};

// POST /api/teacher/learners/:learnerId/pathway { id? } — start one from the plan
export const startPathway = async (req, res) => {
  const { user } = req;
  const { learner, klass } = await learnerAndClass(req.params.learnerId, user);
  const { id } = req.body;
  if (id) {
    const existing = await LearningPathway.find(id);
    if (existing) {
      if (existing.learner_id !== learner.learner_id || existing.school_id !== user.schoolId) throw notFound('Pathway not found');
      return ok(res, await pathwayView(learner.learner_id, klass, { user }), 'Already started');
    }
  }
  requireActiveClass(klass);
  if (await LearningPathway.openFor(learner.learner_id, klass.class_id)) {
    return ok(res, await pathwayView(learner.learner_id, klass, { user }), 'This learner already has a pathway');
  }

  const plan = await planFor(learner.learner_id, klass, { user });
  if (plan.steps.length === 0) throw badRequest(NO_PLAN);
  await withTransaction((client) =>
    LearningPathway.create(
      { id, schoolId: user.schoolId, learnerId: learner.learner_id, classId: klass.class_id, basedOn: plan.basedOn, createdBy: user.userId },
      plan.steps,
      client
    )
  );
  created(res, await pathwayView(learner.learner_id, klass, { user }), 'Pathway started');
};

// POST /api/teacher/pathways/:pathwayId/replan — after a newer assessment: finished steps stay, the rest are planned again
export const replanPathway = async (req, res) => {
  const { user } = req;
  const { pathway, klass } = await findPathwayForTeacher(req.params.pathwayId, user);
  requireActiveClass(klass);
  requireOpen(pathway);
  const plan = await planFor(pathway.learner_id, klass, { user, pathway });
  await withTransaction((client) => LearningPathway.replan(pathway.pathway_id, plan.steps, plan.basedOn, client));
  ok(res, await pathwayView(pathway.learner_id, klass, { user }), plan.steps.length ? 'Pathway updated' : 'Pathway updated: every skill is on track');
};

// PUT /api/teacher/pathways/:pathwayId/steps/:stepId { status?, note? }
export const updateStep = async (req, res) => {
  const { pathway, klass } = await findPathwayForTeacher(req.params.pathwayId, req.user);
  requireActiveClass(klass);
  requireOpen(pathway);
  const step = await LearningPathway.findStep(pathway.pathway_id, req.params.stepId);
  if (!step) throw notFound('Step not found');
  const note = req.body.note === undefined ? undefined : req.body.note?.trim() || null;
  await LearningPathway.setStep(step.step_id, { status: req.body.status, note }, req.user.userId);
  ok(res, { pathway: await LearningPathway.find(pathway.pathway_id) }, 'Saved');
};

// POST /api/teacher/pathways/:pathwayId/steps { activity_id } — add an activity from the library
export const addStep = async (req, res) => {
  const { pathway, klass } = await findPathwayForTeacher(req.params.pathwayId, req.user);
  requireActiveClass(klass);
  requireOpen(pathway);
  const activity = await LearningActivity.find(req.body.activity_id);
  if (!activity || activity.status !== 'active') throw notFound('Activity not found');
  if (pathway.steps.some((s) => s.activity_id === activity.activity_id)) throw conflict('This activity is already on the pathway');
  await LearningPathway.addSteps(pathway.pathway_id, [{ activity_id: activity.activity_id, skill: activity.skill, reason: 'teacher' }]);
  created(res, { pathway: await LearningPathway.find(pathway.pathway_id) }, 'Activity added');
};

// POST /api/teacher/pathways/:pathwayId/close — finish with it; a new one can be started
export const closePathway = async (req, res) => {
  const { pathway, klass } = await findPathwayForTeacher(req.params.pathwayId, req.user);
  requireActiveClass(klass);
  requireOpen(pathway);
  await LearningPathway.close(pathway.pathway_id);
  ok(res, undefined, 'Pathway closed');
};

// GET /api/teacher/classes/:classId/pathways — progress and next step per learner with an open pathway
export const classPathways = async (req, res) => {
  const klass = await findClassForTeacher(req.params.classId, req.user.userId);
  ok(res, { pathways: await LearningPathway.classSummary(klass.class_id) });
};

// POST /api/teacher/classes/:classId/pathways { learner_ids } — start pathways for several
// learners (a reading group). Learners who already have one, or have nothing to plan, are skipped.
export const startClassPathways = async (req, res) => {
  const { user } = req;
  const klass = requireActiveClass(await findClassForTeacher(req.params.classId, user.userId));
  const current = new Set((await ClassModel.learners(klass.class_id)).map((l) => l.learner_id));
  const learnerIds = [...new Set(req.body.learner_ids)];
  if (learnerIds.some((id) => !current.has(id))) {
    throw badRequest('Some of these learners aren’t in this class', { errors: [{ path: 'learner_ids', msg: 'Choose learners from this class' }] });
  }

  let started = 0;
  const skipped = [];
  for (const learnerId of learnerIds) {
    if (await LearningPathway.openFor(learnerId, klass.class_id)) {
      skipped.push({ learner_id: learnerId, reason: 'has_pathway' });
      continue;
    }
    const plan = await planFor(learnerId, klass, { user });
    if (plan.steps.length === 0) {
      skipped.push({ learner_id: learnerId, reason: 'not_assessed' });
      continue;
    }
    await withTransaction((client) =>
      LearningPathway.create(
        { schoolId: user.schoolId, learnerId, classId: klass.class_id, basedOn: plan.basedOn, createdBy: user.userId },
        plan.steps,
        client
      )
    );
    started += 1;
  }
  ok(res, { started, skipped, pathways: await LearningPathway.classSummary(klass.class_id) },
    started ? `${started} pathway${started === 1 ? '' : 's'} started` : 'No new pathways to start');
};

// POST /api/teacher/reading-groups/:groupId/activities/:activityId/done — the group did an activity together
export const groupActivityDone = async (req, res) => {
  const { user } = req;
  const group = await ReadingGroup.find(req.params.groupId);
  if (!group || group.school_id !== user.schoolId) throw notFound('Group not found');
  const klass = requireActiveClass(await findClassForTeacher(group.class_id, user.userId));
  const updated = await LearningPathway.markDoneFor(
    klass.class_id,
    group.members.map((m) => m.learner_id),
    req.params.activityId,
    user.userId
  );
  ok(res, { updated, pathways: await LearningPathway.classSummary(klass.class_id) },
    updated ? `Marked done for ${updated} learner${updated === 1 ? '' : 's'}` : 'Nobody in this group had this activity to do');
};

// GET /api/teacher/activities?skill=&grade=&language= — the library (active activities)
export const listActivities = async (req, res) => {
  const { skill, grade, language } = req.query;
  ok(res, { activities: await LearningActivity.list({ skill, grade, language, status: 'active' }) });
};

// GET /api/teacher/activities/:activityId
export const getActivity = async (req, res) => {
  const activity = await LearningActivity.find(req.params.activityId);
  if (!activity) throw notFound('Activity not found');
  ok(res, { activity });
};
