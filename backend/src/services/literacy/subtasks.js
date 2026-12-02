// EGRA-style literacy subtasks: what each one holds, how a form's content is checked,
// and how a learner's raw responses become a score. Pure functions, no database.
//
// Kinds:
//   grid       a list of letters or words read in order, timed (score: correct per minute)
//   passage    a passage read aloud, timed (score: words correct per minute)
//   sounds     spoken words; the learner says the first sound (score: % correct)
//   questions  questions on the oral reading passage (score: % correct)
//   listening  a passage the teacher reads aloud, then questions (score: % correct)

import { badRequest } from '../../utils/httpError.js';

export const SUBTASKS = {
  initial_sound: {
    label: 'First sounds',
    description: 'The teacher says a word; the learner says its first sound.',
    kind: 'sounds',
    unit: 'percent',
    stopAfter: 5,
    maxItems: 20,
  },
  letter_sounds: {
    label: 'Letter sounds',
    description: 'The learner says the sound of each letter in the grid.',
    kind: 'grid',
    unit: 'per_minute',
    stopAfter: 10,
    maxItems: 120,
    maxLength: 3,
  },
  familiar_words: {
    label: 'Familiar words',
    description: 'The learner reads common words from the grid.',
    kind: 'grid',
    unit: 'per_minute',
    stopAfter: 5,
    maxItems: 80,
    maxLength: 20,
  },
  nonwords: {
    label: 'Made-up words',
    description: 'The learner sounds out words that aren’t real, which shows decoding.',
    kind: 'grid',
    unit: 'per_minute',
    stopAfter: 5,
    maxItems: 80,
    maxLength: 20,
  },
  oral_reading: {
    label: 'Oral reading fluency',
    description: 'The learner reads a short story aloud.',
    kind: 'passage',
    unit: 'per_minute',
    stopAfter: 10,
    maxWords: 250,
  },
  reading_comprehension: {
    label: 'Reading comprehension',
    description: 'Questions on the story the learner read. Only questions on the part they reached are asked.',
    kind: 'questions',
    unit: 'percent',
    maxQuestions: 10,
    needs: 'oral_reading',
  },
  listening_comprehension: {
    label: 'Listening comprehension',
    description: 'The teacher reads a short story aloud, then asks questions.',
    kind: 'listening',
    unit: 'percent',
    maxQuestions: 10,
    maxWords: 250,
  },
};

/** In the order they are given to a learner. */
export const SUBTASK_KEYS = Object.keys(SUBTASKS);

export const TIMED_KINDS = new Set(['grid', 'passage']);
export const isTimed = (subtask) => TIMED_KINDS.has(SUBTASKS[subtask]?.kind);

export const DEFAULT_TIME_LIMIT = 60;

export const ANSWERS = ['correct', 'incorrect', 'no_response'];

/** The words of a passage, as the learner reads them (split on spaces). */
export const passageWords = (passage) => (passage ?? '').trim().split(/\s+/).filter(Boolean);

// ---- Checking a form's content ---------------------------------------------------

const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

/**
 * Cleans and checks one subtask's content for a form. `oralPassage` is the form's
 * oral reading passage (reading comprehension questions point into it).
 * Returns { time_limit_seconds, instructions, items, passage, questions } or throws a 400
 * with an error per field.
 */
