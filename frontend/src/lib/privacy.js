// What parents are asked to agree to, in their words. The API checks the same keys
// (backend/src/services/privacy.js).

export const CONSENT_PURPOSES = [
  {
    key: 'data_processing',
    label: 'School record',
    question: (child, school) => `May ${school} keep and use ${child}’s school record in Edulens?`,
    help: 'Name, class, marks and teachers’ comments, so teachers can follow progress and you can see it here. Support and medical notes are seen only by school staff.',
  },
  {
    key: 'messaging',
    label: 'Messages and email',
    question: (child) => `May the school send you messages and email notifications about ${child}?`,
    help: 'Only you are affected: another parent makes their own choice. If you say no, you can still read announcements in the app.',
  },
  {
    key: 'ai_materials',
    label: 'AI learning materials',
    question: (child) => `May teachers use AI to make learning materials for ${child}’s class?`,
    help: 'The AI is given the topic, grade and language only. Your child’s name, marks and other details are never sent to it.',
  },
];

/** "Given", "Declined" or "Not answered" for a consent row (or null). */
export const consentStatus = (row) => {
  if (!row) return { label: 'Not answered', tone: 'neutral' };
  return row.granted ? { label: 'Given', tone: 'success' } : { label: 'Declined', tone: 'warning' };
};
