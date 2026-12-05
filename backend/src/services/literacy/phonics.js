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

/**
 * Every word has a picture (frontend components/phonics/PhonicsPicture.jsx) and is split
 * into the sounds a child hears (`letters`: one grapheme each, so "fish" is f-i-sh).
 * `short` words are three sounds with one letter each (levels 1 and 2 of every game);
 * `long` words have a blend (frog) or a digraph (ship, duck, bell) and come in at level 3.
 * Words whose pictures could be named two ways are left out: mug (cup), fin (fish), hen
 * (chicken), rat (mouse), jet (plane), bug (ladybird), nut (acorn).
 */
export const WORDS = [
  { id: 'sun', word: 'sun', letters: ['s', 'u', 'n'], picture: 'sun', kind: 'short' },
  { id: 'cat', word: 'cat', letters: ['c', 'a', 't'], picture: 'cat', kind: 'short' },
  { id: 'dog', word: 'dog', letters: ['d', 'o', 'g'], picture: 'dog', kind: 'short' },
  { id: 'hat', word: 'hat', letters: ['h', 'a', 't'], picture: 'hat', kind: 'short' },
  { id: 'map', word: 'map', letters: ['m', 'a', 'p'], picture: 'map', kind: 'short' },
  { id: 'pin', word: 'pin', letters: ['p', 'i', 'n'], picture: 'pin', kind: 'short' },
  { id: 'bed', word: 'bed', letters: ['b', 'e', 'd'], picture: 'bed', kind: 'short' },
  { id: 'cup', word: 'cup', letters: ['c', 'u', 'p'], picture: 'cup', kind: 'short' },
  { id: 'bus', word: 'bus', letters: ['b', 'u', 's'], picture: 'bus', kind: 'short' },
  { id: 'net', word: 'net', letters: ['n', 'e', 't'], picture: 'net', kind: 'short' },
  { id: 'bag', word: 'bag', letters: ['b', 'a', 'g'], picture: 'bag', kind: 'short' },
  { id: 'fan', word: 'fan', letters: ['f', 'a', 'n'], picture: 'fan', kind: 'short' },
  { id: 'jam', word: 'jam', letters: ['j', 'a', 'm'], picture: 'jam', kind: 'short' },
  { id: 'van', word: 'van', letters: ['v', 'a', 'n'], picture: 'van', kind: 'short' },
  { id: 'pan', word: 'pan', letters: ['p', 'a', 'n'], picture: 'pan', kind: 'short' },
  { id: 'cap', word: 'cap', letters: ['c', 'a', 'p'], picture: 'cap', kind: 'short' },
  { id: 'pen', word: 'pen', letters: ['p', 'e', 'n'], picture: 'pen', kind: 'short' },
  { id: 'leg', word: 'leg', letters: ['l', 'e', 'g'], picture: 'leg', kind: 'short' },
  { id: 'web', word: 'web', letters: ['w', 'e', 'b'], picture: 'web', kind: 'short' },
  { id: 'ten', word: 'ten', letters: ['t', 'e', 'n'], picture: 'ten', kind: 'short' },
  { id: 'pig', word: 'pig', letters: ['p', 'i', 'g'], picture: 'pig', kind: 'short' },
  { id: 'lid', word: 'lid', letters: ['l', 'i', 'd'], picture: 'lid', kind: 'short' },
  { id: 'bin', word: 'bin', letters: ['b', 'i', 'n'], picture: 'bin', kind: 'short' },
  { id: 'six', word: 'six', letters: ['s', 'i', 'x'], picture: 'six', kind: 'short' },
  { id: 'zip', word: 'zip', letters: ['z', 'i', 'p'], picture: 'zip', kind: 'short' },
  { id: 'lip', word: 'lip', letters: ['l', 'i', 'p'], picture: 'lip', kind: 'short' },
  { id: 'pot', word: 'pot', letters: ['p', 'o', 't'], picture: 'pot', kind: 'short' },
  { id: 'log', word: 'log', letters: ['l', 'o', 'g'], picture: 'log', kind: 'short' },
  { id: 'box', word: 'box', letters: ['b', 'o', 'x'], picture: 'box', kind: 'short' },
  { id: 'fox', word: 'fox', letters: ['f', 'o', 'x'], picture: 'fox', kind: 'short' },
  { id: 'mop', word: 'mop', letters: ['m', 'o', 'p'], picture: 'mop', kind: 'short' },
  { id: 'jug', word: 'jug', letters: ['j', 'u', 'g'], picture: 'jug', kind: 'short' },
  { id: 'rug', word: 'rug', letters: ['r', 'u', 'g'], picture: 'rug', kind: 'short' },
  { id: 'frog', word: 'frog', letters: ['f', 'r', 'o', 'g'], picture: 'frog', kind: 'long' },
  { id: 'drum', word: 'drum', letters: ['d', 'r', 'u', 'm'], picture: 'drum', kind: 'long' },
  { id: 'crab', word: 'crab', letters: ['c', 'r', 'a', 'b'], picture: 'crab', kind: 'long' },
  { id: 'flag', word: 'flag', letters: ['f', 'l', 'a', 'g'], picture: 'flag', kind: 'long' },
  { id: 'hand', word: 'hand', letters: ['h', 'a', 'n', 'd'], picture: 'hand', kind: 'long' },
  { id: 'tent', word: 'tent', letters: ['t', 'e', 'n', 't'], picture: 'tent', kind: 'long' },
  { id: 'nest', word: 'nest', letters: ['n', 'e', 's', 't'], picture: 'nest', kind: 'long' },
  { id: 'lamp', word: 'lamp', letters: ['l', 'a', 'm', 'p'], picture: 'lamp', kind: 'long' },
  { id: 'fish', word: 'fish', letters: ['f', 'i', 'sh'], picture: 'fish', kind: 'long' },
  { id: 'ship', word: 'ship', letters: ['sh', 'i', 'p'], picture: 'ship', kind: 'long' },
  { id: 'shell', word: 'shell', letters: ['sh', 'e', 'll'], picture: 'shell', kind: 'long' },
  { id: 'duck', word: 'duck', letters: ['d', 'u', 'ck'], picture: 'duck', kind: 'long' },
  { id: 'sock', word: 'sock', letters: ['s', 'o', 'ck'], picture: 'sock', kind: 'long' },
  { id: 'bell', word: 'bell', letters: ['b', 'e', 'll'], picture: 'bell', kind: 'long' },
  { id: 'doll', word: 'doll', letters: ['d', 'o', 'll'], picture: 'doll', kind: 'long' },
];

/** How text-to-speech should say an isolated sound. */
export const SPOKEN = {
  a: 'a', b: 'buh', c: 'kuh', d: 'duh', e: 'e', f: 'fff', g: 'guh', h: 'huh', i: 'i',
  j: 'juh', l: 'lll', m: 'mmm', n: 'nnn', o: 'o', p: 'puh', r: 'rrr', s: 'sss', t: 'tuh',
  u: 'uh', v: 'vvv', w: 'wuh', x: 'ks', z: 'zzz', sh: 'shh', ck: 'kuh', ll: 'lll',
};

/** Each game has three levels; see makeRounds in frontend/src/lib/phonics.js. */
export const LEVELS = [1, 2, 3];

export const phonicsPack = () => ({
  language: 'English',
  games: GAMES,
  suggest: SUGGEST,
  levels: LEVELS,
  words: WORDS,
  spoken: SPOKEN,
});
