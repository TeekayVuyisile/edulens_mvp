import { describe, it, expect } from 'vitest';
import { bandFor, buildProfile, levelCounts, parentView, watchList, weakestBand, withBands } from '../../src/services/literacy/profile.js';

const bench = { on_track: 20, at_risk: 10 };

// A sitting as the model returns it: results carry the benchmark that applied.
const sitting = (id, { year = 2026, term = 1, results }) =>
  withBands({
    literacy_assessment_id: id,
    academic_year: year,
    term,
    recorded_at: `${year}-0${term * 2}-10T09:30:00+02:00`,
    form_title: 'Form A',
    results: results.map(([subtask, score, benchmark = bench, provisional = false]) => ({
      subtask,
      score,
      discontinued: score === 0,
      on_track: benchmark?.on_track ?? null,
      at_risk: benchmark?.at_risk ?? null,
      provisional: benchmark ? provisional : null,
    })),
  });

describe('bands', () => {
  it('compares a score with the benchmark: at or above on track, below at risk, or between', () => {
    expect(bandFor(20, bench)).toBe('on_track');
    expect(bandFor(35, bench)).toBe('on_track');
    expect(bandFor(19.5, bench)).toBe('needs_support');
    expect(bandFor(10, bench)).toBe('needs_support');
    expect(bandFor(9, bench)).toBe('urgent');
    expect(bandFor(0, bench)).toBe('urgent');
  });

  it('has no band without a benchmark or a score', () => {
    expect(bandFor(12, null)).toBeNull();
    expect(bandFor(12, { on_track: null, at_risk: null })).toBeNull();
    expect(bandFor(null, bench)).toBeNull();
  });

  it('takes the weakest band, ignoring skills without one', () => {
    expect(weakestBand(['on_track', null, 'needs_support'])).toBe('needs_support');
    expect(weakestBand(['needs_support', 'urgent', 'on_track'])).toBe('urgent');
    expect(weakestBand([null, null])).toBeNull();
  });
});

describe('a learner’s profile', () => {
  it('takes each skill’s latest score this year, with the one before it, and the weakest level overall', () => {
    const profile = buildProfile([
      sitting('t3', { term: 3, results: [['letter_sounds', 25], ['oral_reading', 6]] }),
      sitting('t1', { term: 1, results: [['letter_sounds', 12], ['oral_reading', 3], ['initial_sound', 90]] }),
      sitting('old', { year: 2025, term: 4, results: [['initial_sound', 40]] }),
    ]);
    expect(profile.year).toBe(2026);
    expect(profile.latest).toMatchObject({ literacy_assessment_id: 't3', term: 3 });
    expect(profile.level).toBe('urgent');
    expect(profile.skills.map((s) => [s.subtask, s.score, s.band, s.previous?.score ?? null, s.literacy_assessment_id])).toEqual([
      ['initial_sound', 90, 'on_track', 40, 't1'],
      ['letter_sounds', 25, 'on_track', 12, 't3'],
      ['oral_reading', 6, 'urgent', 3, 't3'],
    ]);
    expect(profile.watch).toEqual([]);
  });

  it('for a given year leaves out earlier years’ scores, and is empty if not assessed that year', () => {
    const sittings = [sitting('a', { year: 2025, term: 4, results: [['letter_sounds', 5]] })];
    const profile = buildProfile(sittings, { year: 2026 });
    expect(profile).toMatchObject({ year: 2026, level: null, latest: null, skills: [] });
    expect(buildProfile([])).toMatchObject({ year: null, level: null, latest: null, skills: [], provisional: false, watch: [] });
  });

  it('notes a score that fell, and when more than one skill is below the aim', () => {
    const profile = buildProfile([
      sitting('t2', { term: 2, results: [['letter_sounds', 8, bench, true], ['familiar_words', 6], ['oral_reading', 30]] }),
      sitting('t1', { term: 1, results: [['letter_sounds', 14], ['familiar_words', 6], ['oral_reading', 22]] }),
    ]);
    expect(watchList(profile.skills)).toEqual([
      { kind: 'fell', subtask: 'letter_sounds', score: 8, previous_score: 14 },
      { kind: 'several', subtasks: ['letter_sounds', 'familiar_words'], provisional: true },
    ]);
    expect(profile.watch).toEqual(watchList(profile.skills));
  });

  it('has no level when no skill has a benchmark, and says when a level rests on provisional ones', () => {
    expect(buildProfile([sitting('a', { results: [['letter_sounds', 5, null]] })]).level).toBeNull();
    const provisional = buildProfile([sitting('a', { results: [['letter_sounds', 25, bench, true]] })]);
    expect(provisional).toMatchObject({ level: 'on_track', provisional: true });
  });

  it('counts the learners at each level', () => {
    expect(levelCounts([{ level: 'urgent' }, { level: 'urgent' }, { level: 'on_track' }, { level: null }])).toEqual({
      on_track: 1,
      needs_support: 0,
      urgent: 2,
      no_level: 1,
    });
  });
});

describe('what parents see', () => {
  it('scores and the aim, with “on track” or “getting extra help”, never the at-risk bands', () => {
    const view = parentView(
      buildProfile([sitting('a', { term: 2, results: [['letter_sounds', 25], ['oral_reading', 12], ['nonwords', 2]] })])
    );
    expect(view).toMatchObject({ year: 2026, term: 2, levels_pending: false });
    expect(view.skills.map((s) => [s.subtask, s.score, s.aim, s.level])).toEqual([
      ['letter_sounds', 25, 20, 'on_track'],
      ['nonwords', 2, 20, 'extra_help'],
      ['oral_reading', 12, 20, 'extra_help'],
    ]);
    expect(JSON.stringify(view)).not.toMatch(/urgent|needs_support|at_risk/);
    expect(view).not.toHaveProperty('watch');
  });

  it('only the scores while the benchmarks are provisional', () => {
    const view = parentView(buildProfile([sitting('a', { results: [['letter_sounds', 3, bench, true], ['oral_reading', 9, null]] })]));
    expect(view.levels_pending).toBe(true);
    expect(view.skills.map((s) => [s.subtask, s.aim, s.level])).toEqual([
      ['letter_sounds', null, null],
      ['oral_reading', null, null],
    ]);
  });
});
