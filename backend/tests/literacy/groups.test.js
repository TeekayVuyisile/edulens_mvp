import { describe, it, expect } from 'vitest';
import { standing, suggestGroups, weakestSkill } from '../../src/services/literacy/groups.js';

// A profile as buildProfile returns it, from [subtask, score, on_track] triples.
const profile = (id, level, skills = []) => ({
  learner_id: id,
  level,
  skills: skills.map(([subtask, score, onTrack]) => ({
    subtask,
    score,
    on_track: onTrack,
    band: onTrack === null ? null : score >= onTrack ? 'on_track' : 'needs_support',
  })),
});

describe('standing and weakest skill', () => {
  it('compares each levelled skill with its benchmark', () => {
    const p = profile('a', 'needs_support', [
      ['letter_sounds', 30, 20],
      ['oral_reading', 5, 10],
      ['listening_comprehension', 40, null],
    ]);
    expect(standing(p)).toBeCloseTo((1.5 + 0.5) / 2);
    expect(weakestSkill(p)).toBe('oral_reading');
    expect(weakestSkill(profile('b', null))).toBeNull();
    expect(standing(profile('b', null))).toBe(0);
  });
});

describe('suggested reading groups', () => {
  it('groups by level, weakest first, with neutral names and a focus skill', () => {
    const { groups, not_grouped: notGrouped } = suggestGroups([
      profile('on1', 'on_track', [['letter_sounds', 40, 20], ['nonwords', 22, 20]]),
      profile('u1', 'urgent', [['letter_sounds', 3, 20], ['oral_reading', 9, 10]]),
      profile('s1', 'needs_support', [['oral_reading', 6, 10]]),
      profile('u2', 'urgent', [['letter_sounds', 8, 20]]),
      profile('none', null),
    ]);
    expect(groups).toEqual([
      { name: 'Sunbirds', level: 'urgent', focus_skill: 'letter_sounds', learner_ids: ['u2', 'u1'] }, // u2 is further behind on average
      { name: 'Springboks', level: 'needs_support', focus_skill: 'oral_reading', learner_ids: ['s1'] },
      { name: 'Baobabs', level: 'on_track', focus_skill: 'nonwords', learner_ids: ['on1'] },
    ]);
    expect(notGrouped).toEqual(['none']);
  });

  it('splits a large level into equal groups, closest standing together', () => {
    const urgent = Array.from({ length: 11 }, (_, i) => profile(`u${i}`, 'urgent', [['letter_sounds', i, 20]]));
    const { groups } = suggestGroups(urgent, { maxSize: 5 });
    expect(groups.map((g) => g.learner_ids.length)).toEqual([4, 4, 3]);
    expect(groups[0].learner_ids).toEqual(['u0', 'u1', 'u2', 'u3']);
    expect(groups.map((g) => g.name)).toEqual(['Sunbirds', 'Springboks', 'Baobabs']);
  });

  it('suggests nothing when no learner has a level', () => {
    expect(suggestGroups([profile('a', null), profile('b', null)])).toEqual({ groups: [], not_grouped: ['a', 'b'] });
  });
});
