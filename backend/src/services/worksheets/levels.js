// Which of the three worksheet levels fits a reading group, and how a learner's
// taps on a device become a mark. Pure functions: nothing here calls the AI or
// the database. The same level names are used in the frontend (lib/worksheetLevels.js).

export const WORKSHEET_LEVELS = ['support', 'core', 'extend'];

// A group's reading band (phase 8) and the worksheet that fits it.
// urgent → support, needs support → core, on track → extend.
const LEVEL_FOR_BAND = { urgent: 'support', needs_support: 'core', on_track: 'extend' };

/**
 * The level closest to the learners in a group. When the group is mixed, the
 * level that needs more help wins a tie. A group with no reading levels yet
 * gets the core worksheet.
 */
export const levelForGroup = (members) => {
  const counts = { support: 0, core: 0, extend: 0 };
  for (const member of members ?? []) {
    const level = LEVEL_FOR_BAND[member.level];
    if (level) counts[level] += 1;
  }
  const most = Math.max(...WORKSHEET_LEVELS.map((level) => counts[level]));
  if (most === 0) return 'core';
  return WORKSHEET_LEVELS.find((level) => counts[level] === most);
};

const norm = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Marks a digital attempt from the answer key. `answers` lines up with the
 * questions: a string, or for matching a list of { left, right } in the same
 * order as the worksheet. Returns { error } when the shape is wrong.
 */
export const scoreAttempt = (worksheet, answers) => {
  if (!worksheet?.questions || !Array.isArray(answers) || answers.length !== worksheet.questions.length) {
    return { error: 'Answer every question' };
  }
  let marks = 0;
  const results = worksheet.questions.map((question, index) => {
    const given = answers[index];
    let correct = false;
    if (question.type === 'matching') {
      correct = Array.isArray(given)
        && given.length === question.pairs.length
        && question.pairs.every((pair, i) => norm(given[i]?.left) === norm(pair.left) && norm(given[i]?.right) === norm(pair.right));
    } else if (typeof given === 'string') {
      correct = norm(given) === norm(question.answer);
    }
    if (correct) marks += question.marks;
    return { correct };
  });
  return {
    marks_obtained: marks,
    total_marks: worksheet.questions.reduce((n, question) => n + question.marks, 0),
    results,
  };
};

/** Stores only the learner's answers, trimmed, never the answer key. */
export const cleanAnswers = (worksheet, answers) => worksheet.questions.map((question, index) => {
  const given = answers[index];
  if (question.type === 'matching') {
    const pairs = Array.isArray(given) ? given : [];
    return pairs.slice(0, 8).map((pair) => ({
      left: String(pair?.left ?? '').trim().slice(0, 200),
      right: String(pair?.right ?? '').trim().slice(0, 200),
    }));
  }
  return typeof given === 'string' ? given.trim().slice(0, 300) : '';
});
