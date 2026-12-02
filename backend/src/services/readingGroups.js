import ClassModel from '../models/Class.js';
import { LiteracyAssessment } from '../models/Literacy.js';
import ReadingGroup from '../models/ReadingGroup.js';
import WorksheetSet from '../models/WorksheetSet.js';
import { suggestGroups } from './literacy/groups.js';

/**
 * A class's reading groups as the teacher and school admin screens show them: each
 * group with its members and their reading level, the current learners in no group,
 * and (when asked for) the groups suggested from the literacy profiles.
 */
export const classGroupsView = async (klass, user, { suggest = false } = {}) => {
  const [learners, groups, sheets] = await Promise.all([
    ClassModel.learners(klass.class_id),
    ReadingGroup.forClass(klass.class_id),
    WorksheetSet.forClassGroups(klass.class_id),
  ]);
  const profiles = await LiteracyAssessment.profiles(
    learners.map((l) => l.learner_id),
    { user, year: klass.academic_year }
  );
  const levelOf = new Map(profiles.map((p) => [p.learner_id, p.level]));
  const grouped = new Set();

  const view = {
    groups: groups.map((g) => ({
      ...g,
      members: g.members.map((m) => {
        grouped.add(m.learner_id);
        return { ...m, level: levelOf.get(m.learner_id) ?? null };
      }),
      worksheets: sheets.filter((sheet) => sheet.group_id === g.group_id),
    })),
    ungrouped: learners
      .filter((l) => !grouped.has(l.learner_id))
      .map((l) => ({ learner_id: l.learner_id, first_name: l.first_name, last_name: l.last_name, level: levelOf.get(l.learner_id) ?? null })),
  };
  if (suggest) view.suggestion = suggestGroups(profiles);
  return view;
};
