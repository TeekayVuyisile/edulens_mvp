// English phonics games for Grade R–3. The word list is school content: no learner
// names. The browser speaks `spoken` aloud (text-to-speech is imperfect for single
// sounds, which is why each sound is written the way we want it said).

export const GAMES = [
  { key: 'sound_match', name: 'Sound match', skill: 'letter_sounds', blurb: 'Listen, then tap the letter.' },
  { key: 'first_sound', name: 'First sound', skill: 'initial_sound', blurb: 'Tap the picture that starts with the sound.' },
  { key: 'blend', name: 'Blend it', skill: 'nonwords', blurb: 'Tap each sound, then tap the word.' },
  { key: 'word_builder', name: 'Word builder', skill: 'familiar_words', blurb: 'Tap the letters to make the word.' },
];

export const GAME_KEYS = GAMES.map((game) => game.key);

/** When the pathway is about reading a story, word builder is the closest game. */
const READING_SKILLS = ['oral_reading', 'reading_comprehension', 'listening_comprehension'];

export const SUGGEST = {
  ...Object.fromEntries(GAMES.map((game) => [game.skill, game.key])),
  ...Object.fromEntries(READING_SKILLS.map((skill) => [skill, 'word_builder'])),
};

export const WORDS = [
  { id: 'sun', word: 'sun', letters: ['s', 'u', 'n'], picture: 'sun' },
  { id: 'cat', word: 'cat', letters: ['c', 'a', 't'], picture: 'cat' },
  { id: 'dog', word: 'dog', letters: ['d', 'o', 'g'], picture: 'dog' },
  { id: 'hat', word: 'hat', letters: ['h', 'a', 't'], picture: 'hat' },
  { id: 'map', word: 'map', letters: ['m', 'a', 'p'], picture: 'map' },
  { id: 'pin', word: 'pin', letters: ['p', 'i', 'n'], picture: 'pin' },
  { id: 'bed', word: 'bed', letters: ['b', 'e', 'd'], picture: 'bed' },
  { id: 'cup', word: 'cup', letters: ['c', 'u', 'p'], picture: 'cup' },
  { id: 'bus', word: 'bus', letters: ['b', 'u', 's'], picture: 'bus' },
  { id: 'net', word: 'net', letters: ['n', 'e', 't'], picture: 'net' },
];

/** How text-to-speech should say an isolated sound. */
export const SPOKEN = {
  a: 'a', b: 'buh', c: 'kuh', d: 'duh', e: 'e', g: 'guh', h: 'huh',
  i: 'i', m: 'mmm', n: 'nnn', o: 'o', p: 'puh', s: 'sss', t: 'tuh', u: 'uh',
};

export const phonicsPack = () => ({
  language: 'English',
  games: GAMES,
  suggest: SUGGEST,
  words: WORDS,
  spoken: SPOKEN,
});
