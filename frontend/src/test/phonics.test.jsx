import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { PICTURE_NAMES } from '../components/phonics/pictures';
import { makeRounds, nextGame, stickerProgress, unlockedLevel } from '../lib/phonics';
import { mockApi, renderApp, TEACHER } from './utils';

const ok = (data) => ({ status: 'success', data });

const WORDS = [
  { id: 'sun', word: 'sun', letters: ['s', 'u', 'n'], picture: 'sun' },
  { id: 'cat', word: 'cat', letters: ['c', 'a', 't'], picture: 'cat' },
  { id: 'dog', word: 'dog', letters: ['d', 'o', 'g'], picture: 'dog' },
  { id: 'map', word: 'map', letters: ['m', 'a', 'p'], picture: 'map' },
];

const PACK = {
  games: [
    { key: 'sound_match', name: 'Sound match', skill: 'letter_sounds', blurb: 'Listen, then tap the letter.' },
    { key: 'first_sound', name: 'First sound', skill: 'initial_sound', blurb: 'Tap the picture.' },
    { key: 'blend', name: 'Blend it', skill: 'nonwords', blurb: 'Tap the sounds.' },
    { key: 'word_builder', name: 'Word builder', skill: 'familiar_words', blurb: 'Tap the letters.' },
  ],
  suggest: { letter_sounds: 'sound_match' },
  words: WORDS,
  spoken: { s: 'sss', c: 'kuh', a: 'a', t: 'tuh', u: 'uh', n: 'nnn', d: 'duh', o: 'o', g: 'guh', m: 'mmm', p: 'puh' },
};

describe('phonics rounds', () => {
  it('builds a sound-match turn whose answer is one of the letters', () => {
    const [round] = makeRounds('sound_match', WORDS, { count: 1, random: () => 0 });
    expect(round.choices).toContain(round.sound);
    expect(new Set(round.choices).size).toBe(round.choices.length);
  });
});

describe('word list', () => {
  it('has a picture for every word the server sends', () => {
    const source = readFileSync(resolve(process.cwd(), '../backend/src/services/literacy/phonics.js'), 'utf8');
    const pictures = [...source.matchAll(/picture: '([a-z]+)'/g)].map((m) => m[1]);
    expect(pictures.length).toBeGreaterThanOrEqual(45);
    expect(pictures.filter((name) => !PICTURE_NAMES.includes(name))).toEqual([]);
  });
});

describe('levels', () => {
  // Words that start or end alike, so a careless turn could have two right answers.
  const ALIKE = [
    { id: 'cat', word: 'cat', letters: ['c', 'a', 't'], kind: 'short' },
    { id: 'cup', word: 'cup', letters: ['c', 'u', 'p'], kind: 'short' },
    { id: 'cap', word: 'cap', letters: ['c', 'a', 'p'], kind: 'short' },
    { id: 'hat', word: 'hat', letters: ['h', 'a', 't'], kind: 'short' },
    { id: 'map', word: 'map', letters: ['m', 'a', 'p'], kind: 'short' },
    { id: 'dog', word: 'dog', letters: ['d', 'o', 'g'], kind: 'short' },
    { id: 'fish', word: 'fish', letters: ['f', 'i', 'sh'], kind: 'long' },
    { id: 'ship', word: 'ship', letters: ['sh', 'i', 'p'], kind: 'long' },
    { id: 'duck', word: 'duck', letters: ['d', 'u', 'ck'], kind: 'long' },
    { id: 'frog', word: 'frog', letters: ['f', 'r', 'o', 'g'], kind: 'long' },
    { id: 'bell', word: 'bell', letters: ['b', 'e', 'll'], kind: 'long' },
  ];

  it('only ever has one picture that fits the sound', () => {
    for (let n = 0; n < 50; n += 1) {
      for (const [level, key] of [[1, (w) => w.letters[0]], [3, (w) => w.letters.at(-1)]]) {
        for (const round of makeRounds('first_sound', ALIKE, { level })) {
          expect(round.choices.filter((w) => key(w) === round.sound)).toHaveLength(1);
          expect(round.end).toBe(level === 3);
        }
      }
    }
  });

  it('adds choices and spare tiles, then longer words, as the level rises', () => {
    const [easy] = makeRounds('first_sound', ALIKE, { level: 1 });
    const [harder] = makeRounds('first_sound', ALIKE, { level: 2 });
    expect(easy.choices).toHaveLength(3);
    expect(harder.choices).toHaveLength(4);
    const [build1] = makeRounds('word_builder', ALIKE, { level: 1, count: 1 });
    const [build2] = makeRounds('word_builder', ALIKE, { level: 2, count: 1 });
    expect(build1.tiles.length - build1.letters.length).toBe(1);
    expect(build2.tiles.length - build2.letters.length).toBe(3);
    // Level 1 tiles are single letters; level 3 uses the long words (sh, ck, ll…).
    expect(build1.tiles.every((t) => t.length === 1)).toBe(true);
    expect(makeRounds('blend', ALIKE, { level: 3 }).every((r) => ['fish', 'ship', 'duck', 'frog', 'bell'].includes(r.id))).toBe(true);
  });

  it('opens the next level after two stars or more', () => {
    expect(unlockedLevel({})).toBe(1);
    expect(unlockedLevel({ 1: 1 })).toBe(1);
    expect(unlockedLevel({ 1: 2 })).toBe(2);
    expect(unlockedLevel({ 1: 3, 2: 3 })).toBe(3);
    expect(unlockedLevel({ 1: 3, 2: 3, 3: 3 })).toBe(3);
    // Started higher up by a teacher: passing level 2 still opens level 3.
    expect(unlockedLevel({ 2: 3 })).toBe(3);
    expect(unlockedLevel({ 1: 1, 2: 2 })).toBe(3);
  });
});

