// Shared helpers for messages, announcements and notifications.

/** Roles that use messaging (the super admin has no messages). */
export const MESSAGING_ROLES = ['parent', 'teacher', 'school_admin'];

const BASE = { parent: '/parent', teacher: '/teacher', school_admin: '/school-admin' };

/** '/teacher/messages', '/parent/messages/abc', '/school-admin/announcements/xyz' */
export const messagesPath = (role, conversationId) =>
  `${BASE[role]}/messages${conversationId ? `/${conversationId}` : ''}`;
export const announcementPath = (role, announcementId) => `${BASE[role]}/announcements/${announcementId}`;

/** Where a member of staff opens a learner's record. */
export const learnerRecordPath = (role, learnerId) =>
  role === 'school_admin' ? `/school-admin/learners/${learnerId}` : `/teacher/learners/${learnerId}`;

export const SENDER_ROLES = { parent: 'Parent', teacher: 'Teacher', school_admin: 'School office' };

/** Who else can read a conversation, said plainly to whoever is looking at it. */
export const VISIBILITY_NOTE = {
  parent: 'Your child’s teachers and the school office can read this conversation.',
  teacher: 'The learner’s other teachers and the school office can read this conversation.',
  school_admin: 'Your school’s admins can read every conversation. The learner’s teachers see your replies.',
};

/** A new id for a message or announcement, so a resend after a dropped connection is stored once. */
export const newDeviceId = () =>
  globalThis.crypto?.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });

export const MESSAGE_MAX = 2000;
export const ANNOUNCEMENT_MAX = 4000;
