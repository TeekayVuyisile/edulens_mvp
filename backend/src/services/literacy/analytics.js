// Class and school reading analytics, worked out from sittings that already
// carry a band (services/literacy/profile.js). Nothing here is stored.
//
// A learner's level in a term is their weakest skill that term, the same rule
// as the profile. "Previous term" is the term before the one being viewed.

import { SUBTASK_KEYS } from './subtasks.js';
import { weakestBand } from './profile.js';

const WEIGHT = { on_track: 0, needs_support: 1, urgent: 2 };

const round1 = (value) => Math.round(value * 10) / 10;

const emptyCounts = () => ({ on_track: 0, needs_support: 0, urgent: 0, no_level: 0, average: null });

/** The newest result for a skill in a term. Sittings are newest first. */
const skillInTerm = (sittings, subtask, term) => {
  for (const sitting of sittings ?? []) {
    if (sitting.term !== term) continue;
    const result = sitting.results.find((item) => item.subtask === subtask);
    if (result) return result;
  }
  return null;
};

/** Weakest skill with a band in the term, or null when nothing was assessed. */
export const levelInTerm = (sittings, term) => {
  const bands = SUBTASK_KEYS.map((subtask) => skillInTerm(sittings, subtask, term)?.band ?? null);
  return weakestBand(bands);
};

const countsFor = (learners, sittingsById, term, subtask) => {
  const counts = emptyCounts();
  const scores = [];
  let provisional = false;
  for (const learner of learners) {
    const result = skillInTerm(sittingsById.get(learner.learner_id), subtask, term);
    if (!result || result.band == null) {
      counts.no_level += 1;
    } else {
      counts[result.band] += 1;
      scores.push(Number(result.score));
      if (result.provisional) provisional = true;
    }
  }
  counts.average = scores.length ? round1(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  return { counts, provisional };
};

/**
 * Progress for one class in one term.
 * learners: { learner_id, first_name, last_name }
 * sittingsById: Map of learner id → sittings, newest first, results with bands
 * pathways: { learner_id, done, total }[]
 * groups: { name, members: { learner_id }[] }[]
 */
export const buildClassAnalytics = ({ learners, sittingsById, pathways = [], groups = [], year, term }) => {
  const previousTerm = term > 1 ? term - 1 : null;
  let provisional = false;

  const skills = SUBTASK_KEYS.map((subtask) => {
    const current = countsFor(learners, sittingsById, term, subtask);
    const previous = previousTerm ? countsFor(learners, sittingsById, previousTerm, subtask) : { counts: emptyCounts(), provisional: false };
    if (current.provisional || previous.provisional) provisional = true;
    const trend = [1, 2, 3, 4].map((item) => ({
      term: item,
      average: countsFor(learners, sittingsById, item, subtask).counts.average,
    }));
    return { subtask, this_term: current.counts, previous_term: previous.counts, trend };
  });

  const moved = [];
  const notAssessed = [];
  for (const learner of learners) {
    const sittings = sittingsById.get(learner.learner_id) ?? [];
    const now = levelInTerm(sittings, term);
    const before = previousTerm ? levelInTerm(sittings, previousTerm) : null;
    if (!now) notAssessed.push({ learner_id: learner.learner_id, first_name: learner.first_name, last_name: learner.last_name });
    if (now && before && now !== before) {
      moved.push({
        learner_id: learner.learner_id,
        first_name: learner.first_name,
        last_name: learner.last_name,
        from: before,
        to: now,
        direction: WEIGHT[now] < WEIGHT[before] ? 'up' : 'down',
      });
    }
    if (sittings.some((sitting) => sitting.term === term && sitting.results.some((result) => result.band && result.provisional))) {
      provisional = true;
    }
  }

  const pathwayByLearner = new Map(pathways.map((row) => [row.learner_id, row]));
  const pathwayRows = learners.map((learner) => {
    const row = pathwayByLearner.get(learner.learner_id);
    return {
      learner_id: learner.learner_id,
      first_name: learner.first_name,
      last_name: learner.last_name,
      done: row?.done ?? 0,
      total: row?.total ?? 0,
    };
  });

  const groupRows = groups.map((group) => {
    const counts = { on_track: 0, needs_support: 0, urgent: 0, no_level: 0 };
    for (const member of group.members) {
      const level = levelInTerm(sittingsById.get(member.learner_id), term);
      counts[level ?? 'no_level'] += 1;
    }
    return { name: group.name, learners: group.members.length, ...counts };
  });

  return {
    year,
    term,
    previous_term: previousTerm,
    learners: learners.length,
    provisional,
    skills,
    moved,
    not_assessed: notAssessed,
    pathways: {
      done: pathwayRows.reduce((sum, row) => sum + row.done, 0),
      total: pathwayRows.reduce((sum, row) => sum + row.total, 0),
      rows: pathwayRows,
    },
    groups: groupRows,
  };
};

/** The same picture across a school's classes, plus the share of each level per grade. */
export const buildSchoolAnalytics = (classes, { year, term }) => {
  const grades = new Map();
  let assessed = 0;
  let learners = 0;
  let provisional = false;
  const skillTotals = Object.fromEntries(SUBTASK_KEYS.map((subtask) => [subtask, emptyCounts()]));

  const classRows = classes.map((klass) => {
    const view = klass.analytics;
    learners += view.learners;
    assessed += view.learners - view.not_assessed.length;
    if (view.provisional) provisional = true;
    const grade = grades.get(klass.grade_level) ?? { grade: klass.grade_level, on_track: 0, needs_support: 0, urgent: 0, no_level: 0, learners: 0 };
    for (const learner of klass.learners) {
      const level = levelInTerm(klass.sittingsById.get(learner.learner_id), term);
      grade[level ?? 'no_level'] += 1;
      grade.learners += 1;
    }
    grades.set(klass.grade_level, grade);
    for (const skill of view.skills) {
      const total = skillTotals[skill.subtask];
      for (const band of ['on_track', 'needs_support', 'urgent', 'no_level']) total[band] += skill.this_term[band];
    }
    return {
      class_id: klass.class_id,
      class_name: klass.class_name,
      grade_level: klass.grade_level,
      learners: view.learners,
      assessed: view.learners - view.not_assessed.length,
      not_assessed: view.not_assessed.length,
      moved_up: view.moved.filter((row) => row.direction === 'up').length,
      moved_down: view.moved.filter((row) => row.direction === 'down').length,
    };
  });

  return {
    year,
    term,
    previous_term: term > 1 ? term - 1 : null,
    learners,
    assessed,
    provisional,
    grades: [...grades.values()],
    skills: SUBTASK_KEYS.map((subtask) => ({ subtask, this_term: skillTotals[subtask] })),
    classes: classRows,
  };
};
