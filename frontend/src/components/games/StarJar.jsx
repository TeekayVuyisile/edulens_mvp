import { useEffect, useMemo, useState } from 'react';
import { animate, AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LuBird, LuCrown, LuFish, LuFlower2, LuLock, LuMoonStar, LuRainbow, LuRocket, LuSun } from 'react-icons/lu';
import { playEffect } from '../../lib/gameSounds';
import { STICKER_STEPS, stickerProgress } from '../../lib/phonics';
import { StarShape } from './Stars';

// One sticker per step in STICKER_STEPS.
const STICKERS = [
  { name: 'Sun', icon: LuSun, colour: '#F59E0B' },
  { name: 'Flower', icon: LuFlower2, colour: '#EC4899' },
  { name: 'Bird', icon: LuBird, colour: '#0EA5E9' },
  { name: 'Fish', icon: LuFish, colour: '#14B8A6' },
  { name: 'Rainbow', icon: LuRainbow, colour: '#8B5CF6' },
  { name: 'Rocket', icon: LuRocket, colour: '#EF4444' },
  { name: 'Moon', icon: LuMoonStar, colour: '#6366F1' },
  { name: 'Crown', icon: LuCrown, colour: '#D97706' },
];

const SHOWN = 35; // stars drawn in the jar; the number says the rest
const PER_ROW = 5;

/** Where each star sits in the jar: rows from the bottom, nudged so the pile looks loose. */
const pile = (count) =>
  Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / PER_ROW);
    const col = i % PER_ROW;
    const wobble = ((i * 37) % 7) - 3;
    return {
      x: 32 + col * 14 + (row % 2 ? 4 : 0) + wobble * 0.5,
      y: 150 - row * 13 + (((i * 53) % 5) - 2),
      r: ((i * 71) % 60) - 30,
    };
  });

