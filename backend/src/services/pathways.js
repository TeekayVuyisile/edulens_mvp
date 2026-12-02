import { LiteracyAssessment } from '../models/Literacy.js';
import { LearningActivity, LearningPathway } from '../models/Pathway.js';
import { planSteps, stepSkills, targetSkills } from './literacy/pathways.js';

// Glue between the literacy profile, the activity library and a learner's pathway,
// shared by the teacher and school admin screens and the demo seed.

const languageOf = (klass) => klass.language_of_teaching ?? 'English';

/**
 * What a learner's pathway would be if planned now: the profile it is based on, the
 * skills chosen and the steps. `pathway` (optional) is the open one, whose activities
 * aren't suggested again.
 */
export const planFor = async (learnerId, klass, { user, pathway } = {}) => {
  const [[profile], activities, done] = await Promise.all([
    LiteracyAssessment.profiles([learnerId], { user, year: klass.academic_year }),
    LearningActivity.list({ status: 'active', language: languageOf(klass) }),
    LearningPathway.doneActivityIds(learnerId),
  ]);
  const exclude = new Set([...done, ...(pathway?.steps ?? []).filter((s) => s.status !== 'todo').map((s) => s.activity_id)]);
  const steps = planSteps(profile, activities, { grade: klass.grade_level, language: languageOf(klass), exclude });
  return {
    profile,
    basedOn: profile.latest?.literacy_assessment_id ?? null,
    skills: steps.length ? stepSkills(steps) : targetSkills(profile),
    steps,
  };
};

/**
 * A learner's pathway screen: the open pathway (or null), whether a newer reading
 * assessment exists than the one it was planned from, and the plan (as a preview
 * before starting, or for re-planning when stale).
 */
export const pathwayView = async (learnerId, klass, { user, withPlan = true } = {}) => {
  const pathway = (await LearningPathway.openFor(learnerId, klass.class_id)) ?? null;
  const plan = withPlan || pathway ? await planFor(learnerId, klass, { user, pathway }) : null;
  const stale = Boolean(pathway && plan.basedOn && plan.basedOn !== pathway.based_on_assessment_id);
  return {
    pathway,
    stale,
    plan: withPlan && (!pathway || stale) ? { skills: plan.skills, steps: await describeSteps(plan.steps) } : null,
  };
};

/** Adds each planned step's activity title, stage and length, for previews. */
const describeSteps = async (steps) => {
  if (steps.length === 0) return [];
  const byId = new Map((await LearningActivity.list()).map((a) => [a.activity_id, a]));
  return steps.map((s) => {
    const a = byId.get(s.activity_id);
    return { ...s, title: a.title, summary: a.summary, stage: a.stage, minutes: a.minutes, grouping: a.grouping };
  });
};
