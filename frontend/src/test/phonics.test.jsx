import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { makeRounds } from '../lib/phonics';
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

describe('phonics games', () => {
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
      }),
    });

    renderApp('/parent/children/l-1/games');

    expect(await screen.findByRole('link', { name: /Sound match/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Word builder/ })).toBeInTheDocument();
    expect(await screen.findByText('4 of 5')).toBeInTheDocument();
    expect(screen.getByText(/At home/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Sound match/ }));
    expect(await screen.findByRole('heading', { name: 'Sound match' })).toBeInTheDocument();
  });

  it('asks for a letter and moves on after a tap', async () => {
    window.speechSynthesis = { cancel: vi.fn(), speak: vi.fn() };
    const user = userEvent.setup();
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: TEACHER }),
      'GET /api/teacher/phonics/pack': ok({ pack: PACK }),
    });

    renderApp('/teacher/learners/l-1/games/sound_match');

    expect(await screen.findByRole('heading', { name: 'Sound match' })).toBeInTheDocument();
    const letters = screen.getAllByRole('button').filter((button) => button.textContent.trim().length === 1);
    await user.click(letters[0]);
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });
});