const CountUp = ({ from, to, delay }) => {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? to : from);
  useEffect(() => {
    if (reduce || from === to) return undefined;
    const controls = animate(from, to, { duration: 0.9, delay, onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [from, to, delay, reduce]);
  return <span className="tabular-nums">{reduce ? to : value}</span>;
};

/**
 * The star jar: every star won first time drops into it, and stickers unlock as it fills
 * (STICKER_STEPS). `added` stars (just won) fall in one by one, and a sticker they unlock
 * pops out with a "New sticker!" badge.
 */
const StarJar = ({ total, added = 0 }) => {
  const before = Math.max(0, total - added);
  const progress = stickerProgress(total);
  const newSticker = progress.earned > stickerProgress(before).earned ? progress.earned - 1 : null;
  const spots = useMemo(() => pile(Math.min(total, SHOWN)), [total]);
  // The newest stars fall in from the top, even when the jar is already drawn full.
  const dropping = Math.min(added, spots.length);
  const dropFrom = spots.length - dropping;
  const delay = 0.6;

  // A ping per star as it lands, then a chime for a new sticker.
  useEffect(() => {
    if (!added) return undefined;
    const pings = Array.from({ length: Math.min(added, 8) }, (_, i) =>
      setTimeout(() => playEffect('star', Math.min(i, 6) * 2), (delay + i * 0.12 + 0.45) * 1000)
    );
    const chime = newSticker !== null ? setTimeout(() => playEffect('right'), (delay + 1.6) * 1000) : null;
    return () => {
      pings.forEach(clearTimeout);
      clearTimeout(chime);
    };
  }, [added, newSticker]);

  const Next = progress.next ? STICKERS[progress.earned] : null;

  return (
    <div className="el-jar">
      <div className="el-jar__main">
        <svg className="el-jar__glass" viewBox="0 0 120 170" aria-hidden="true">
          <defs>
            <clipPath id="el-jar-inside">
              <path d="M22 44 Q14 52 14 70 L14 150 Q14 164 30 164 L90 164 Q106 164 106 150 L106 70 Q106 52 98 44 Z" />
            </clipPath>
          </defs>
          <path className="el-jar__body" d="M22 44 Q14 52 14 70 L14 150 Q14 164 30 164 L90 164 Q106 164 106 150 L106 70 Q106 52 98 44 Z" />
          <g clipPath="url(#el-jar-inside)">
            {spots.map((s, i) => (
              <motion.g
                key={i}
                initial={i >= dropFrom ? { y: -150, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  y: { type: 'spring', stiffness: 260, damping: 16, delay: delay + (i - dropFrom) * 0.12 },
                  opacity: { duration: 0.15, delay: delay + (i - dropFrom) * 0.12 },
                }}
              >
                <g transform={`translate(${s.x} ${s.y}) rotate(${s.r})`}>
                  <path
                    className="el-star__body"
                    transform="translate(-8 -8) scale(0.34)"
                    d="M24 3.5c1.3 0 2.4.8 2.9 2l4.5 9.6 10.4 1.3c1.3.2 2.4 1.1 2.8 2.3.4 1.3 0 2.6-1 3.5l-7.7 7.3 2 10.4c.2 1.3-.3 2.6-1.3 3.3-1.1.8-2.4.9-3.6.3L24 38.2l-9.3 5.3c-1.2.6-2.5.5-3.6-.3-1-.7-1.5-2-1.3-3.3l2-10.4-7.7-7.3c-1-.9-1.4-2.2-1-3.5.4-1.2 1.5-2.1 2.8-2.3l10.4-1.3 4.5-9.6c.5-1.2 1.6-2 2.9-2z"
                  />
                </g>
              </motion.g>
            ))}
          </g>
          <path className="el-jar__shine" d="M20 70 Q19 100 20 132" />
          <rect className="el-jar__lid" x="18" y="26" width="84" height="20" rx="7" />
          <rect className="el-jar__lid-band" x="18" y="38" width="84" height="5" rx="2" />
        </svg>
        <div className="el-jar__count">
          <StarShape size={30} />
          <span className="el-jar__number">
            <CountUp from={before} to={total} delay={delay} />
          </span>
          <span className="el-jar__unit">{total === 1 ? 'star' : 'stars'}</span>
          {dropping > 0 && <span className="visually-hidden">, {added} new</span>}
        </div>
        {Next ? (
          <div className="el-jar__next">
            <div className="el-jar__meter" role="meter" aria-valuemin={0} aria-valuemax={progress.next} aria-valuenow={total} aria-label="Stars to the next sticker">
              <motion.span
                className="el-jar__meter-fill"
                initial={{ scaleX: stickerProgress(before).earned === progress.earned ? stickerProgress(before).fill : 0 }}
                animate={{ scaleX: progress.fill }}
                transition={{ delay: delay + 0.3, duration: 0.8, ease: 'easeOut' }}
              />
            </div>
            <p className="el-jar__to-go">
              {progress.toGo} more {progress.toGo === 1 ? 'star' : 'stars'} for the <strong>{Next.name}</strong> sticker
            </p>
          </div>
        ) : (
          <p className="el-jar__to-go">Every sticker found!</p>
        )}
      </div>

      <ul className="el-stickers" aria-label="Stickers">
        {STICKERS.map((sticker, i) => {
          const earned = i < progress.earned;
          const Icon = earned ? sticker.icon : LuLock;
          const isNew = i === newSticker;
          return (
            <li key={sticker.name} className={`el-sticker${earned ? ' is-earned' : ''}`} style={{ '--sticker': sticker.colour, '--tilt': `${((i * 5) % 11) - 5}deg` }}>
              <motion.span
                className="el-sticker__face"
                initial={isNew ? { scale: 0, rotate: -180 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 220, damping: 11, delay: delay + 1.6 }}
              >
                <Icon aria-hidden="true" />
              </motion.span>
              <span className="visually-hidden">
                {earned ? `${sticker.name} sticker` : `Locked: ${STICKER_STEPS[i]} stars`}
              </span>
              <AnimatePresence>
                {isNew && (
                  <motion.span
                    className="el-sticker__new"
                    initial={{ opacity: 0, y: 8, scale: 0.6 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: delay + 1.9, type: 'spring', stiffness: 400, damping: 14 }}
                  >
                    New!
                  </motion.span>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default StarJar;
