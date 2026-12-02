import ClassModel from '../../models/Class.js';
import { LiteracyAssessment } from '../../models/Literacy.js';
import ReadingGroup from '../../models/ReadingGroup.js';
import { withTransaction } from '../../db/transaction.js';
import { suggestGroups } from '../../services/literacy/groups.js';
import { classGroupsView } from '../../services/readingGroups.js';
import { badRequest, conflict, notFound, onDuplicate } from '../../utils/httpError.js';
import { created, ok } from '../../utils/respond.js';
import { findClassForTeacher, requireActiveClass } from './scope.js';

// Teachers group their class's learners for guided reading (migration 015). Any
// teacher of the class (class or support) may change the groups while the class is
// active. Creating a group may use a device-made id, so a resend stores it once.

const NAME_TAKEN = 'Another group in this class has this name';

/** The group and its class, if the teacher teaches that class; otherwise 404. */
const findGroupForTeacher = async (groupId, user) => {
  const group = await ReadingGroup.find(groupId);
  if (!group || group.school_id !== user.schoolId) throw notFound('Group not found');
  const klass = await ClassModel.findForTeacher(group.class_id, user.userId);
  if (!klass) throw notFound('Group not found');
  return { group, klass };
};

/** Every id must be a learner currently in the class. */
const requireClassLearners = async (klass, learnerIds = []) => {
  const current = new Set((await ClassModel.learners(klass.class_id)).map((l) => l.learner_id));
  if (learnerIds.some((id) => !current.has(id))) {
    throw badRequest('Some of these learners aren’t in this class', {
      errors: [{ path: 'learner_ids', msg: 'Choose learners from this class' }],
    });
  }
  return [...new Set(learnerIds)];
};

// GET /api/teacher/classes/:classId/reading-groups
export const listGroups = async (req, res) => {
  const klass = await findClassForTeacher(req.params.classId, req.user.userId);
  ok(res, await classGroupsView(klass, req.user, { suggest: klass.is_active }));
};

// POST /api/teacher/classes/:classId/reading-groups { id?, name, focus_skill?, notes?, learner_ids? }
export const createGroup = async (req, res) => {
  const { user } = req;
  const klass = await findClassForTeacher(req.params.classId, user.userId);
  const { id, name, focus_skill: focusSkill, notes } = req.body;

  if (id) {
    const existing = await ReadingGroup.find(id);
    if (existing) {
      if (existing.class_id !== klass.class_id) throw notFound('Group not found');
      return ok(res, { group: existing }, 'Already saved');
    }
  }
  requireActiveClass(klass);
  const learnerIds = await requireClassLearners(klass, req.body.learner_ids);

  const groupId = await withTransaction(async (client) => {
    const { id: newId } = await onDuplicate(
      ReadingGroup.create(
        { id, schoolId: user.schoolId, classId: klass.class_id, name: name.trim(), focusSkill, notes: notes?.trim() || null, createdBy: user.userId },
        client
      ),
      NAME_TAKEN
    );
    await ReadingGroup.setMembers({ group_id: newId, class_id: klass.class_id }, learnerIds, client);
    return newId;
  });
  created(res, { group: await ReadingGroup.find(groupId) }, 'Group added');
};

// POST /api/teacher/classes/:classId/reading-groups/suggested — create the suggested groups
// for a class with none yet. Sent again (or after someone made groups), it changes nothing.
export const createSuggestedGroups = async (req, res) => {
  const { user } = req;
  const klass = requireActiveClass(await findClassForTeacher(req.params.classId, user.userId));
  if ((await ReadingGroup.forClass(klass.class_id)).length > 0) {
    return ok(res, await classGroupsView(klass, user), 'This class already has reading groups');
  }

  const learners = await ClassModel.learners(klass.class_id);
  const profiles = await LiteracyAssessment.profiles(learners.map((l) => l.learner_id), { user, year: klass.academic_year });
  const { groups } = suggestGroups(profiles);
  if (groups.length === 0) throw badRequest('No learner in this class has a reading level yet. Assess their reading first.');

  await withTransaction(async (client) => {
    for (const g of groups) {
      const { id } = await ReadingGroup.create(
        { schoolId: user.schoolId, classId: klass.class_id, name: g.name, focusSkill: g.focus_skill, createdBy: user.userId },
        client
      );
      await ReadingGroup.setMembers({ group_id: id, class_id: klass.class_id }, g.learner_ids, client);
    }
  });
  created(res, await classGroupsView(klass, user), `${groups.length} groups added`);
};

// PUT /api/teacher/reading-groups/:groupId { name?, focus_skill?, notes?, updated_at? }
export const updateGroup = async (req, res) => {
  const { group, klass } = await findGroupForTeacher(req.params.groupId, req.user);
  requireActiveClass(klass);
  if (req.body.updated_at && new Date(req.body.updated_at).getTime() !== new Date(group.updated_at).getTime()) {
    throw conflict('Someone changed this group while you were editing it. Check the latest version and try again.', { group });
  }
  const { name, focus_skill: focusSkill, notes } = req.body;
  await onDuplicate(
    ReadingGroup.update(group.group_id, {
      name: name?.trim(),
      focus_skill: focusSkill,
      notes: notes === undefined ? undefined : notes?.trim() || null,
    }),
    NAME_TAKEN
  );
  ok(res, { group: await ReadingGroup.find(group.group_id) }, 'Group saved');
};

// PUT /api/teacher/reading-groups/:groupId/members { learner_ids } — sets who is in the group
export const setMembers = async (req, res) => {
  const { group, klass } = await findGroupForTeacher(req.params.groupId, req.user);
  requireActiveClass(klass);
  const learnerIds = await requireClassLearners(klass, req.body.learner_ids);
  await withTransaction((client) => ReadingGroup.setMembers(group, learnerIds, client));
  ok(res, { group: await ReadingGroup.find(group.group_id) }, 'Group saved');
};

// DELETE /api/teacher/reading-groups/:groupId — its learners become ungrouped
export const deleteGroup = async (req, res) => {
  const { group, klass } = await findGroupForTeacher(req.params.groupId, req.user);
  requireActiveClass(klass);
  await ReadingGroup.remove(group.group_id);
  ok(res, undefined, 'Group deleted');
};
