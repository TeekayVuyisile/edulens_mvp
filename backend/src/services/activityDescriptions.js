// Turns activity_logs.action_type ("METHOD /path") into a sentence for feeds.
// IDs in paths are matched by [^/]+ so the patterns stay readable.

const ID = '[^/]+';

const PATTERNS = [
  ['POST', '/api/auth/login', 'Signed in'],
  ['POST', '/api/auth/reset-password', 'Reset their password'],
  ['PUT', '/api/auth/profile', 'Updated their profile'],
  ['POST', '/api/auth/change-password', 'Changed their password'],

  ['POST', '/api/super-admin/schools', 'Added a school'],
  ['PUT', `/api/super-admin/schools/${ID}`, 'Updated school details'],
  ['PATCH', `/api/super-admin/schools/${ID}/status`, 'Changed a school’s status'],
  ['DELETE', `/api/super-admin/schools/${ID}`, 'Deleted a school'],
  ['POST', `/api/super-admin/schools/${ID}/admins`, 'Invited a school admin'],
  ['POST', `/api/super-admin/schools/${ID}/curricula`, 'Assigned a curriculum to a school'],
  ['DELETE', `/api/super-admin/schools/${ID}/curricula/${ID}`, 'Removed a curriculum from a school'],
  ['POST', '/api/super-admin/curricula', 'Added a curriculum'],
  ['POST', `/api/super-admin/curricula/${ID}/subjects`, 'Added a subject'],
  ['POST', `/api/super-admin/subjects/${ID}/topics`, 'Added a topic'],
  ['PUT', `/api/super-admin/curricula/${ID}`, 'Updated a curriculum'],
  ['PATCH', `/api/super-admin/curricula/${ID}/status`, 'Changed a curriculum’s status'],
  ['DELETE', `/api/super-admin/curricula/${ID}`, 'Deleted a curriculum'],
  ['PUT', `/api/super-admin/subjects/${ID}`, 'Updated a subject'],
  ['PATCH', `/api/super-admin/subjects/${ID}/status`, 'Changed a subject’s status'],
  ['DELETE', `/api/super-admin/subjects/${ID}`, 'Deleted a subject'],
  ['PUT', `/api/super-admin/topics/${ID}`, 'Updated a topic'],
  ['PATCH', `/api/super-admin/topics/${ID}/status`, 'Changed a topic’s status'],
  ['DELETE', `/api/super-admin/topics/${ID}`, 'Deleted a topic'],
  ['PUT', `/api/super-admin/users/${ID}`, 'Updated a user'],
  ['POST', '/api/super-admin/users', 'Invited a user'],
  ['PATCH', `/api/super-admin/users/${ID}/status`, 'Changed a user’s status'],
  ['POST', `/api/super-admin/users/${ID}/account-link`, 'Sent an account link'],
  ['POST', '/api/super-admin/literacy/forms', 'Added a literacy form'],
  ['PUT', `/api/super-admin/literacy/forms/${ID}`, 'Updated a literacy form'],
  ['PUT', `/api/super-admin/literacy/forms/${ID}/subtasks/${ID}`, 'Edited a literacy form'],
  ['DELETE', `/api/super-admin/literacy/forms/${ID}/subtasks/${ID}`, 'Edited a literacy form'],
  ['PATCH', `/api/super-admin/literacy/forms/${ID}/status`, 'Published or archived a literacy form'],
  ['POST', `/api/super-admin/literacy/forms/${ID}/copy`, 'Copied a literacy form'],
  ['DELETE', `/api/super-admin/literacy/forms/${ID}`, 'Deleted a literacy form'],
  ['PUT', '/api/super-admin/literacy/benchmarks', 'Changed a literacy benchmark'],
  ['POST', '/api/super-admin/literacy/activities', 'Added a learning activity'],
  ['PUT', `/api/super-admin/literacy/activities/${ID}`, 'Edited a learning activity'],
  ['PATCH', `/api/super-admin/literacy/activities/${ID}/status`, 'Archived or restored a learning activity'],
  ['DELETE', `/api/super-admin/literacy/activities/${ID}`, 'Deleted a learning activity'],
  ['DELETE', `/api/super-admin/literacy/benchmarks/${ID}`, 'Removed a literacy benchmark'],

  ['POST', '/api/school-admin/teachers', 'Invited a teacher'],
  ['PUT', `/api/school-admin/teachers/${ID}`, 'Updated a teacher'],
  ['PATCH', `/api/school-admin/teachers/${ID}/status`, 'Changed a teacher’s status'],
  ['POST', `/api/school-admin/teachers/${ID}/account-link`, 'Sent a teacher an account link'],
  ['POST', '/api/school-admin/learners', 'Added a learner'],
  ['POST', '/api/school-admin/learners/import', 'Imported learners'],
  ['PUT', `/api/school-admin/learners/${ID}`, 'Updated a learner'],
  ['PATCH', `/api/school-admin/learners/${ID}/status`, 'Changed a learner’s status'],
  ['PATCH', `/api/school-admin/learners/${ID}/class`, 'Moved a learner to another class'],
  ['DELETE', `/api/school-admin/learners/${ID}`, 'Deleted a learner'],
  ['POST', `/api/school-admin/learners/${ID}/guardians`, 'Invited a parent'],
  ['DELETE', `/api/school-admin/learners/${ID}/guardians/${ID}`, 'Removed a parent’s access'],
  ['POST', `/api/school-admin/learners/${ID}/guardians/${ID}/account-link`, 'Sent a parent an account link'],
  ['POST', `/api/school-admin/learners/${ID}/consents`, 'Recorded a consent form'],
  ['PUT', '/api/school-admin/privacy/information-officer', 'Set the Information Officer'],
  ['POST', '/api/school-admin/privacy/anonymise', 'Anonymised old records'],
  ['POST', '/api/school-admin/classes', 'Created a class'],
  ['PUT', `/api/school-admin/classes/${ID}`, 'Updated a class'],
  ['PATCH', `/api/school-admin/classes/${ID}/status`, 'Changed a class’s status'],
  ['DELETE', `/api/school-admin/classes/${ID}`, 'Deleted a class'],
  ['POST', `/api/school-admin/classes/${ID}/teachers`, 'Assigned a teacher to a class'],
  ['DELETE', `/api/school-admin/classes/${ID}/teachers/${ID}`, 'Removed a teacher from a class'],
  ['POST', `/api/school-admin/classes/${ID}/learners`, 'Placed learners in a class'],
  ['DELETE', `/api/school-admin/classes/${ID}/learners/${ID}`, 'Took a learner out of a class'],

  ['POST', '/api/school-admin/year-end/next-classes', 'Set up next year’s classes'],
  ['POST', '/api/school-admin/year-end/complete', 'Closed the academic year'],

  ['POST', '/api/teacher/assessments', 'Created an assessment'],
  ['PUT', `/api/teacher/assessments/${ID}`, 'Updated an assessment'],
  ['DELETE', `/api/teacher/assessments/${ID}`, 'Deleted an assessment'],
  ['PUT', `/api/teacher/assessments/${ID}/marks`, 'Recorded marks'],
  ['POST', `/api/teacher/assessments/${ID}/resources`, 'Added a resource to an assessment'],
  ['DELETE', `/api/teacher/assessments/${ID}/resources/${ID}`, 'Removed an assessment resource'],
  ['POST', `/api/teacher/classes/${ID}/learners`, 'Added a learner to their class'],
  ['POST', `/api/teacher/classes/${ID}/learners/import`, 'Imported learners into their class'],
  ['PUT', `/api/teacher/learners/${ID}`, 'Updated a learner'],
  ['POST', '/api/teacher/literacy/assessments', 'Recorded a literacy assessment'],
  ['DELETE', `/api/teacher/literacy/assessments/${ID}`, 'Deleted a literacy result'],
  ['POST', `/api/teacher/classes/${ID}/reading-groups`, 'Added a reading group'],
  ['POST', `/api/teacher/classes/${ID}/reading-groups/suggested`, 'Set up reading groups for a class'],
  ['PUT', `/api/teacher/reading-groups/${ID}`, 'Edited a reading group'],
  ['PUT', `/api/teacher/reading-groups/${ID}/members`, 'Changed who is in a reading group'],
  ['DELETE', `/api/teacher/reading-groups/${ID}`, 'Deleted a reading group'],
  ['POST', `/api/teacher/learners/${ID}/pathway`, 'Started a learning pathway'],
  ['POST', `/api/teacher/classes/${ID}/pathways`, 'Started learning pathways for a group'],
  ['POST', `/api/teacher/pathways/${ID}/replan`, 'Updated a learning pathway'],
  ['POST', `/api/teacher/pathways/${ID}/close`, 'Closed a learning pathway'],
  ['POST', `/api/teacher/pathways/${ID}/steps`, 'Added an activity to a pathway'],
  ['PUT', `/api/teacher/pathways/${ID}/steps/${ID}`, 'Updated a pathway activity'],
  ['POST', `/api/teacher/reading-groups/${ID}/activities/${ID}/done`, 'Marked a group activity done'],
  ['POST', '/api/teacher/worksheets/generate', 'Generated a worksheet'],
  ['POST', '/api/teacher/worksheets/library', 'Saved a worksheet to the library'],
  ['PUT', `/api/teacher/worksheets/library/${ID}`, 'Edited a worksheet'],
  ['DELETE', `/api/teacher/worksheets/library/${ID}`, 'Deleted a worksheet'],
  ['POST', '/api/teacher/worksheets/sets/generate', 'Generated a worksheet set'],
  ['POST', '/api/teacher/worksheets/sets', 'Saved a worksheet set'],
  ['PUT', `/api/teacher/worksheets/sets/${ID}`, 'Edited a worksheet set'],
  ['DELETE', `/api/teacher/worksheets/sets/${ID}`, 'Deleted a worksheet set'],
  ['POST', `/api/teacher/worksheets/library/${ID}/attempts`, 'Recorded a worksheet a learner completed'],
  ['POST', `/api/teacher/learners/${ID}/phonics/sessions`, 'Played a phonics game with a learner'],
  ['POST', `/api/parent/children/${ID}/phonics/sessions`, 'Played a phonics game at home'],
  ['PUT', `/api/parent/consents/${ID}`, 'Answered the consent questions'],
  ['PUT', `/api/teacher/learners/${ID}/term-report`, 'Wrote a term report comment'],
  ['PUT', `/api/school-admin/learners/${ID}/term-report`, 'Wrote a term report comment'],

  ['POST', '/api/messages/conversations', 'Started a conversation'],
  ['POST', `/api/messages/conversations/${ID}/messages`, 'Sent a message'],
  ['PATCH', `/api/messages/conversations/${ID}/messages/${ID}`, 'Edited a message'],
  ['DELETE', `/api/messages/conversations/${ID}/messages/${ID}`, 'Deleted a message'],
  ['POST', '/api/messages/announcements', 'Sent an announcement'],
].map(([method, path, label]) => ({ method, regex: new RegExp(`^${path}$`), label }));

const VERBS = { POST: 'Created', PUT: 'Updated', PATCH: 'Updated', DELETE: 'Deleted' };

/** "PATCH /api/super-admin/schools/abc/status" → "Changed a school’s status". */
export const describeActivity = (actionType = '') => {
  const [method, rawPath = ''] = actionType.split(' ');
  const path = rawPath.split('?')[0];
  const match = PATTERNS.find((p) => p.method === method && p.regex.test(path));
  if (match) return match.label;

  // Fallback: "Updated classes" from the last non-id segment.
  const resource = path
    .split('/')
    .filter((part) => part && part !== 'api' && !/^[0-9a-f-]{36}$/i.test(part))
    .pop();
  return `${VERBS[method] ?? method} ${resource?.replace(/-/g, ' ') ?? 'record'}`;
};
