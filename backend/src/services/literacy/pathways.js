// Planning a learner's learning pathway from their literacy profile
// (services/literacy/profile.js) and the activity library. Pure functions, no database.
//
//   1. Which skills: those needing urgent support or support, most urgent first and then
//      furthest below the benchmark, up to MAX_SKILLS. A learner on track in everything
//      gets one stretch skill: the one closest to falling behind.
//   2. In what order: foundations first (the order the subtasks are assessed in: sounds,
//      letters, words, decoding, then fluency and comprehension), because fluency and
//      comprehension depend on them.
//   3. Which activities: for each skill, up to PER_SKILL from the library in the class's
//      language and grade, starting at the stage that fits (urgent → build, needs
//      support → practise, stretch → stretch) and moving up, so the steps get harder.
//      Activities the learner already finished on an earlier pathway are left out.
//
// Re-planning after a newer assessment keeps finished steps and plans the rest again.

import { SUBTASK_KEYS } from './subtasks.js';

export const MAX_SKILLS = 3;
export const PER_SKILL = 3;
export const STAGES = { 1: 'Build', 2: 'Practise', 3: 'Stretch' };
const FIRST_STAGE = { urgent: 1, needs_support: 2, stretch: 3 };
const SEVERITY = { urgent: 0, needs_support: 1 };

const ratio = (skill) => (skill.on_track > 0 ? skill.score / skill.on_track : Infinity);

/** The skills to work on: [{ skill, reason }] in teaching order. */
export const targetSkills = (profile, { maxSkills = MAX_SKILLS } = {}) => {
  const levelled = profile.skills.filter((s) => s.band);
  const weak = levelled
    .filter((s) => s.band !== 'on_track')
    .sort((a, b) => SEVERITY[a.band] - SEVERITY[b.band] || ratio(a) - ratio(b))
    .slice(0, maxSkills)
    .map((s) => ({ skill: s.subtask, reason: s.band }));
  if (weak.length === 0 && levelled.length > 0) {
    const closest = [...levelled].sort((a, b) => ratio(a) - ratio(b))[0];
    weak.push({ skill: closest.subtask, reason: 'stretch' });
  }
  return weak.sort((a, b) => SUBTASK_KEYS.indexOf(a.skill) - SUBTASK_KEYS.indexOf(b.skill));
};

/**
 * Steps for a pathway: [{ activity_id, skill, reason }].
 * `activities` are the library's active activities; `grade` and `language` are the
 * class's; `exclude` holds activity ids not to suggest (finished before, or already on
 * the pathway).
 */
export const planSteps = (profile, activities, { grade, language = 'English', exclude = new Set(), perSkill = PER_SKILL, maxSkills } = {}) => {
  const usable = activities.filter(
    (a) => a.status === 'active' && a.language === language && a.grades.includes(grade) && !exclude.has(a.activity_id)
  );
  // Activities for a skill from a stage up; if there are none that hard for this grade,
  // the hardest ones there are (so a skill never goes without practice).
  const pick = (skill, firstStage) => {
    const forSkill = usable.filter((a) => a.skill === skill);
    const fromStage = forSkill.filter((a) => a.stage >= firstStage).sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title));
    if (fromStage.length) return fromStage.slice(0, perSkill);
    return forSkill.sort((a, b) => b.stage - a.stage || a.title.localeCompare(b.title)).slice(0, 1);
  };
  const toSteps = (picked, skill, reason) => picked.map((a) => ({ activity_id: a.activity_id, skill, reason }));

  const targets = targetSkills(profile, { maxSkills });
  if (targets.length === 1 && targets[0].reason === 'stretch') {
    // On track in everything: the closest skill that has stretch activities for this grade.
    const byCloseness = profile.skills.filter((s) => s.band).sort((a, b) => ratio(a) - ratio(b));
    for (const s of byCloseness) {
      const stretch = usable.filter((a) => a.skill === s.subtask && a.stage === 3).sort((a, b) => a.title.localeCompare(b.title));
      if (stretch.length) return toSteps(stretch.slice(0, perSkill), s.subtask, 'stretch');
    }
    return [];
  }
  return targets.flatMap(({ skill, reason }) => toSteps(pick(skill, FIRST_STAGE[reason]), skill, reason));
};

/** The skills a plan's steps work on, in order: [{ skill, reason }]. */
export const stepSkills = (steps) => {
  const seen = new Map();
  for (const s of steps) if (!seen.has(s.skill)) seen.set(s.skill, { skill: s.skill, reason: s.reason });
  return [...seen.values()];
};