export const cleanSubtaskContent = (subtask, input, { oralPassage } = {}) => {
  const def = SUBTASKS[subtask];
  const errors = [];
  const fail = (path, msg) => errors.push({ path, msg });

  const instructions = typeof input.instructions === 'string' ? input.instructions.trim() || null : null;
  if (instructions && instructions.length > 2000) fail('instructions', 'Keep the instructions under 2,000 characters');

  let time_limit_seconds = null;
  if (TIMED_KINDS.has(def.kind)) {
    time_limit_seconds = input.time_limit_seconds ?? DEFAULT_TIME_LIMIT;
    if (!Number.isInteger(time_limit_seconds) || time_limit_seconds < 15 || time_limit_seconds > 300) {
      fail('time_limit_seconds', 'The time limit must be between 15 and 300 seconds');
    }
  }

  let items = [];
  let passage = null;
  let questions = [];

  if (def.kind === 'grid') {
    items = Array.isArray(input.items) ? input.items.map((i) => (typeof i === 'string' ? i.trim() : i)) : [];
    if (items.length === 0) fail('items', 'Add at least one item');
    else if (items.length > def.maxItems) fail('items', `Use at most ${def.maxItems} items`);
    else if (items.some((i) => typeof i !== 'string' || !i || /\s/.test(i) || i.length > def.maxLength)) {
      fail('items', `Each item must be one ${subtask === 'letter_sounds' ? 'letter or sound' : 'word'} of up to ${def.maxLength} characters`);
    }
  }

  if (def.kind === 'sounds') {
    items = Array.isArray(input.items) ? input.items : [];
    if (items.length === 0) fail('items', 'Add at least one word');
    else if (items.length > def.maxItems) fail('items', `Use at most ${def.maxItems} words`);
    else if (items.some((i) => !i || !isText(i.word, 30) || !isText(i.sound, 10))) {
      fail('items', 'Each item needs a word and its first sound');
    } else {
      items = items.map((i) => ({ word: i.word.trim(), sound: i.sound.trim() }));
    }
  }

  if (def.kind === 'passage' || def.kind === 'listening') {
    passage = typeof input.passage === 'string' ? input.passage.trim().replace(/\s+/g, ' ') : '';
    const words = passageWords(passage).length;
    if (!words) fail('passage', 'Add the passage');
    else if (words > def.maxWords) fail('passage', `Keep the passage to ${def.maxWords} words or fewer`);
  }

  if (def.kind === 'questions' || def.kind === 'listening') {
    const raw = Array.isArray(input.questions) ? input.questions : [];
    const wordCount = passageWords(oralPassage).length;
    if (def.kind === 'questions' && !wordCount) fail('questions', 'Add the oral reading passage first; these questions are about it');
    if (raw.length === 0) fail('questions', 'Add at least one question');
    else if (raw.length > def.maxQuestions) fail('questions', `Use at most ${def.maxQuestions} questions`);
    else {
      questions = raw.map((q, index) => {
        if (!q || !isText(q.prompt, 300) || !isText(q.answer, 300)) {
          fail(`questions[${index}]`, 'Each question needs the question and the expected answer');
          return null;
        }
        const clean = { prompt: q.prompt.trim(), answer: q.answer.trim() };
        if (def.kind === 'questions') {
          if (!Number.isInteger(q.after_word) || q.after_word < 1 || (wordCount && q.after_word > wordCount)) {
            fail(`questions[${index}].after_word`, `Say which word (1–${wordCount || '…'}) the learner must reach to answer it`);
          }
          clean.after_word = q.after_word;
        }
        return clean;
      });
      if (def.kind === 'questions' && questions.every(Boolean)) {
        const order = questions.map((q) => q.after_word);
        if (order.some((w, i) => i > 0 && w < order[i - 1])) {
          fail('questions', 'Put the questions in the order the story answers them');
        }
      }
    }
  }

  if (errors.length) throw badRequest(`Check the ${def.label.toLowerCase()} content`, { errors });
  return { time_limit_seconds, instructions, items, passage, questions };
};

/** Problems that stop a form being published (empty, or comprehension without its passage). */
export const publishProblems = (subtasks) => {
  const keys = new Set(subtasks.map((s) => s.subtask));
  const problems = [];
  if (keys.size === 0) problems.push('Add at least one subtask');
  for (const s of subtasks) {
    const needs = SUBTASKS[s.subtask].needs;
    if (needs && !keys.has(needs)) problems.push(`${SUBTASKS[s.subtask].label} needs ${SUBTASKS[needs].label.toLowerCase()}`);
  }
  return problems;
};

// ---- Scoring a learner's responses ------------------------------------------------

/** Number of items a learner could attempt in a form subtask. */
export const itemCount = (formSubtask) => {
  const { kind } = SUBTASKS[formSubtask.subtask];
  if (kind === 'passage') return passageWords(formSubtask.passage).length;
  if (kind === 'questions' || kind === 'listening') return formSubtask.questions.length;
  return formSubtask.items.length;
};

const round2 = (n) => Math.round(n * 100) / 100;

const scoreTimed = (formSubtask, input, fail) => {
  const def = SUBTASKS[formSubtask.subtask];
  const total = itemCount(formSubtask);
  const limit = formSubtask.time_limit_seconds ?? DEFAULT_TIME_LIMIT;
  const discontinued = input.discontinued === true;
  const stopAt = Math.min(def.stopAfter, total);
  const { seconds_used: seconds, last_attempted: last } = input;
  const incorrect = Array.isArray(input.incorrect) ? input.incorrect : null;

  if (!Number.isInteger(seconds) || seconds < 1 || seconds > limit) {
    return fail('seconds_used', `Seconds used must be between 1 and ${limit}`);
  }
  if (!Number.isInteger(last) || last < -1 || last >= total) {
    return fail('last_attempted', `The last item read must be between 1 and ${total}`);
  }
  if (!incorrect || incorrect.some((i) => !Number.isInteger(i) || i < 0 || i > last) || new Set(incorrect).size !== incorrect.length) {
    return fail('incorrect', 'Mark only items the learner reached, each once');
  }
  if (discontinued) {
    const firstAllWrong = last === stopAt - 1 && incorrect.length === stopAt;
    if (!firstAllWrong) return fail('discontinued', `Stop early only when the first ${stopAt} are all wrong`);
  } else if (seconds < limit && last !== total - 1) {
    return fail('seconds_used', 'Time can only be left over if the learner finished every item');
  }

  const attempted = last + 1;
  const correct = attempted - incorrect.length;
  return {
    items_total: total,
    items_attempted: attempted,
    items_correct: correct,
    seconds_used: seconds,
    discontinued,
    score: discontinued ? 0 : round2((correct * 60) / seconds),
    responses: { last_attempted: last, incorrect: [...incorrect].sort((a, b) => a - b) },
  };
};

