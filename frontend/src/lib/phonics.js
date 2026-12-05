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

const others = (words, word, count) => words.filter((item) => item.id !== word.id).slice(0, count);

/** Five turns. `random` is injectable so a test can keep the order still. */
export const makeRounds = (game, words, { count = 5, random = Math.random } = {}) => {
  if (!words?.length) return [];
  const chosen = shuffle(words, random).slice(0, count);
  return chosen.map((word) => {
    const sound = word.letters[0];
    if (game === 'sound_match') {
      const rest = [...new Set(words.map((item) => item.letters[0]))].filter((letter) => letter !== sound);
      return { id: word.id, sound, choices: shuffle([sound, ...rest.slice(0, 3)], random) };
    }
    if (game === 'first_sound') {
      return { id: word.id, sound, choices: shuffle([word, ...others(words, word, 2)], random) };
    }
    if (game === 'blend') {
      return {
        id: word.id,
        sounds: word.letters,
        choices: shuffle([word, ...others(words, word, 2)], random),
      };
    }
    const extra = [...new Set(words.flatMap((item) => item.letters))].find((letter) => !word.letters.includes(letter));
    return {
      id: word.id,
      picture: word.picture,
      word: word.word,
      letters: word.letters,
      tiles: shuffle([...word.letters, extra], random),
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
