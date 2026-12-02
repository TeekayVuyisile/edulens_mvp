import { describe, it, expect } from 'vitest';
import {
  cleanSubtaskContent,
  publishProblems,
  scoreSitting,
  termOn,
} from '../../src/services/literacy/subtasks.js';
import { STARTER_BENCHMARKS, STARTER_FORMS } from '../../src/services/literacy/starterContent.js';

// Scoring follows EGRA: timed subtasks are scored as correct items per minute (using the
// seconds actually used when a learner finishes early); the others as % of all items.

const grid = (n) => Array.from({ length: n }, (_, i) => `w${i}`);
const FORM = [
  { subtask: 'initial_sound', time_limit_seconds: null, items: grid(10).map((w) => ({ word: w, sound: '/w/' })), passage: null, questions: [] },
  { subtask: 'letter_sounds', time_limit_seconds: 60, items: grid(100), passage: null, questions: [] },
  { subtask: 'familiar_words', time_limit_seconds: 60, items: grid(20), passage: null, questions: [] },
  {
    subtask: 'oral_reading',
    time_limit_seconds: 60,
    items: [],
    passage: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
    questions: [],
  },
  {
    subtask: 'reading_comprehension',
    time_limit_seconds: null,
    items: [],
    passage: null,
    questions: [
      { prompt: 'Q1', answer: 'A', after_word: 5 },
      { prompt: 'Q2', answer: 'A', after_word: 12 },
      { prompt: 'Q3', answer: 'A', after_word: 20 },
    ],
  },
];

const errorsOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.details?.errors ?? [{ msg: error.message }];
  }
  throw new Error('expected an error');
};

describe('scoring a sitting', () => {
  it('scores a timed grid as correct letters per minute', () => {
    const [result] = scoreSitting(FORM, [{ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 39, incorrect: [3, 7, 20] }]);
    expect(result).toMatchObject({ items_total: 100, items_attempted: 40, items_correct: 37, seconds_used: 60, score: 37, discontinued: false });
  });

  it('uses the seconds actually used when a learner finishes early', () => {
    const [result] = scoreSitting(FORM, [{ subtask: 'familiar_words', seconds_used: 40, last_attempted: 19, incorrect: [0] }]);
    expect(result.score).toBe(28.5); // 19 correct in 40 s
  });

  it('only lets time be left over when every item was read', () => {
    const errors = errorsOf(() => scoreSitting(FORM, [{ subtask: 'familiar_words', seconds_used: 40, last_attempted: 10, incorrect: [] }]));
    expect(errors[0]).toMatchObject({ path: 'results[0].seconds_used' });
  });

  it('applies the stop rule only when the first items are all wrong, and then scores 0', () => {
    const stopped = scoreSitting(FORM, [
      { subtask: 'letter_sounds', seconds_used: 25, last_attempted: 9, incorrect: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], discontinued: true },
    ]);
    expect(stopped[0]).toMatchObject({ discontinued: true, score: 0, items_attempted: 10, items_correct: 0 });

    const errors = errorsOf(() =>
      scoreSitting(FORM, [{ subtask: 'letter_sounds', seconds_used: 25, last_attempted: 9, incorrect: [0, 1, 2], discontinued: true }])
    );
    expect(errors[0].path).toBe('results[0].discontinued');
  });

  it('refuses marks on items the learner never reached, or marked twice', () => {
    expect(errorsOf(() => scoreSitting(FORM, [{ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 5, incorrect: [6] }]))[0].path)
      .toBe('results[0].incorrect');
    expect(errorsOf(() => scoreSitting(FORM, [{ subtask: 'letter_sounds', seconds_used: 60, last_attempted: 5, incorrect: [2, 2] }]))[0].path)
      .toBe('results[0].incorrect');
    expect(errorsOf(() => scoreSitting(FORM, [{ subtask: 'letter_sounds', seconds_used: 61, last_attempted: 5, incorrect: [] }]))[0].path)
      .toBe('results[0].seconds_used');
  });

  it('scores first sounds as % of all items, and allows stopping after five wrong', () => {
    const answers = ['correct', 'correct', 'incorrect', 'no_response', 'correct', 'correct', 'correct', 'incorrect', 'correct', 'correct'];
    expect(scoreSitting(FORM, [{ subtask: 'initial_sound', answers }])[0]).toMatchObject({ items_attempted: 10, items_correct: 7, score: 70 });

    const stopped = ['incorrect', 'no_response', 'incorrect', 'incorrect', 'incorrect', null, null, null, null, null];
    expect(scoreSitting(FORM, [{ subtask: 'initial_sound', answers: stopped, discontinued: true }])[0]).toMatchObject({ score: 0, items_attempted: 5 });

    expect(errorsOf(() => scoreSitting(FORM, [{ subtask: 'initial_sound', answers: answers.slice(1) }]))[0].path).toBe('results[0].answers');
  });

  it('asks only the comprehension questions on the part of the story the learner reached', () => {
    const results = scoreSitting(FORM, [
      { subtask: 'reading_comprehension', answers: ['correct', 'incorrect', null] },
      { subtask: 'oral_reading', seconds_used: 60, last_attempted: 13, incorrect: [2] },
    ]);
    // Results come back in the order subtasks are given, whatever order they were sent in.
    expect(results.map((r) => r.subtask)).toEqual(['oral_reading', 'reading_comprehension']);
    expect(results[0]).toMatchObject({ items_attempted: 14, score: 13 });
    // Score is out of every question: 1 of 3.
    expect(results[1]).toMatchObject({ items_attempted: 2, items_correct: 1, score: 33.33 });

    const notReached = errorsOf(() =>
      scoreSitting(FORM, [
        { subtask: 'oral_reading', seconds_used: 60, last_attempted: 13, incorrect: [] },
        { subtask: 'reading_comprehension', answers: ['correct', 'correct', 'correct'] },
      ])
    );
    expect(notReached[0].msg).toMatch(/didn’t reach/);

    const notAsked = errorsOf(() =>
      scoreSitting(FORM, [
        { subtask: 'oral_reading', seconds_used: 60, last_attempted: 13, incorrect: [] },
        { subtask: 'reading_comprehension', answers: [null, null, null] },
      ])
    );
    expect(notAsked[0].msg).toBe('Question 1 wasn’t marked');
  });

  it('needs oral reading in the same sitting for reading comprehension', () => {
    const errors = errorsOf(() => scoreSitting(FORM, [{ subtask: 'reading_comprehension', answers: [null, null, null] }]));
    expect(errors[0]).toMatchObject({ path: 'results[0].subtask', msg: expect.stringMatching(/oral reading fluency/) });
  });

  it('refuses subtasks the form doesn’t have, and the same subtask twice', () => {
    expect(errorsOf(() => scoreSitting(FORM, [{ subtask: 'nonwords' }]))[0].path).toBe('results[0].subtask');
    const twice = { subtask: 'letter_sounds', seconds_used: 60, last_attempted: 1, incorrect: [] };
    expect(errorsOf(() => scoreSitting(FORM, [twice, twice]))[0].path).toBe('results[1].subtask');
    expect(errorsOf(() => scoreSitting(FORM, []))[0].path).toBe('results');
  });

  it('puts dates in the school term', () => {
    expect([termOn('2026-02-10'), termOn('2026-05-31'), termOn('2026-08-01'), termOn('2026-11-20')]).toEqual([1, 2, 3, 4]);
  });
});

