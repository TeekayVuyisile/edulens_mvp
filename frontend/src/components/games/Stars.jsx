import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

/** A chubby five-point star with a soft highlight, used everywhere stars appear. */
export const StarShape = ({ size = 24, earned = true, className = '' }) => (
  <svg className={`el-star ${earned ? 'is-earned' : 'is-empty'} ${className}`.trim()} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
    <path
      d="M24 3.5c1.3 0 2.4.8 2.9 2l4.5 9.6 10.4 1.3c1.3.2 2.4 1.1 2.8 2.3.4 1.3 0 2.6-1 3.5l-7.7 7.3 2 10.4c.2 1.3-.3 2.6-1.3 3.3-1.1.8-2.4.9-3.6.3L24 38.2l-9.3 5.3c-1.2.6-2.5.5-3.6-.3-1-.7-1.5-2-1.3-3.3l2-10.4-7.7-7.3c-1-.9-1.4-2.2-1-3.5.4-1.2 1.5-2.1 2.8-2.3l10.4-1.3 4.5-9.6c.5-1.2 1.6-2 2.9-2z"
      className="el-star__body"
    />
    {earned && <path d="M17 17.5c2-.5 3.7-1.8 4.6-3.7" className="el-star__shine" fill="none" strokeLinecap="round" />}
  </svg>
);

/**
 * The star pill in the top bar. When a star lands, it pops and the number ticks up.
 * `ref` gives the flying stars somewhere to aim.
 */
export const StarCounter = ({ count, ref }) => (
  <div className="el-game-stars" ref={ref}>
    <span className="visually-hidden">
      {count} {count === 1 ? 'star' : 'stars'}
    </span>
    <motion.span key={count} className="el-game-stars__icon" initial={count ? { scale: 1.6, rotate: -30 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
      <StarShape size={22} />
    </motion.span>
    <motion.span key={`n${count}`} className="el-game-stars__count tabular-nums" initial={count ? { y: -10, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} aria-hidden="true">
      {count}
    </motion.span>
  </div>
);

/**
 * Stars that fly in an arc from where a turn was won up to the counter, spinning and
 * shrinking as they go. `flights` is [{ id, from: {x, y}, to: {x, y} }] in screen pixels;
 * `onLand(id)` fires when each arrives.
 */
export const FlyingStars = ({ flights, onLand }) => (
  <div className="el-game-flights" aria-hidden="true">
    <AnimatePresence>
      {flights.map((f) => {
        const midX = (f.from.x + f.to.x) / 2 - 40;
        const midY = Math.min(f.from.y, f.to.y) - 110;
        return (
          <motion.span
            key={f.id}
            className="el-game-flight"
            initial={{ x: f.from.x, y: f.from.y, scale: 0.3, rotate: 0, opacity: 0 }}
            animate={{
              x: [f.from.x, midX, f.to.x],
              y: [f.from.y, midY, f.to.y],
              scale: [0.3, 1.8, 0.7],
              rotate: [0, 200, 360],
              opacity: [0, 1, 1],
            }}
            exit={{ opacity: 0, scale: 0.2, transition: { duration: 0.12 } }}
            transition={{ duration: 0.85, ease: [0.45, 0, 0.25, 1], times: [0, 0.45, 1] }}
            onAnimationComplete={() => onLand(f.id)}
          >
            <StarShape size={40} />
          </motion.span>
        );
      })}
    </AnimatePresence>
  </div>
);

const CONFETTI_COLOURS = ['#F59E0B', '#22C55E', '#4F46E5', '#EC4899', '#06B6D4', '#FBBF24'];

/** A small, fixed pattern of pseudo-random numbers, so confetti looks the same each render. */
const seeded = (n) => {
  const out = [];
  let s = 7;
  for (let i = 0; i < n; i += 1) {
    s = (s * 9301 + 49297) % 233280;
    out.push(s / 233280);
  }
  return out;
};

/** A burst of confetti that falls once over the whole screen. Skipped for reduced motion. */
export const Confetti = ({ pieces = 44, onDone }) => {
  const reduce = useReducedMotion();
  const bits = useMemo(() => {
    const r = seeded(pieces * 5);
    return Array.from({ length: pieces }, (_, i) => ({
      x: r[i * 5] * 100,
      drift: (r[i * 5 + 1] - 0.5) * 30,
      delay: r[i * 5 + 2] * 0.5,
      spin: (r[i * 5 + 3] - 0.5) * 900,
      shape: i % 3,
      colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      size: 8 + r[i * 5 + 4] * 8,
    }));
  }, [pieces]);
  useEffect(() => {
    if (reduce) onDone?.();
  }, [reduce, onDone]);
  if (reduce) return null;
  return (
    <div className="el-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className={`el-confetti__bit el-confetti__bit--${b.shape}`}
          style={{ left: `${b.x}%`, width: b.size, height: b.shape === 1 ? b.size * 0.45 : b.size, background: b.colour }}
          initial={{ y: '-10vh', x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '110vh', x: [`0vw`, `${b.drift / 2}vw`, `${b.drift}vw`], rotate: b.spin, opacity: [1, 1, 0.8] }}
          transition={{ duration: 2.4 + b.delay, delay: b.delay, ease: [0.25, 0.4, 0.55, 1] }}
          onAnimationComplete={i === 0 ? onDone : undefined}
        />
      ))}
    </div>
  );
};
