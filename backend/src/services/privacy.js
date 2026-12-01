// Privacy settings shared by the API, the retention job and the privacy notice.

/** Bump when the privacy notice changes in a way parents should see again. */
export const PRIVACY_NOTICE_VERSION = '2026-12';

/** Years a learner's record is kept after they leave before it is anonymised. */
export const retentionYears = () => {
  const years = Number.parseInt(process.env.DATA_RETENTION_YEARS, 10);
  return Number.isInteger(years) && years > 0 ? years : 10;
};

/**
 * What parents are asked to agree to, per child.
 *   data_processing  keeping and using the child's record in Edulens
 *   messaging        messages and email notifications about the child (per parent)
 *   ai_materials     AI-made learning materials for the child's class
 */
export const CONSENT_PURPOSES = ['data_processing', 'messaging', 'ai_materials'];

export const CONSENT_LABELS = {
  data_processing: 'Keeping and using the record',
  messaging: 'Messages and email',
  ai_materials: 'AI learning materials',
};
