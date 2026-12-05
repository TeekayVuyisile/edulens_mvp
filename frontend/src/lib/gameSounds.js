// Little sound effects for the phonics games, made in the browser with the Web Audio API.
// No sound files are downloaded, so they work offline and cost nothing on a slow phone.
// Spoken sounds and words still come from speechSynthesis (lib/phonics.js); this is only
// the "pop", "ding" and "boop" around them. The child (or adult) can switch them off.

const KEY = 'edulens:game-sound';

let context = null;

const audio = () => {
  if (typeof window === 'undefined') return null;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  if (!context) {
    try {
      context = new AudioContext();
    } catch {
      return null;
    }
  }
  // Browsers start audio suspended until the first tap; every effect follows a tap.
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
};

/** One soft note: a quick fade in and out so nothing clicks. */
const note = (ctx, { freq, to, at = 0, length = 0.14, type = 'sine', volume = 0.16 }) => {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.03);
};

const EFFECTS = {
  // A bubbly pop for every tap.
  tap: (ctx) => note(ctx, { freq: 520, to: 880, length: 0.08, type: 'triangle', volume: 0.12 }),
  // Three rising bell notes (C, E, G) for a right answer.
  right: (ctx) => {
    [1046.5, 1318.5, 1568].forEach((freq, i) => note(ctx, { freq, at: i * 0.075, length: 0.22, type: 'triangle', volume: 0.13 }));
    note(ctx, { freq: 2093, at: 0.22, length: 0.3, volume: 0.06 });
  },
  // A gentle, low "boop": never a buzzer.
  wrong: (ctx) => note(ctx, { freq: 300, to: 190, length: 0.24, type: 'sine', volume: 0.12 }),
  // A soft upward swoosh when letters fly or a turn begins.
  whoosh: (ctx) => note(ctx, { freq: 280, to: 1100, length: 0.2, type: 'sine', volume: 0.05 }),
  // A sparkly ping when a star lands; `step` raises the pitch for each star in a row.
  star: (ctx, step = 0) => {
    const base = 1318.5 * 2 ** (step / 12 * 2);
    note(ctx, { freq: base, length: 0.12, type: 'triangle', volume: 0.12 });
    note(ctx, { freq: base * 1.5, at: 0.06, length: 0.22, type: 'sine', volume: 0.08 });
  },
  // A short fanfare at the end of a game.
  finish: (ctx) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => note(ctx, { freq, at: i * 0.11, length: 0.26, type: 'triangle', volume: 0.13 }));
    note(ctx, { freq: 1318.5, at: 0.46, length: 0.6, type: 'triangle', volume: 0.12 });
  },
};

export const soundsOn = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};

export const setSoundsOn = (on) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: the choice lasts for this page only.
  }
};

/** Plays one effect ('tap', 'right', 'wrong', 'whoosh', 'star', 'finish') unless effects are off. */
export const playEffect = (name, arg) => {
  if (!soundsOn() || !EFFECTS[name]) return;
  const ctx = audio();
  if (!ctx) return;
  try {
    EFFECTS[name](ctx, arg);
  } catch {
    // An effect must never break the game.
  }
};
