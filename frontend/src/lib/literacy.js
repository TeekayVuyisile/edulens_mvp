// Literacy (EGRA-style) subtasks, the same list as backend/src/services/literacy/subtasks.js.
//
// kind: grid (letters or words, timed) · passage (story read aloud, timed) ·
//       sounds (first sounds) · questions (on the oral reading story) · listening (story read to the learner)
// stopAfter: the stop rule; if the first N items are all wrong, the teacher stops (score 0).
// columns: items per row on the learner's sheet (the teacher's screen uses the same rows).

export const SUBTASKS = {
  initial_sound: {
    label: 'First sounds',
    description: 'The teacher says a word; the learner says its first sound.',
    kind: 'sounds',
    unit: 'percent',
    stopAfter: 5,
  },
  letter_sounds: {
    label: 'Letter sounds',
    description: 'The learner says the sound of each letter in the grid.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['letter', 'letters'],
    stopAfter: 10,
    columns: 10,
  },
  familiar_words: {
    label: 'Familiar words',
    description: 'The learner reads common words from the grid.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['word', 'words'],
    stopAfter: 5,
    columns: 5,
  },
  nonwords: {
    label: 'Made-up words',
    description: 'The learner sounds out words that aren’t real, which shows decoding.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['word', 'words'],
    stopAfter: 5,
    columns: 5,
  },
  oral_reading: {
    label: 'Oral reading fluency',
    description: 'The learner reads a short story aloud.',
    kind: 'passage',
    unit: 'per_minute',
    itemNoun: ['word', 'words'],
    stopAfter: 10,
  },
  reading_comprehension: {
    label: 'Reading comprehension',
    description: 'Questions on the story the learner read. Only questions on the part they reached are asked.',
    kind: 'questions',
    unit: 'percent',
    needs: 'oral_reading',
  },
  listening_comprehension: {
    label: 'Listening comprehension',
    description: 'The teacher reads a short story aloud, then asks questions.',
    kind: 'listening',
    unit: 'percent',
  },
};

/** In the order they are given to a learner. */
export const SUBTASK_KEYS = Object.keys(SUBTASKS);

export const isTimed = (subtask) => ['grid', 'passage'].includes(SUBTASKS[subtask]?.kind);

/** Subtasks the learner reads from a printed sheet (the others are spoken by the teacher). */
export const ON_LEARNER_SHEET = ['letter_sounds', 'familiar_words', 'nonwords', 'oral_reading'];

/** How a score is measured, e.g. "correct per minute" or "% correct". */
export const unitLabel = (subtask, { short = false } = {}) => {
  const def = SUBTASKS[subtask];
  if (def.unit === 'percent') return '% correct';
  if (def.kind === 'passage') return short ? 'words/min' : 'words correct per minute';
  return short ? 'per min' : `correct ${def.itemNoun[1]} per minute`;
};

/** A score with its unit: "34 per min", "28 words/min", "60%". */
export const formatScore = (subtask, score) =>
  SUBTASKS[subtask].unit === 'percent' ? `${Math.round(score)}%` : `${Math.round(score)} ${unitLabel(subtask, { short: true })}`;

/** A watch-list note, in a teacher's words. The list itself comes from the server. */
export const watchSentence = (note) => {
  if (note.kind === 'fell') {
    return `${SUBTASKS[note.subtask].label} fell from ${formatScore(note.subtask, note.previous_score)} to ${formatScore(note.subtask, note.score)}.`;
  }
  const names = note.subtasks.map((key) => SUBTASKS[key].label);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const word = names.length === 2 ? 'both need' : 'all need';
  const caution = note.provisional ? ' The expected levels for these skills are still being confirmed.' : '';
  return `${list} ${word} support.${caution}`;
};

/** The words of a passage, as the learner reads them. */
export const passageWords = (passage) => (passage ?? '').trim().split(/\s+/).filter(Boolean);

/** What the learner reads or answers in a form subtask. */
export const itemsOf = (content) => {
  const { kind } = SUBTASKS[content.subtask];
  if (kind === 'passage') return passageWords(content.passage);
  if (kind === 'questions' || kind === 'listening') return content.questions;
  return content.items;
};

/**
 * A preview of the score from what the teacher marked, worked out as the server does
 * (the server's score is the one saved). Returns { attempted, correct, total, score }.
 */
export const previewScore = (content, result) => {
  const total = itemsOf(content).length;
  if (isTimed(content.subtask)) {
    const attempted = result.last_attempted + 1;
    const correct = attempted - result.incorrect.length;
    const score = result.discontinued ? 0 : (correct * 60) / result.seconds_used;
    return { attempted, correct, total, score: Math.round(score * 100) / 100 };
  }
  const attempted = result.answers.filter((a) => a !== null).length;
  const correct = result.answers.filter((a) => a === 'correct').length;
  return { attempted, correct, total, score: total ? Math.round((correct / total) * 10000) / 100 : 0 };
};

/**
 * Reading levels, from comparing a score with the benchmark for the grade and term
 * (backend services/literacy/profile.js). Weakest first.
 */
export const LEVELS = {
  urgent: { label: 'Needs urgent support', tone: 'danger' },
  needs_support: { label: 'Needs support', tone: 'warning' },
  on_track: { label: 'On track', tone: 'success' },
};
export const LEVEL_KEYS = Object.keys(LEVELS);

/** How much a skill's score went up or down since the one before (null if it's the first). */
export const scoreChange = (skill) => (skill.previous ? Math.round(skill.score) - Math.round(skill.previous.score) : null);

/** Learning pathway activities (backend services/literacy/pathways.js). */
export const STAGES = { 1: 'Build', 2: 'Practise', 3: 'Stretch' };
export const GROUPINGS = { group: 'Small group', pair: 'Pairs', individual: 'One to one', class: 'Whole class' };
export const STEP_REASONS = {
  urgent: 'Needs urgent support',
  needs_support: 'Needs support',
  stretch: 'Stretch',
  teacher: 'Added by a teacher',
};

/** "Letter sounds · Build · 10 min · Small group" */
export const activityMeta = (a) =>
  [SUBTASKS[a.skill].label, STAGES[a.stage], `${a.minutes} min`, GROUPINGS[a.grouping]].join(' · ');

export const FORM_STATUSES = ['draft', 'published', 'archived'];

export const TERMS = [1, 2, 3, 4];
