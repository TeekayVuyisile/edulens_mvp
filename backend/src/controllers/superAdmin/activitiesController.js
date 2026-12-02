import { LearningActivity } from '../../models/Pathway.js';
import { notFound, onDuplicate, onInUse } from '../../utils/httpError.js';
import { created, ok } from '../../utils/respond.js';

// The learning activity library (migration 016) is platform content, managed by the
// super admin like literacy forms. Teachers' pathways point at activities, so one in
// use can't be deleted; archive it to stop it being suggested.

const DUPLICATE = 'An activity with this title already exists in this language';

const findOr404 = async (activityId) => {
  const activity = await LearningActivity.find(activityId);
  if (!activity) throw notFound('Activity not found');
  return activity;
};

/** The fields a request may set, trimmed; optional text left empty becomes null. */
const fieldsFrom = (body) => {
  const text = (value) => (value === undefined ? undefined : value?.trim() || null);
  return {
    language: body.language,
    skill: body.skill,
    stage: body.stage,
    grades: body.grades && [...new Set(body.grades)],
    title: body.title?.trim(),
    summary: body.summary?.trim(),
    minutes: body.minutes,
    grouping: body.grouping,
    materials: text(body.materials),
    steps: body.steps?.map((s) => s.trim()).filter(Boolean),
    home_tip: text(body.home_tip),
    source: text(body.source),
    licence: text(body.licence),
  };
};

// GET /api/super-admin/literacy/activities?language=&skill=&grade=&status=
export const listActivities = async (req, res) => {
  const { language, skill, grade, status } = req.query;
  ok(res, { activities: await LearningActivity.list({ language, skill, grade, status }) });
};

// GET /api/super-admin/literacy/activities/:activityId
export const getActivity = async (req, res) => {
  ok(res, { activity: await findOr404(req.params.activityId) });
};

// POST /api/super-admin/literacy/activities
export const createActivity = async (req, res) => {
  const id = await onDuplicate(LearningActivity.create(fieldsFrom(req.body), req.user.userId), DUPLICATE);
  created(res, { activity: await LearningActivity.find(id) }, 'Activity added');
};

// PUT /api/super-admin/literacy/activities/:activityId
export const updateActivity = async (req, res) => {
  const activity = await findOr404(req.params.activityId);
  await onDuplicate(LearningActivity.update(activity.activity_id, fieldsFrom(req.body)), DUPLICATE);
  ok(res, { activity: await LearningActivity.find(activity.activity_id) }, 'Activity saved');
};

// PATCH /api/super-admin/literacy/activities/:activityId/status { status: active | archived }
export const setActivityStatus = async (req, res) => {
  const activity = await findOr404(req.params.activityId);
  await LearningActivity.setStatus(activity.activity_id, req.body.status);
  ok(res, { activity: await LearningActivity.find(activity.activity_id) }, req.body.status === 'archived' ? 'Activity archived' : 'Activity restored');
};

// DELETE /api/super-admin/literacy/activities/:activityId
export const deleteActivity = async (req, res) => {
  const activity = await findOr404(req.params.activityId);
  await onInUse(
    LearningActivity.remove(activity.activity_id),
    'Learners’ pathways use this activity, so it can’t be deleted. Archive it instead.'
  );
  ok(res, undefined, 'Activity deleted');
};
