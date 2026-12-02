// Literacy (EGRA-style) subtasks, the same list as backend/src/services/literacy/subtasks.js.
//
// kind: grid (letters or words, timed) · passage (story read aloud, timed) ·
//       sounds (first sounds) · questions (on the oral reading story) · listening (story read to the learner)

export const SUBTASKS = {
  initial_sound: {
    label: 'First sounds',
    description: 'The teacher says a word; the learner says its first sound.',
    kind: 'sounds',
    unit: 'percent',
  },
  letter_sounds: {
    label: 'Letter sounds',
    description: 'The learner says the sound of each letter in the grid.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['letter', 'letters'],
  },
  familiar_words: {
    label: 'Familiar words',
    description: 'The learner reads common words from the grid.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['word', 'words'],
  },
  nonwords: {
    label: 'Made-up words',
    description: 'The learner sounds out words that aren’t real, which shows decoding.',
    kind: 'grid',
    unit: 'per_minute',
    itemNoun: ['word', 'words'],
  },
  oral_reading: {
    label: 'Oral reading fluency',
    description: 'The learner reads a short story aloud.',
    kind: 'passage',
    unit: 'per_minute',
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

/** How a score is measured, e.g. "correct per minute" or "% correct". */
export const unitLabel = (subtask, { short = false } = {}) => {
  const def = SUBTASKS[subtask];
  if (def.unit === 'percent') return '% correct';
  if (def.kind === 'passage') return short ? 'words/min' : 'words correct per minute';
  return short ? 'per min' : `correct ${def.itemNoun[1]} per minute`;
};

/** The words of a passage, as the learner reads them. */
export const passageWords = (passage) => (passage ?? '').trim().split(/\s+/).filter(Boolean);

export const FORM_STATUSES = ['draft', 'published', 'archived'];

export const TERMS = [1, 2, 3, 4];