describe('form content', () => {
  it('checks each kind of subtask and explains what is wrong', () => {
    expect(errorsOf(() => cleanSubtaskContent('letter_sounds', { items: [] }))[0].path).toBe('items');
    expect(errorsOf(() => cleanSubtaskContent('familiar_words', { items: ['two words'] }))[0].path).toBe('items');
    expect(errorsOf(() => cleanSubtaskContent('initial_sound', { items: [{ word: 'map' }] }))[0].path).toBe('items');
    expect(errorsOf(() => cleanSubtaskContent('oral_reading', { passage: '  ' }))[0].path).toBe('passage');
    expect(errorsOf(() => cleanSubtaskContent('letter_sounds', { items: ['a'], time_limit_seconds: 5 }))[0].path).toBe('time_limit_seconds');
    expect(errorsOf(() => cleanSubtaskContent('listening_comprehension', { passage: 'A story.', questions: [{ prompt: 'Who?' }] }))[0].path)
      .toBe('questions[0]');
  });

  it('ties reading comprehension questions to words in the oral reading passage, in order', () => {
    const oralPassage = 'one two three four five';
    expect(errorsOf(() => cleanSubtaskContent('reading_comprehension', { questions: [{ prompt: 'Q', answer: 'A', after_word: 3 }] }))[0].msg)
      .toMatch(/oral reading passage first/);
    expect(
      errorsOf(() => cleanSubtaskContent('reading_comprehension', { questions: [{ prompt: 'Q', answer: 'A', after_word: 6 }] }, { oralPassage }))[0].path
    ).toBe('questions[0].after_word');
    expect(
      errorsOf(() =>
        cleanSubtaskContent(
          'reading_comprehension',
          { questions: [{ prompt: 'Q1', answer: 'A', after_word: 4 }, { prompt: 'Q2', answer: 'A', after_word: 2 }] },
          { oralPassage }
        )
      )[0].msg
    ).toMatch(/order/);
  });

  it('tidies content and gives timed subtasks a 60-second default', () => {
    const clean = cleanSubtaskContent('oral_reading', { passage: '  The   cat\nsat. ', instructions: '  Read it.  ' });
    expect(clean).toEqual({ time_limit_seconds: 60, instructions: 'Read it.', items: [], passage: 'The cat sat.', questions: [] });
  });

  it('won’t publish an empty form, or comprehension without its passage', () => {
    expect(publishProblems([])).toEqual(['Add at least one subtask']);
    expect(publishProblems([{ subtask: 'reading_comprehension' }])[0]).toMatch(/needs oral reading fluency/);
    expect(publishProblems([{ subtask: 'oral_reading' }, { subtask: 'reading_comprehension' }])).toEqual([]);
  });
});

describe('starter content', () => {
  it('has a valid English form for Grades 1–3 and benchmarks for every subtask they use', () => {
    expect(STARTER_FORMS.map((f) => f.grade_level)).toEqual(['1', '2', '3']);
    for (const form of STARTER_FORMS) {
      const oralPassage = form.subtasks.find((s) => s.subtask === 'oral_reading').passage;
      for (const s of form.subtasks) expect(() => cleanSubtaskContent(s.subtask, s, { oralPassage })).not.toThrow();
      expect(publishProblems(form.subtasks)).toEqual([]);
      for (const s of form.subtasks) {
        expect(STARTER_BENCHMARKS.some((b) => b.grade_level === form.grade_level && b.subtask === s.subtask)).toBe(true);
      }
    }
    expect(STARTER_BENCHMARKS.every((b) => b.at_risk <= b.on_track)).toBe(true);
  });
});
