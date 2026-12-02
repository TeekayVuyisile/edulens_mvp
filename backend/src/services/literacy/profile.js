// A learner's literacy profile: how each skill compares with the benchmark for the
// learner's grade and the term it was assessed in, and an overall level.
// Pure functions, no database; the rules are explained in docs/literacy.md.
//
//   score >= on_track            on_track        (on track)
//   at_risk <= score < on_track  needs_support   (needs support)
//   score < at_risk              urgent          (needs urgent support)
//   no benchmark for it          null            (shown without a level)
//
// The overall level is the learner's weakest skill: one skill needing urgent support
// is enough to flag them, because the profile is there to find who needs help.

import { SUBTASK_KEYS } from './subtasks.js';

export const BANDS = ['on_track', 'needs_support', 'urgent'];
const WEIGHT = { on_track: 0, needs_support: 1, urgent: 2 };

/** The band for a score, or null when there is no benchmark (or no score). */
export const bandFor = (score, benchmark) => {
  if (score === null || score === undefined || !benchmark || benchmark.on_track === null || benchmark.on_track === undefined) {
    return null;
  }
  if (score >= benchmark.on_track) return 'on_track';
  if (score < benchmark.at_risk) return 'urgent';
  return 'needs_support';
};

/** The weakest of some bands (nulls ignored), or null if none. */
export const weakestBand = (bands) =>
  bands.filter(Boolean).reduce((worst, band) => (worst === null || WEIGHT[band] > WEIGHT[worst] ? band : worst), null);

/**
 * Adds `band` to each result of a sitting whose results carry the benchmark that
 * applied (`on_track`, `at_risk`, `provisional`; null when there was none).
 */
export const withBands = (sitting) =>
  sitting && {
    ...sitting,
    results: sitting.results.map((r) => ({ ...r, band: bandFor(r.score, { on_track: r.on_track, at_risk: r.at_risk }) })),
  };

/**
 * A learner's profile from their sittings (newest first, results with bands).
 * Each skill is its latest score in `year` (by default the year of the newest
 * sitting), with the score before it for comparison, which may be from an earlier year.
 */
export const buildProfile = (sittings, { year } = {}) => {
  const profileYear = year ?? sittings[0]?.academic_year ?? null;
  const thisYear = sittings.filter((s) => s.academic_year === profileYear);
  const latest = thisYear[0] ?? null;

  const skills = [];
  for (const subtask of SUBTASK_KEYS) {
    const index = sittings.findIndex((s) => s.academic_year === profileYear && s.results.some((r) => r.subtask === subtask));
    if (index === -1) continue;
    const sitting = sittings[index];
    const result = sitting.results.find((r) => r.subtask === subtask);
    const before = sittings.slice(index + 1).find((s) => s.results.some((r) => r.subtask === subtask));
    const previous = before?.results.find((r) => r.subtask === subtask);
    skills.push({
      subtask,
      score: result.score,
      discontinued: result.discontinued,
      band: result.band,
      on_track: result.on_track,
      at_risk: result.at_risk,
      provisional: result.provisional,
      literacy_assessment_id: sitting.literacy_assessment_id,
      recorded_at: sitting.recorded_at,
      academic_year: sitting.academic_year,
      term: sitting.term,
      previous: previous
        ? { score: previous.score, academic_year: before.academic_year, term: before.term, recorded_at: before.recorded_at }
        : null,
    });
  }

  const level = weakestBand(skills.map((s) => s.band));
  return {
    year: profileYear,
    level,
    provisional: skills.some((s) => s.band && s.provisional),
    watch: watchList(skills),
    latest: latest && {
      literacy_assessment_id: latest.literacy_assessment_id,
      recorded_at: latest.recorded_at,
      academic_year: latest.academic_year,
      term: latest.term,
      form_title: latest.form_title,
    },
    skills,
  };
};

/**
 * Notes a teacher can read off the scores already stored. A skill whose latest score is
 * lower than the one before it, and (separately) two or more skills below the aim.
 * Nothing here is predicted or stored. Parents are not given this list.
 */
export const watchList = (skills) => {
  const notes = [];
  for (const skill of skills) {
    if (skill.previous && Number(skill.score) < Number(skill.previous.score)) {
      notes.push({
        kind: 'fell',
        subtask: skill.subtask,
        score: skill.score,
        previous_score: skill.previous.score,
      });
    }
  }
  const behind = skills.filter((skill) => skill.band === 'needs_support' || skill.band === 'urgent');
  if (behind.length > 1) {
    notes.push({
      kind: 'several',
      subtasks: behind.map((skill) => skill.subtask),
      provisional: behind.some((skill) => skill.provisional),
    });
  }
  return notes;
};

/** How many learners are at each level, and how many have no level yet (not assessed, or no benchmark). */
export const levelCounts = (profiles) => {
  const counts = { on_track: 0, needs_support: 0, urgent: 0, no_level: 0 };
  for (const p of profiles) counts[p.level ?? 'no_level'] += 1;
  return counts;
};

/**
 * What a parent sees: the scores, the aim for the term and a plain-language level,
 * never the "at risk" wording, the teacher's notes or the marks per item.
 * Levels come only from confirmed benchmarks; while a benchmark is provisional the
 * parent sees the score alone, so a placeholder never tells a family their child is behind.
 */
export const parentView = (profile) => ({
  year: profile.year,
  assessed_at: profile.latest?.recorded_at ?? null,
  term: profile.latest?.term ?? null,
  skills: profile.skills.map((s) => {
    const confirmed = s.band !== null && !s.provisional;
    return {
      subtask: s.subtask,
      score: s.score,
      term: s.term,
      recorded_at: s.recorded_at,
      previous_score: s.previous?.score ?? null,
      aim: confirmed ? s.on_track : null,
      level: confirmed ? (s.band === 'on_track' ? 'on_track' : 'extra_help') : null,
    };
  }),
  levels_pending: profile.skills.some((s) => s.band !== null && s.provisional),
});
