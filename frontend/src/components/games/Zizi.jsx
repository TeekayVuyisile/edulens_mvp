import { motion } from 'framer-motion';

/*
 * Zizi the meerkat, drawn for Edulens. Each part (body, head, eyes, ears, arms, tail) is its
 * own group so it can move on its own. Moods:
 *   idle       breathes, blinks, sways its tail and now and then stands up tall to look round
 *   listening  ears perk up and the head tilts while a sound is playing
 *   cheer      jumps with both arms up (a right answer)
 *   encourage  a gentle head shake, then a "you've got this" paw (a wrong answer)
 *   celebrate  happy dance at the end of a game
 * framer-motion's reduced-motion setting (App.jsx) turns all of this off.
 */

const C = {
  fur: '#D9A066',
  furDark: '#B9824C',
  arm: '#C68F55',
  belly: '#F6DDB6',
  patch: '#6B4226',
  ear: '#8A5A2E',
  ink: '#2A1A0E',
  blush: '#F59E9E',
};

// Rotate/scale each part around its own joint, not the corner of the drawing.
const part = (x, y) => ({ transformBox: 'view-box', originX: `${x}px`, originY: `${y}px` });

const loop = (duration, extra = {}) => ({ duration, repeat: Infinity, ease: 'easeInOut', ...extra });

const MOODS = {
  idle: {
    whole: { y: [0, 0, -7, -7, 0, 0], transition: loop(7, { times: [0, 0.55, 0.62, 0.8, 0.86, 1] }) },
    body: { scaleY: [1, 1.025, 1], transition: loop(3) },
    head: { rotate: [0, 3, 0, -3, 0], transition: loop(6) },
    ears: { scale: 1, transition: { duration: 0.3 } },
    left: { rotate: 0 },
    right: { rotate: 0 },
    tail: { rotate: [0, 8, 0], transition: loop(2.6) },
    mouth: 'smile',
  },
  listening: {
    whole: { y: -3, transition: { type: 'spring', stiffness: 200, damping: 12 } },
    body: { scaleY: 1.03 },
    head: { rotate: 12, transition: { type: 'spring', stiffness: 220, damping: 10 } },
    ears: { scale: 1.3, transition: { type: 'spring', stiffness: 500, damping: 8 } },
    left: { rotate: 0 },
    right: { rotate: -25, transition: { type: 'spring', stiffness: 200, damping: 12 } },
    tail: { rotate: 14 },
    mouth: 'o',
  },
  cheer: {
    whole: { y: [0, -26, 0, -10, 0], transition: { duration: 0.8, ease: 'easeOut' } },
    body: { scaleY: [1, 0.9, 1.08, 1], transition: { duration: 0.8 } },
    head: { rotate: [0, -8, 6, 0], transition: { duration: 0.8 } },
    ears: { scale: [1, 1.3, 1], transition: { duration: 0.6 } },
    left: { rotate: [0, 150, 130, 150], transition: { duration: 0.8 } },
    right: { rotate: [0, -150, -130, -150], transition: { duration: 0.8 } },
    tail: { rotate: [0, 30, -10, 20], transition: { duration: 0.8 } },
    mouth: 'open',
  },
  encourage: {
    whole: { y: 0 },
    body: { scaleY: 1 },
    head: { rotate: [0, -9, 9, -6, 6, 0, 8], transition: { duration: 1.1 } },
    ears: { scale: [1, 0.85, 1], transition: { duration: 0.8 } },
    left: { rotate: 0 },
    right: { rotate: [0, 0, -95, -80, -95], transition: { duration: 1.1, times: [0, 0.45, 0.7, 0.85, 1] } },
    tail: { rotate: [0, -6, 0] },
    mouth: 'smile',
  },
  celebrate: {
    whole: { y: [0, -22, 0], rotate: [0, -4, 0, 4, 0], transition: loop(0.9) },
    body: { scaleY: [1, 0.92, 1.06, 1], transition: loop(0.9) },
    head: { rotate: [0, -10, 0, 10, 0], transition: loop(1.8) },
    ears: { scale: 1.2 },
    left: { rotate: [140, 110, 140], transition: loop(0.45) },
    right: { rotate: [-110, -140, -110], transition: loop(0.45) },
    tail: { rotate: [-10, 25, -10], transition: loop(0.6) },
    mouth: 'open',
  },
};