const scoreAnswers = (formSubtask, input, fail, { reachedWords } = {}) => {
  const def = SUBTASKS[formSubtask.subtask];
  const total = itemCount(formSubtask);
  const answers = Array.isArray(input.answers) ? input.answers : null;
  const discontinued = input.discontinued === true;

  if (!answers || answers.length !== total || answers.some((a) => a !== null && !ANSWERS.includes(a))) {
    return fail('answers', `Give an answer for each of the ${total} items (correct, incorrect or no response)`);
  }

  // Which items had to be asked.
  const mustAsk = answers.map((_, i) => {
    if (def.kind === 'questions') return formSubtask.questions[i].after_word <= reachedWords;
    return true;
  });

  if (discontinued) {
    if (def.kind !== 'sounds') return fail('discontinued', 'Only first sounds can be stopped early');
    const stopAt = Math.min(def.stopAfter, total);
    const ok = answers.every((a, i) => (i < stopAt ? a === 'incorrect' || a === 'no_response' : a === null));
    if (!ok) return fail('discontinued', `Stop early only when the first ${stopAt} are all wrong`);
  } else {
    const index = answers.findIndex((a, i) => (mustAsk[i] ? a === null : a !== null));
    if (index !== -1) {
      return fail(
        'answers',
        mustAsk[index]
          ? `Question ${index + 1} wasn’t marked`
          : `Question ${index + 1} is about a part of the story the learner didn’t reach, so it isn’t asked`
      );
    }
  }

  const attempted = answers.filter((a) => a !== null).length;
  const correct = answers.filter((a) => a === 'correct').length;
  return {
    items_total: total,
    items_attempted: attempted,
    items_correct: correct,
    seconds_used: null,
    discontinued,
    score: total ? round2((correct / total) * 100) : 0,
    responses: { answers },
  };
};

/**
 * Scores a sitting. `formSubtasks` are the form's subtasks; `results` is what the device
 * sent: [{ subtask, seconds_used?, last_attempted?, incorrect?, answers?, discontinued? }].
 * Returns the scored results in subtask order, or throws a 400 listing each problem.
 */
export const scoreSitting = (formSubtasks, results) => {
  const errors = [];
  const byKey = new Map(formSubtasks.map((s) => [s.subtask, s]));
  const seen = new Set();

  if (!Array.isArray(results) || results.length === 0) {
    throw badRequest('Record at least one subtask', { errors: [{ path: 'results', msg: 'Record at least one subtask' }] });
  }

  results.forEach((r, index) => {
    if (!byKey.has(r?.subtask)) errors.push({ path: `results[${index}].subtask`, msg: 'This form doesn’t have that subtask' });
    else if (seen.has(r.subtask)) errors.push({ path: `results[${index}].subtask`, msg: 'Each subtask can be recorded once' });
    seen.add(r?.subtask);
  });
  if (errors.length) throw badRequest('Check the results', { errors });

  const ordered = [...results].sort((a, b) => SUBTASK_KEYS.indexOf(a.subtask) - SUBTASK_KEYS.indexOf(b.subtask));
  const scored = [];
  let reachedWords = null;

  for (const input of ordered) {
    const index = results.indexOf(input);
    const formSubtask = byKey.get(input.subtask);
    const fail = (field, msg) => {
      errors.push({ path: `results[${index}].${field}`, msg });
      return null;
    };
    const { kind, needs } = SUBTASKS[input.subtask];

    let result;
    if (TIMED_KINDS.has(kind)) {
      result = scoreTimed(formSubtask, input, fail);
      if (result && kind === 'passage') reachedWords = result.discontinued ? 0 : result.items_attempted;
    } else if (needs && reachedWords === null) {
      result = fail('subtask', `Record ${SUBTASKS[needs].label.toLowerCase()} in the same sitting`);
    } else {
      result = scoreAnswers(formSubtask, input, fail, { reachedWords });
    }
    if (result) scored.push({ subtask: input.subtask, ...result });
  }

  if (errors.length) throw badRequest('Check the results', { errors });
  return scored;
};

/** The school term (1–4) a date falls in. South African terms roughly follow the quarters. */
export const termOn = (date) => Math.floor(new Date(date).getMonth() / 3) + 1;
