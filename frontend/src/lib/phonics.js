// Builds the five turns of a phonics game from the pack the server sends.
// The pack is school content (words and how to say each sound). Nothing here is a learner's answer.

const shuffle = (items, random) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const first = (word) => word.letters[0];
const last = (word) => word.letters[word.letters.length - 1];
const isShort = (word) => (word.kind ?? 'short') === 'short';
const shared = (a, b) => first(a) === first(b) || last(a) === last(b) || a.letters[1] === b.letters[1];

/** The sounds a beginner meets first (the "s a t p i n" order most schools teach). */
export const STARTER_SOUNDS = ['s', 'a', 't', 'p', 'i', 'n', 'm', 'd'];

/**
 * What changes from level to level. `pool` is which words the turns use: `starter` (short
 * words starting with a starter sound), `short` (three sounds, one letter each), `long`
 * (blends and digraphs: frog, ship, duck) or `all`. `choices` is how many answers are
 * shown, `spare` how many extra letter tiles word builder adds, `similar` picks wrong
 * answers that look or sound alike, and `end` asks for the last sound instead of the first.
 */
export const LEVEL_RULES = {
  sound_match: { 1: { pool: 'starter', choices: 3 }, 2: { pool: 'short', choices: 4 }, 3: { pool: 'long', choices: 4 } },
  first_sound: { 1: { pool: 'short', choices: 3 }, 2: { pool: 'short', choices: 4 }, 3: { pool: 'all', choices: 3, end: true } },
  blend: { 1: { pool: 'short', choices: 3 }, 2: { pool: 'short', choices: 4, similar: true }, 3: { pool: 'long', choices: 3, similar: true } },
  word_builder: { 1: { pool: 'short', spare: 1 }, 2: { pool: 'short', spare: 3 }, 3: { pool: 'long', spare: 2 } },
};

const poolFor = (words, pool, count) => {
  const short = words.filter(isShort);
  const picked = {
    starter: short.filter((w) => STARTER_SOUNDS.includes(first(w))),
    short,
    long: words.filter((w) => !isShort(w)),
    all: words,
  }[pool];
  // A short word list (an older pack, or a test) falls back rather than dealing no turns.
  return picked.length >= Math.min(count, words.length) ? picked : words;
};

/**
 * Wrong answers for a picture turn. `key` (first or last sound) must differ from the
 * answer's, so only one picture can be right; `similar` puts look-alike words first.
 */
const distractors = (pool, word, count, random, { key, similar } = {}) => {
  let rest = shuffle(pool.filter((w) => w.id !== word.id && (!key || key(w) !== key(word))), random);
  if (similar) rest = [...rest.filter((w) => shared(w, word)), ...rest.filter((w) => !shared(w, word))];
  const seen = new Set();
  const out = [];
  for (const w of rest) {
    if (out.length === count) break;
    const k = key ? key(w) : w.word;
    if (seen.has(k) || w.word === word.word) continue;
    seen.add(k);
    out.push(w);
  }
  return out;
};

/** The game's rules for a level (1–3; anything else is level 1). */
export const levelRules = (game, level) => LEVEL_RULES[game]?.[level] ?? LEVEL_RULES[game]?.[1] ?? {};

/** Five turns at a level. `random` is injectable so a test can keep the order still. */
export const makeRounds = (game, words, { level = 1, count = 5, random = Math.random } = {}) => {
  if (!words?.length) return [];
  const rules = levelRules(game, level);
  const pool = poolFor(words, rules.pool ?? 'short', count);
  const chosen = shuffle(pool, random).slice(0, count);
  return chosen.map((word) => {
    if (game === 'sound_match') {
      const sound = first(word);
      const from = rules.pool === 'starter' ? STARTER_SOUNDS : [...new Set(pool.concat(rules.pool === 'long' ? words : []).map(first))];
      const rest = shuffle(from.filter((letter) => letter !== sound), random);
      return { id: word.id, sound, choices: shuffle([sound, ...rest.slice(0, (rules.choices ?? 4) - 1)], random) };
    }
    if (game === 'first_sound') {
      const key = rules.end ? last : first;
      return {
        id: word.id,
        sound: key(word),
        end: Boolean(rules.end),
        choices: shuffle([word, ...distractors(pool, word, (rules.choices ?? 3) - 1, random, { key })], random),
      };
    }
    if (game === 'blend') {
      return {
        id: word.id,
        sounds: word.letters,
        choices: shuffle([word, ...distractors(pool, word, (rules.choices ?? 3) - 1, random, { similar: rules.similar })], random),
      };
    }
    // Spare tiles never overlap the word's sounds (no "l" beside "ll", no "s" or "h" beside "sh").
    const overlaps = (tile) => word.letters.some((sound) => sound.includes(tile) || tile.includes(sound));
    const spares = shuffle([...new Set(pool.flatMap((item) => item.letters))].filter((tile) => !overlaps(tile)), random);
    return {
      id: word.id,
      picture: word.picture,
      word: word.word,
      letters: word.letters,
      tiles: shuffle([...word.letters, ...spares.slice(0, rules.spare ?? 1)], random),
    };
  });
};

