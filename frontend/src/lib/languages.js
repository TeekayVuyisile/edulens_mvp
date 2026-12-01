// South Africa's official languages, the same list as backend/src/services/languages.js.

export const SA_LANGUAGES = [
  'English',
  'Afrikaans',
  'isiNdebele',
  'isiXhosa',
  'isiZulu',
  'Sepedi',
  'Sesotho',
  'Setswana',
  'siSwati',
  'Tshivenda',
  'Xitsonga',
  'South African Sign Language',
];

/** A class's language of learning and teaching. */
export const TEACHING_LANGUAGES = SA_LANGUAGES;

/** A learner's home language ("Other" for languages that aren't official ones). */
export const HOME_LANGUAGES = [...SA_LANGUAGES, 'Other'];