describe('play map helpers', () => {
  it('unlocks stickers at the star steps and says how far the next one is', () => {
    expect(stickerProgress(0)).toMatchObject({ earned: 0, next: 5, toGo: 5 });
    expect(stickerProgress(17)).toMatchObject({ earned: 2, next: 30, toGo: 13 });
    expect(stickerProgress(500)).toMatchObject({ earned: 8, next: null, toGo: 0 });
  });

  it('puts Zizi at the suggested game, else the first without 3 stars', () => {
    expect(nextGame(PACK.games, { sound_match: 3, first_sound: 2 })).toBe('first_sound');
    expect(nextGame(PACK.games, { sound_match: 3 }, 'blend')).toBe('blend');
    const allDone = Object.fromEntries(PACK.games.map((g) => [g.key, 3]));
    expect(nextGame(PACK.games, allDone)).toBe('sound_match');
  });
});

describe('phonics games', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the four games and a home score for a parent', async () => {
    const user = userEvent.setup();
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({
        user: { user_id: 'u-parent', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' },
      }),
      'GET /api/parent/phonics/pack': ok({ pack: PACK }),
      'GET /api/parent/children/l-1': ok({
        child: { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini' },
      }),
      'GET /api/parent/children/l-1/phonics': ok({
        practice: [{ session_id: 's-1', game: 'sound_match', played_on: 'home', correct: 4, played: 5, recorded_at: '2026-08-13T10:00:00+02:00' }],
        stars: {
          total: 17,
          games: 4,
          best: { sound_match: 3, first_sound: 1 },
          levels: { sound_match: { 1: 3, 2: 1 }, first_sound: { 1: 1 } },
        },
      }),
    });

    renderApp('/parent/children/l-1/games');

    // The play map: each game shows its best stars; the jar shows the total and stickers.
    // Each island plays the level the child is up to, with the stars won at that level.
    expect(await screen.findByRole('link', { name: /Sound match, level 2, 1 of 3 stars/ })).toHaveAttribute(
      'href',
      '/parent/children/l-1/games/sound_match?level=2'
    );
    expect(screen.getByRole('link', { name: /First sound, level 1, 1 of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Blend it, level 1, 0 of 3 stars/ })).toBeInTheDocument();
    // A finished level can be played again; a parent's next-but-one level is locked.
    const soundLevels = within(screen.getByRole('list', { name: 'Sound match levels' }));
    expect(soundLevels.getByRole('link', { name: 'Sound match Level 1, 3 of 3 stars' })).toHaveAttribute('href', '/parent/children/l-1/games/sound_match?level=1');
    expect(soundLevels.getByRole('img', { name: 'Level 3, locked' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Amahle’s star jar' })).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    const stickers = within(screen.getByRole('list', { name: 'Stickers' }));
    expect(stickers.getByText('Sun sticker')).toBeInTheDocument();
    expect(stickers.getByText('Flower sticker')).toBeInTheDocument();
    expect(stickers.getByText('Locked: 30 stars')).toBeInTheDocument();
    expect(screen.getByText(/13 more stars for the/)).toHaveTextContent('13 more stars for the Bird sticker');
    expect(screen.getByRole('link', { name: /Word builder, level 1/ })).toBeInTheDocument();
    expect(await screen.findByText('4 of 5')).toBeInTheDocument();
    expect(screen.getByText(/At home/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Sound match, level 2/ }));
    expect(await screen.findByRole('heading', { name: 'Sound match Level 2' })).toBeInTheDocument();
  });

  it('drops a game’s stars into the jar on the way back, even when saved only on this device', async () => {
    asTeacher({
      'GET /api/teacher/learners/l-1/phonics': ok({
        practice: [],
        stars: { total: 13, games: 3, best: { sound_match: 2 }, levels: { sound_match: { 1: 2 } } },
      }),
    });

    renderApp({
      pathname: '/teacher/learners/l-1/games',
      state: { finished: { game: 'blend', level: 1, correct: 4, played: 5, queued: true } },
    });

    // 13 on the server plus 4 still waiting to sync: 17, which unlocks the Flower sticker.
    expect(await screen.findByText('17')).toBeInTheDocument();
    expect(screen.getByText(', 4 new')).toBeInTheDocument();
    expect(screen.getByText('Flower sticker')).toBeInTheDocument();
    expect(screen.getByText('New!')).toBeInTheDocument();
    // 4 of 5 at level 1 is two stars, which opens level 2. Teachers may open any level.
    expect(screen.getByRole('link', { name: /Blend it, level 2, 0 of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Blend it Level 1, 2 of 3 stars' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Blend it Level 3, 0 of 3 stars' })).toHaveAttribute('href', '/teacher/learners/l-1/games/blend?level=3');
  });

  const asTeacher = (routes = {}) => {
    window.speechSynthesis = { cancel: vi.fn(), speak: vi.fn() };
    window.SpeechSynthesisUtterance = function Utterance(text) {
      this.text = text;
    };
    tokenStore.set('token');
    return mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/phonics/pack': ok({ pack: PACK }),
      'GET /api/teacher/learners/l-1': ok({ learner: { learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini', current_class_id: 'c-1' } }),
      'POST /api/teacher/learners/l-1/phonics/sessions': ({ body }) => ok({ session: body }),
      ...routes,
    });
  };

  it('plays full screen: a wrong tap can be tried again, then the right one glows, and the score saves itself', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const rounds = makeRounds('sound_match', WORDS, { random: () => 0 });
    const user = userEvent.setup();
    const requests = asTeacher();

    renderApp('/teacher/learners/l-1/games/sound_match');

    expect(await screen.findByRole('heading', { name: 'Sound match Level 1' })).toBeInTheDocument();
    expect(await screen.findByText('Amahle’s turn')).toBeInTheDocument();
    // Full screen: none of the app's menus.
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('link', { name: 'Leave the game' })).toHaveAttribute('href', '/teacher/learners/l-1/games');
    expect(screen.getByRole('progressbar', { name: `Turn 1 of ${rounds.length}` })).toBeInTheDocument();

    const letters = () => within(screen.getByRole('group', { name: 'Letters' })).getAllByRole('button');
    const [first] = rounds;
    const wrong = first.choices.filter((l) => l !== first.sound);
    await user.click(letters().find((b) => b.textContent === wrong[0]));
    expect(await screen.findByText('Not that one. Try again!')).toBeInTheDocument();
    await user.click(letters().find((b) => b.textContent === wrong[1]));
    expect(await screen.findByText('Look for the one that glows!')).toBeInTheDocument();
    expect(letters().find((b) => b.textContent === first.sound)).toHaveClass('is-hint');
    await user.click(letters().find((b) => b.textContent === first.sound));
    expect(await screen.findByText('You found it!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));

    for (const round of rounds.slice(1)) {
      await waitFor(() => expect(letters().map((b) => b.textContent)).toEqual(round.choices));
      await user.click(letters().find((b) => b.textContent === round.sound));
      await user.click(await screen.findByRole('button', { name: round === rounds.at(-1) ? 'Finish' : 'Next' }));
    }

    expect(await screen.findByText('Saved')).toBeInTheDocument();
    const saved = requests.filter((r) => r.method === 'POST');
    expect(saved).toHaveLength(1);
    expect(saved[0].body).toMatchObject({ game: 'sound_match', level: 1, correct: rounds.length - 1, played: rounds.length });
    // Two stars open the next level, offered as the big button.
    expect(screen.getByText('Level 2 is open!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Level 2' })).toHaveAttribute('href', '/teacher/learners/l-1/games/sound_match?level=2');
    // 3 of 4 first time earns 2 of 3 big stars; each first-try win flew a star to the counter.
    expect(screen.getByText(`2 of 3 stars. ${rounds.length - 1} of ${rounds.length} right first time.`)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(`${rounds.length - 1} stars`)).toBeInTheDocument());
    expect(screen.getByRole('img', { name: 'Zizi the meerkat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Next learner/ })).toHaveAttribute('href', '/teacher/classes/c-1');

    await user.click(screen.getByRole('button', { name: /Play again/ }));
    expect(await screen.findByRole('progressbar', { name: `Turn 1 of ${rounds.length}` })).toBeInTheDocument();
  });

  it('builds a word from letter tiles, and empties the word when it is wrong', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const [round] = makeRounds('word_builder', WORDS, { random: () => 0 });
    const user = userEvent.setup();
    asTeacher();

    renderApp('/teacher/learners/l-1/games/word_builder');

    const tray = await screen.findByRole('group', { name: 'Letters' });
    const tile = (letter, used = []) =>
      within(tray).getAllByRole('button').find((b, i) => b.textContent === letter && !used.includes(i) && !b.disabled);
    // Wrong order first: the word shakes and the letters go back.
    for (const letter of [...round.letters].reverse()) await user.click(tile(letter));
    expect(await screen.findByText('Not that one. Try again!')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Empty space' })).toHaveLength(round.letters.length));

    for (const letter of round.letters) await user.click(tile(letter));
    expect(await screen.findByText('You found it!')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'The word so far' })).toHaveTextContent(round.word);
  });
});
