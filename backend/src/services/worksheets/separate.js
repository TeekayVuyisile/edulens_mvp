// The fallback when one AI call cannot produce a valid three-level set:
// three ordinary worksheet calls, each told which version it is.
// Kept out of generator.js so tests can replace generateWorksheet on its own.

import { SUBTASKS } from '../literacy/subtasks.js';
import { generateWorksheet } from './generator.js';
import { WORKSHEET_LEVELS } from './levels.js';

const COUNTS = { support: 4, core: 6, extend: 8 };
const DIFFICULTY = { support: 'easy', core: 'medium', extend: 'hard' };
const HINT = {
  support: 'Make this the shorter version: exactly 4 questions, familiar words, very short sentences, ★ or ● as cues, and no inference.',
  core: 'Make this the main version: exactly 6 questions that practise the idea directly.',
  extend: 'Make this the further version: exactly 8 questions, slightly longer sentences, and one that asks the learner to think a little.',
};

/** @returns {{ levels, model, usage }} */
export const generateLevelsSeparately = async ({ concept, skill, gradeLevel, language }) => {
  const levels = {};
  const usage = { prompt_tokens: 0, completion_tokens: 0 };
  let model = '';
  for (const level of WORKSHEET_LEVELS) {
    const one = await generateWorksheet({
      curriculumName: 'CAPS',
      subjectName: 'Home Language',
      topicName: concept,
      objectives: skill && SUBTASKS[skill] ? SUBTASKS[skill].description : null,
      gradeLevel,
      difficulty: DIFFICULTY[level],
      numberOfQuestions: COUNTS[level],
      questionTypes: ['multiple_choice', 'true_false', 'fill_in_blank'],
      language,
      instructions: `${HINT[level]} The title and the words the learner reads must not say easy, hard, support, core or extend. This is one of three worksheets on the same idea.`,
    });
    levels[level] = one.worksheet;
    usage.prompt_tokens += one.usage.prompt_tokens;
    usage.completion_tokens += one.usage.completion_tokens;
    model = one.model;
  }
  return { levels, model, usage };
};
