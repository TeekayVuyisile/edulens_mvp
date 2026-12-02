// Keep in step with backend/src/services/worksheets/levels.js.

export const WORKSHEET_LEVELS = ['support', 'core', 'extend'];

export const LEVEL_LABELS = { support: 'Support', core: 'Core', extend: 'Extend' };

const LEVEL_FOR_BAND = { urgent: 'support', needs_support: 'core', on_track: 'extend' };

/** The worksheet level closest to a group's learners. Ties go to the level that needs more help. */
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

/** Names of the groups assigned to one level, for the printed page. */
export const groupsForLevel = (assignments, level) =>
  (assignments ?? []).filter((assignment) => assignment.level === level).map((assignment) => assignment.name);
