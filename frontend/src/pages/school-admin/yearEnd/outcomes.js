// Year-end outcomes: shared by the three steps of the year-end screens.

export const NEXT_GRADE = { R: '1', 1: '2', 2: '3', 3: null };

export const OUTCOME_LABELS = {
  promote: 'Promote',
  repeat: 'Repeat the grade',
  graduate: 'Finish Foundation Phase',
  leave: 'Left the school',
};

export const SUMMARY_LABELS = { promote: 'promoted', repeat: 'repeating', graduate: 'finished Grade 3', leave: 'left' };

/** Outcomes in the order they're stacked, for the outcome bars. */
export const OUTCOME_BANDS = [
  { key: 'promote', label: 'Promoted' },
  { key: 'graduate', label: 'Finished Grade 3' },
  { key: 'repeat', label: 'Repeating' },
  { key: 'leave', label: 'Left' },
];

export const outcomesFor = (grade) => (NEXT_GRADE[grade] ? ['promote', 'repeat', 'leave'] : ['graduate', 'repeat', 'leave']);

/** The grade a learner from `grade` joins next year for `outcome` (null: no class). */
export const targetGrade = (grade, outcome) => (outcome === 'repeat' ? grade : outcome === 'promote' ? NEXT_GRADE[grade] : null);

/** "12 promoted · 2 repeating" */
export const totalsText = (totals, join = ' · ', count = (n) => n) =>
  Object.entries(totals)
    .filter(([, n]) => n > 0)
    .map(([outcome, n]) => `${count(n)} ${SUMMARY_LABELS[outcome]}`)
    .join(join);