export const SUGGEST = {
  letter_sounds: 'sound_match',
  initial_sound: 'first_sound',
  nonwords: 'blend',
  familiar_words: 'word_builder',
  oral_reading: 'word_builder',
  reading_comprehension: 'word_builder',
  listening_comprehension: 'word_builder',
};

export const gameForSkill = (pack, skill) => pack?.suggest?.[skill] ?? SUGGEST[skill] ?? 'sound_match';

export const gameByKey = (pack, key) => pack?.games?.find((game) => game.key === key) ?? null;

/**
 * Says one or more lines in turn with the browser voice (an instruction, then the sound).
 * Anything already being said stops first. `onDone` runs when the last line ends (or at
 * once when the browser can't speak), so a speaker button can pulse while it talks.
 * Isolated sounds are approximate.
 */
export const speakAll = (lines, { onDone } = {}) => {
  const texts = lines.filter(Boolean);
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!synth || !texts.length || typeof window.SpeechSynthesisUtterance !== 'function') {
    onDone?.();
    return;
  }
  synth.cancel();
  texts.forEach((text, index) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-ZA';
    utterance.rate = 0.8;
    utterance.pitch = 1.1;
    if (index === texts.length - 1 && onDone) {
      utterance.onend = onDone;
      utterance.onerror = onDone;
    }
    synth.speak(utterance);
  });
};

/** Says a sound or a word with the browser voice. */
export const speak = (text, options) => speakAll([text], options);

/** What each game asks, said aloud at the start so a child who can't read yet can play. */
export const INSTRUCTIONS = {
  sound_match: 'Listen. Tap the letter you hear.',
  first_sound: 'Listen. Tap the picture that starts with this sound.',
  blend: 'Tap each sound. Then tap the word.',
  word_builder: 'Tap the letters to make the word.',
};

/** The instruction for a game at a level (first sound's level 3 asks for the last sound). */
export const instructionFor = (game, level) =>
  game === 'first_sound' && levelRules(game, level).end ? 'Listen. Tap the picture that ends with this sound.' : INSTRUCTIONS[game];

/** A level opens once the one before it earned at least this many stars. */
export const UNLOCK_AT = 2;
export const LEVELS = [1, 2, 3];

/**
 * The level a child is up to in a game, from its best stars per level ({ 1: 3, 2: 1 }):
 * the one after the highest level passed. A teacher may have started a child higher up,
 * so passing level 2 opens level 3 even if level 1 was never played.
 */
export const unlockedLevel = (levels = {}) => {
  const passed = LEVELS.filter((level) => (levels[level] ?? 0) >= UNLOCK_AT);
  return Math.min(LEVELS.length, (passed.at(-1) ?? 0) + 1);
};

/** A level from the address bar: 1, 2 or 3, else 1. */
export const parseLevel = (value) => (LEVELS.includes(Number(value)) ? Number(value) : 1);

export const GAME_LABELS = {
  sound_match: 'Sound match',
  first_sound: 'First sound',
  blend: 'Blend it',
  word_builder: 'Word builder',
};

/**
 * How many big stars a finished game earns: 3 for every turn right first time, 2 for most
 * of them, and always at least 1, because finishing a game is worth a star.
 */
export const gameRating = (correct, played) => (correct === played ? 3 : correct >= Math.ceil(played * 0.6) ? 2 : 1);

/** Each game's colour world, on the play map and in the game itself (styles/games.css). */
export const GAME_WORLDS = { sound_match: 'sky', first_sound: 'sun', blend: 'mint', word_builder: 'berry' };

/** Star totals at which a new sticker is unlocked in the star jar. */
export const STICKER_STEPS = [5, 15, 30, 50, 80, 120, 170, 230];

/** How many stickers `total` stars have unlocked, and how far it is to the next one. */
export const stickerProgress = (total) => {
  const earned = STICKER_STEPS.filter((step) => total >= step).length;
  const next = STICKER_STEPS[earned] ?? null;
  const from = STICKER_STEPS[earned - 1] ?? 0;
  return { earned, next, toGo: next ? next - total : 0, fill: next ? (total - from) / (next - from) : 1 };
};

/** Where Zizi waits on the map: the suggested game, else the first without 3 stars. */
export const nextGame = (games, best = {}, suggested = null) =>
  (suggested && games.some((g) => g.key === suggested) ? suggested : null) ??
  games.find((g) => (best[g.key] ?? 0) < 3)?.key ??
  games[0]?.key;
