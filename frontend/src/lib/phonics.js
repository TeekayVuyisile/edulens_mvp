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

/** Says a sound or a word with the browser voice. Isolated sounds are approximate. */
export const speak = (text) => {
  const synth = window.speechSynthesis;
  if (!synth || !text || typeof window.SpeechSynthesisUtterance !== 'function') return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-ZA';
  utterance.rate = 0.8;
  synth.speak(utterance);
};

export const GAME_LABELS = {
  sound_match: 'Sound match',
  first_sound: 'First sound',
  blend: 'Blend it',
  word_builder: 'Word builder',
};
