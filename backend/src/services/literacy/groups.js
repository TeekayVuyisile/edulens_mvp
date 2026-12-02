// Suggested reading groups for a class, from its learners' literacy profiles
// (services/literacy/profile.js). Pure functions, no database.
//
// Learners are grouped by level (needs urgent support, needs support, on track). A level
// with more learners than `maxSize` is split into equal groups, closest standing
// together. Learners with no level yet (not assessed, or no benchmark) aren't placed;
// the teacher adds them by hand. Each group's focus is the skill most of its learners
// are weakest in. Names are neutral (animals and plants), so a group's name never
// tells a child, or the class, which group is "behind".

import { SUBTASK_KEYS } from './subtasks.js';

export const GROUP_NAMES = ['Sunbirds', 'Springboks', 'Baobabs', 'Proteas', 'Meerkats', 'Zebras', 'Kingfishers', 'Marulas'];
export const MAX_GROUP_SIZE = 10;
const LEVEL_ORDER = ['urgent', 'needs_support', 'on_track'];

// How a skill compares with its benchmark: 1 is exactly on track.
const ratio = (skill) => (skill.on_track > 0 ? skill.score / skill.on_track : null);

const levelled = (profile) => profile.skills.filter((s) => s.band && ratio(s) !== null);

/** A learner's standing within their level: the average of score ÷ on-track value (capped at 1.5). */
export const standing = (profile) => {
  const skills = levelled(profile);
  if (skills.length === 0) return 0;
  return skills.reduce((sum, s) => sum + Math.min(ratio(s), 1.5), 0) / skills.length;
};

/** The skill furthest below its benchmark, or null. */
export const weakestSkill = (profile) => {
  let weakest = null;
  for (const s of levelled(profile)) if (!weakest || ratio(s) < ratio(weakest)) weakest = s;
  return weakest?.subtask ?? null;
};

/** The skill most of these profiles are weakest in (ties go to the earlier skill). */
const commonFocus = (profiles) => {
  const counts = new Map();
  for (const p of profiles) {
    const skill = weakestSkill(p);
    if (skill) counts.set(skill, (counts.get(skill) ?? 0) + 1);
  }
  let best = null;
  for (const key of SUBTASK_KEYS) if (counts.has(key) && (!best || counts.get(key) > counts.get(best))) best = key;
  return best;
};

/** Splits a list into `n` runs of near-equal length, in order. */
const split = (list, n) => {
  const runs = [];
  let start = 0;
  for (let i = 0; i < n; i += 1) {
    const size = Math.floor(list.length / n) + (i < list.length % n ? 1 : 0);
    runs.push(list.slice(start, start + size));
    start += size;
  }
  return runs;
};

/**
 * Groups to suggest: [{ name, level, focus_skill, learner_ids }] weakest first, and the
 * learners left out because they have no level yet.
 */
export const suggestGroups = (profiles, { maxSize = MAX_GROUP_SIZE, names = GROUP_NAMES } = {}) => {
  const groups = [];
  for (const level of LEVEL_ORDER) {
    const members = profiles.filter((p) => p.level === level).sort((a, b) => standing(a) - standing(b));
    if (members.length === 0) continue;
    for (const run of split(members, Math.ceil(members.length / maxSize))) {
      groups.push({ level, focus_skill: commonFocus(run), learner_ids: run.map((p) => p.learner_id) });
    }
  }
  return {
    groups: groups.map((g, i) => ({ name: names[i] ?? `Group ${i + 1}`, ...g })),
    not_grouped: profiles.filter((p) => !p.level).map((p) => p.learner_id),
  };
};
