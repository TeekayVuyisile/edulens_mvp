import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { makeRounds, nextGame, stickerProgress } from '../lib/phonics';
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
        stars: { total: 17, games: 4, best: { sound_match: 2, first_sound: 3 } },
      }),
    });

    renderApp('/parent/children/l-1/games');

    // The play map: each game shows its best stars; the jar shows the total and stickers.
    expect(await screen.findByRole('link', { name: /Sound match, 2 of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /First sound, 3 of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Blend it, 0 of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Amahle’s star jar' })).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    const stickers = within(screen.getByRole('list', { name: 'Stickers' }));
    expect(stickers.getByText('Sun sticker')).toBeInTheDocument();
    expect(stickers.getByText('Flower sticker')).toBeInTheDocument();
    expect(stickers.getByText('Locked: 30 stars')).toBeInTheDocument();
    expect(screen.getByText(/13 more stars for the/)).toHaveTextContent('13 more stars for the Bird sticker');
    expect(screen.getByRole('link', { name: /Word builder/ })).toBeInTheDocument();
    expect(await screen.findByText('4 of 5')).toBeInTheDocument();
    expect(screen.getByText(/At home/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Sound match/ }));
    expect(await screen.findByRole('heading', { name: 'Sound match' })).toBeInTheDocument();
  });

  it('drops a game’s stars into the jar on the way back, even when saved only on this device', async () => {
    asTeacher({
      'GET /api/teacher/learners/l-1/phonics': ok({ practice: [], stars: { total: 13, games: 3, best: { sound_match: 2 } } }),
    });

    renderApp({
      pathname: '/teacher/learners/l-1/games',
      state: { finished: { game: 'blend', correct: 4, played: 5, queued: true } },
    });

    // 13 on the server plus 4 still waiting to sync: 17, which unlocks the Flower sticker.
    expect(await screen.findByText('17')).toBeInTheDocument();
    expect(screen.getByText(', 4 new')).toBeInTheDocument();
    expect(screen.getByText('Flower sticker')).toBeInTheDocument();
    expect(screen.getByText('New!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Blend it, 2 of 3 stars/ })).toBeInTheDocument();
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

    expect(await screen.findByRole('heading', { name: 'Sound match' })).toBeInTheDocument();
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
    expect(saved[0].body).toMatchObject({ game: 'sound_match', correct: rounds.length - 1, played: rounds.length });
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
