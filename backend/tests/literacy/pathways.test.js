import { describe, it, expect } from 'vitest';
import { planSteps, targetSkills } from '../../src/services/literacy/pathways.js';
import { STARTER_ACTIVITIES } from '../../src/services/literacy/starterActivities.js';

const LIBRARY = STARTER_ACTIVITIES.map((a) => ({ ...a, language: 'English', status: 'active' }));
const titleOf = (id) => LIBRARY.find((a) => a.activity_id === id).title;

// A profile from [subtask, score, on_track, band] tuples.
const profile = (skills) => ({
  learner_id: 'l-1',
  skills: skills.map(([subtask, score, onTrack, band]) => ({ subtask, score, on_track: onTrack, band })),
});

describe('which skills a pathway works on', () => {
  it('the weakest (urgent before needs support), at most three, taught foundations first', () => {
    const skills = targetSkills(profile([
      ['oral_reading', 4, 15, 'urgent'],
      ['letter_sounds', 15, 20, 'needs_support'],
      ['reading_comprehension', 10, 50, 'urgent'],
      ['familiar_words', 19, 20, 'needs_support'],
      ['nonwords', 30, 20, 'on_track'],
    ]));
    // Urgent: comprehension (0.2) and oral reading (0.27); then the needs-support skill furthest behind: letter sounds (0.75).
    expect(skills).toEqual([
      { skill: 'letter_sounds', reason: 'needs_support' },
      { skill: 'oral_reading', reason: 'urgent' },
      { skill: 'reading_comprehension', reason: 'urgent' },
    ]);
  });

  it('one stretch skill when everything is on track, and nothing without levels', () => {
    expect(targetSkills(profile([['letter_sounds', 40, 20, 'on_track'], ['oral_reading', 16, 15, 'on_track']]))).toEqual([
      { skill: 'oral_reading', reason: 'stretch' },
    ]);
    expect(targetSkills(profile([['letter_sounds', 40, null, null]]))).toEqual([]);
  });
});

describe('planning the steps', () => {
  it('starts at the stage that fits the level and gets harder, for the class’s grade', () => {
    const steps = planSteps(profile([['letter_sounds', 5, 20, 'urgent'], ['oral_reading', 12, 15, 'needs_support']]), LIBRARY, { grade: '1' });
    expect(steps.map((s) => [s.skill, s.reason, titleOf(s.activity_id)])).toEqual([
      ['letter_sounds', 'urgent', 'Sky writing with sounds'],
      ['letter_sounds', 'urgent', 'Letter sound flash and swap'],
      ['letter_sounds', 'urgent', 'Beat the clock: letter sounds'],
      // Needs support starts at practise; Readers’ theatre (stretch) is for Grades 2–3, so not here.
      ['oral_reading', 'needs_support', 'Repeated paired reading'],
    ]);
  });

  it('leaves out activities done before, other languages, other grades and archived ones', () => {
    const p = profile([['letter_sounds', 5, 20, 'urgent']]);
    const done = new Set([LIBRARY.find((a) => a.title === 'Sky writing with sounds').activity_id]);
    expect(planSteps(p, LIBRARY, { grade: '1', exclude: done }).map((s) => titleOf(s.activity_id))).toEqual([
      'Letter sound flash and swap',
      'Beat the clock: letter sounds',
    ]);
    // Grade 3: the build activity is for Grades R–1, the practise one for 1–2.
    expect(planSteps(p, LIBRARY, { grade: '3' }).map((s) => titleOf(s.activity_id))).toEqual(['Beat the clock: letter sounds']);
    expect(planSteps(p, LIBRARY, { grade: '1', language: 'isiZulu' })).toEqual([]);
    const archived = LIBRARY.map((a) => (a.skill === 'letter_sounds' ? { ...a, status: 'archived' } : a));
    expect(planSteps(p, archived, { grade: '1' })).toEqual([]);
  });
});

describe('when the library has gaps for a grade', () => {
  it('stretches the next-closest skill that has a stretch activity for the grade', () => {
    // Grade 1, on track everywhere; comprehension is closest, but its stretch activity is for Grades 2–3.
    const steps = planSteps(
      profile([['reading_comprehension', 60, 50, 'on_track'], ['letter_sounds', 40, 30, 'on_track'], ['oral_reading', 20, 15, 'on_track']]),
      LIBRARY,
      { grade: '1' }
    );
    expect(steps.map((s) => [s.skill, s.reason, titleOf(s.activity_id)])).toEqual([
      ['letter_sounds', 'stretch', 'Beat the clock: letter sounds'],
    ]);
  });

  it('gives a struggling skill the hardest activity there is when none fits its stage', () => {
    // Needs support starts at practise, but Grade R only has the build activity for letter sounds.
    const steps = planSteps(profile([['letter_sounds', 15, 20, 'needs_support']]), LIBRARY, { grade: 'R' });
    expect(steps.map((s) => titleOf(s.activity_id))).toEqual(['Sky writing with sounds']);
  });
});

describe('the starter library', () => {
  it('has an activity for every skill at every stage, each with steps and a home tip', () => {
    const keys = new Set(STARTER_ACTIVITIES.map((a) => `${a.skill}:${a.stage}`));
    expect(keys.size).toBe(21);
    for (const a of STARTER_ACTIVITIES) {
      expect(a.steps.length).toBeGreaterThan(1);
      expect(a.home_tip.length).toBeLessThanOrEqual(400);
      expect(a.summary.length).toBeLessThanOrEqual(300);
    }
  });
});
