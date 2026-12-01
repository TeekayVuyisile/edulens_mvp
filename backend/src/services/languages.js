// South Africa's official languages, spelt the way schools and the DBE write them.
// South African Sign Language became the 12th official language in 2023.
// The frontend keeps the same list in src/lib/languages.js.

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

/** A class's language of learning and teaching (LoLT). Literacy assessments and worksheets follow it. */
export const TEACHING_LANGUAGES = SA_LANGUAGES;

/** A learner's home language; "Other" covers learners whose home language isn't an official one. */
export const HOME_LANGUAGES = [...SA_LANGUAGES, 'Other'];

const ALIASES = {
  english: 'English', eng: 'English',
  afrikaans: 'Afrikaans', afr: 'Afrikaans',
  isindebele: 'isiNdebele', ndebele: 'isiNdebele',
  isixhosa: 'isiXhosa', xhosa: 'isiXhosa',
  isizulu: 'isiZulu', zulu: 'isiZulu',
  sepedi: 'Sepedi', pedi: 'Sepedi', 'northern sotho': 'Sepedi', 'sesotho sa leboa': 'Sepedi',
  sesotho: 'Sesotho', sotho: 'Sesotho', 'southern sotho': 'Sesotho',
  setswana: 'Setswana', tswana: 'Setswana',
  siswati: 'siSwati', swati: 'siSwati', swazi: 'siSwati',
  tshivenda: 'Tshivenda', venda: 'Tshivenda',
  xitsonga: 'Xitsonga', tsonga: 'Xitsonga',
  'south african sign language': 'South African Sign Language', sasl: 'South African Sign Language',
  'sign language': 'South African Sign Language',
  other: 'Other',
};

/**
 * "zulu", "ISIZULU", "Northern Sotho" → the official spelling; null for anything unknown.
 * Pass `allowed` to limit the result (e.g. TEACHING_LANGUAGES has no "Other").
 */
export const normaliseLanguage = (value, allowed = HOME_LANGUAGES) => {
  const key = String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const language = ALIASES[key] ?? null;
  return language && allowed.includes(language) ? language : null;
};