/** `beat` replays a one-off mood (another cheer, another "try again") when it changes. */
const Zizi = ({ mood = 'idle', beat = 0, size = 96, className = '' }) => {
  const m = MOODS[mood] ?? MOODS.idle;
  return (
    <svg
      className={`el-zizi ${className}`.trim()}
      viewBox="0 0 120 160"
      width={size}
      height={(size * 160) / 120}
      role="img"
      aria-label="Zizi the meerkat"
      overflow="visible"
    >
      <ellipse cx="60" cy="153" rx="30" ry="5" fill="rgb(30 27 75 / 0.14)" />
      <motion.g key={`${mood}-${beat}`} animate={m.whole} style={part(60, 150)}>
        {/* Tail */}
        <motion.path
          d="M78 138 C98 134 106 118 101 98"
          fill="none"
          stroke={C.furDark}
          strokeWidth="7"
          strokeLinecap="round"
          animate={m.tail}
          style={part(78, 138)}
        />
        <path d="M101 98 L103 92" stroke={C.ink} strokeWidth="7" strokeLinecap="round" />
        {/* Feet */}
        <ellipse cx="48" cy="147" rx="11" ry="6" fill={C.furDark} />
        <ellipse cx="72" cy="147" rx="11" ry="6" fill={C.furDark} />
        {/* Body */}
        <motion.g animate={m.body} style={part(60, 148)}>
          <path d="M60 66 C80 66 88 92 86 118 C84 140 74 148 60 148 C46 148 36 140 34 118 C32 92 40 66 60 66 Z" fill={C.fur} />
          <path d="M60 86 C71 86 75 103 74 120 C73 135 68 141 60 141 C52 141 47 135 46 120 C45 103 49 86 60 86 Z" fill={C.belly} />
        </motion.g>
        {/* Arms (shoulders at 46,92 and 74,92) */}
        <motion.g animate={m.left} style={part(46, 92)}>
          <path d="M46 92 C40 100 40 108 48 113" fill="none" stroke={C.arm} strokeWidth="8" strokeLinecap="round" />
          <circle cx="49" cy="113" r="4.5" fill={C.furDark} />
        </motion.g>
        <motion.g animate={m.right} style={part(74, 92)}>
          <path d="M74 92 C80 100 80 108 72 113" fill="none" stroke={C.arm} strokeWidth="8" strokeLinecap="round" />
          <circle cx="71" cy="113" r="4.5" fill={C.furDark} />
        </motion.g>
        {/* Head (neck at 60,70) */}
        <motion.g animate={m.head} style={part(60, 70)}>
          <motion.g animate={m.ears} style={part(60, 40)}>
            <circle cx="37" cy="37" r="7" fill={C.ear} />
            <circle cx="37" cy="37" r="3.5" fill={C.ink} />
            <circle cx="83" cy="37" r="7" fill={C.ear} />
            <circle cx="83" cy="37" r="3.5" fill={C.ink} />
          </motion.g>
          <ellipse cx="60" cy="45" rx="25" ry="23" fill={C.fur} />
          <path d="M52 24 Q60 20 68 24 Q60 28 52 24 Z" fill={C.furDark} />
          {/* The dark patches round a meerkat's eyes */}
          <ellipse cx="49" cy="43" rx="8.5" ry="9.5" fill={C.patch} transform="rotate(-18 49 43)" />
          <ellipse cx="71" cy="43" rx="8.5" ry="9.5" fill={C.patch} transform="rotate(18 71 43)" />
          {/* Eyes blink every few seconds */}
          <motion.g
            animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
            transition={{ duration: 4, repeat: Infinity, times: [0, 0.9, 0.94, 0.98, 1] }}
            style={part(60, 43)}
          >
            <circle cx="49.5" cy="43" r="5" fill="#140C06" />
            <circle cx="70.5" cy="43" r="5" fill="#140C06" />
            <circle cx="51.3" cy="41" r="1.8" fill="#fff" />
            <circle cx="72.3" cy="41" r="1.8" fill="#fff" />
          </motion.g>
          <circle cx="44" cy="56" r="3.6" fill={C.blush} opacity="0.6" />
          <circle cx="76" cy="56" r="3.6" fill={C.blush} opacity="0.6" />
          <ellipse cx="60" cy="57" rx="11" ry="9" fill={C.belly} />
          <ellipse cx="60" cy="52.5" rx="4.6" ry="3.3" fill={C.ink} />
          {m.mouth === 'open' ? (
            <path d="M54 59 Q60 69 66 59 Z" fill="#7F1D1D" stroke={C.ink} strokeWidth="1.5" strokeLinejoin="round" />
          ) : m.mouth === 'o' ? (
            <ellipse cx="60" cy="61" rx="2.6" ry="3" fill="#7F1D1D" />
          ) : (
            <path d="M55 59.5 Q60 64 65 59.5" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
          )}
        </motion.g>
      </motion.g>
    </svg>
  );
};

export default Zizi;
