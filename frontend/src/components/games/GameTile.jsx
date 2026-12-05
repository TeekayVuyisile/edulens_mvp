import { motion } from 'framer-motion';

const BURST = Array.from({ length: 8 }, (_, i) => (i * Math.PI * 2) / 8);

// How a tile moves in each state. Keyframes run once when the state changes. Every state
// names all five values: framer-motion sends any value a state leaves out back to its
// `initial` (the tilted, lowered entrance pose), which would leave tiles crooked.
const REST = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 };

const variants = {
  hidden: { opacity: 0, x: 0, y: 28, scale: 0.6, rotate: -6 },
  idle: (i) => ({
    ...REST,
    transition: { type: 'spring', stiffness: 380, damping: 18, delay: 0.12 + i * 0.07 },
  }),
  // Right: a big happy bounce.
  right: {
    ...REST,
    y: [0, -18, 0, -6, 0],
    scale: [1, 1.16, 0.96, 1.04, 1],
    rotate: [0, -4, 3, 0],
    transition: { duration: 0.7, ease: 'easeOut' },
  },
  // Wrong: a soft "no-no" wobble, then it steps back.
  wrong: {
    ...REST,
    x: [0, -10, 10, -7, 7, -3, 0],
    rotate: [0, -3, 3, -2, 2, 0],
    opacity: [1, 1, 1, 1, 1, 0.42],
    scale: [1, 1, 1, 1, 1, 0.94],
    transition: { duration: 0.5, ease: 'easeInOut' },
  },
  // A letter that has been placed in the word leaves a soft dent in the tray.
  used: { ...REST, opacity: 0.25, scale: 0.82, transition: { type: 'spring', stiffness: 500, damping: 30 } },
  // Other tiles quietly step back once the turn is won.
  faded: { ...REST, opacity: 0.35, scale: 0.94, transition: { duration: 0.25 } },
  // After two misses the right tile glows and nods to help.
  hint: {
    ...REST,
    scale: [1, 1.08, 1, 1.08, 1],
    transition: { duration: 1.2, repeat: Infinity, repeatDelay: 0.4 },
  },
};

/**
 * A big, chunky key a child taps: it bounces in, squashes when pressed, bursts with
 * sparkles when right and wobbles (then steps back) when wrong. `state` is idle, right,
 * wrong, faded, used or hint; `index` staggers the entrance.
 */
const GameTile = ({ state = 'idle', index = 0, kind = 'letter', label, disabled, onClick, children, className = '', pressed }) => (
  <motion.button
    type="button"
    className={`el-game-tile el-game-tile--${kind} is-${state} ${className}`.trim()}
    aria-pressed={pressed}
    custom={index}
    variants={variants}
    initial="hidden"
    animate={state}
    whileTap={disabled ? undefined : { scale: 0.92, y: 4 }}
    whileHover={disabled ? undefined : { y: -3 }}
    disabled={disabled}
    aria-disabled={disabled || undefined}
    aria-label={label}
    onClick={onClick}
  >
    <span className="el-game-tile__face">{children}</span>
    {state === 'right' && (
      <span className="el-game-tile__burst" aria-hidden="true">
        <motion.span
          className="el-game-tile__ring"
          initial={{ scale: 0.6, opacity: 0.9 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
        {BURST.map((angle) => (
          <motion.span
            key={angle}
            className="el-game-tile__spark"
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: Math.cos(angle) * 64, y: Math.sin(angle) * 64, scale: 1, opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </span>
    )}
  </motion.button>
);

export default GameTile;
