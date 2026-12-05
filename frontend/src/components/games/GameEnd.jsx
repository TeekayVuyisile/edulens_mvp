import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { LuArrowRight, LuCheck, LuCloudOff, LuRotateCcw, LuUsers } from 'react-icons/lu';
import { playEffect } from '../../lib/gameSounds';
import { gameRating, UNLOCK_AT } from '../../lib/phonics';
import { Confetti, StarShape } from './Stars';
import Zizi from './Zizi';

/** Counts up from 0 so the number lands with a little drama. */
const CountUp = ({ to, delay = 0.35 }) => {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const controls = animate(0, to, { duration: 0.9, delay, ease: 'easeOut', onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [to, reduce, delay]);
  return <span className="tabular-nums">{value}</span>;
};

const CHEERS = { 3: 'Superstar!', 2: 'Great playing!', 1: 'Well done for finishing!' };

const SAVE_TEXT = {
  saving: 'Saving…',
  saved: 'Saved',
  queued: 'Saved on this device',
};

const STAR_DELAY = 0.55; // when the first big star lands
const STAR_GAP = 0.38;

/**
 * The end of a game, made to feel like a win: Zizi dances out of a burrow, confetti falls
 * and up to three big stars slam in one by one with a ping each. The score counts up and
 * saves on its own (`save`). Then one big button to play again, another game, or the next
 * learner for a teacher passing the tablet round.
 */
const GameEnd = ({ correct, played, save, onRetrySave, onPlayAgain, gamesTo, gamesState, nextLearnerTo, level, nextLevelTo }) => {
  const rating = gameRating(correct, played);
  // Enough stars open the next level, offered as the big button.
  const levelUp = nextLevelTo && rating >= UNLOCK_AT ? level + 1 : null;
  const [confetti, setConfetti] = useState(true);

  // A ping as each earned star lands, rising in pitch.
  useEffect(() => {
    const timers = Array.from({ length: rating }, (_, i) =>
      setTimeout(() => playEffect('star', i * 2), (STAR_DELAY + i * STAR_GAP) * 1000 + 180)
    );
    return () => timers.forEach(clearTimeout);
  }, [rating]);

  return (
    <div className="el-game-end-wrap">
      {confetti && <Confetti onDone={() => setConfetti(false)} />}
      <motion.div
        className="el-game-end"
        initial={{ opacity: 0, scale: 0.85, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 20 }}
      >
        {/* Zizi pops up out of a burrow at the top of the card. */}
        <div className="el-game-end__zizi">
          <div className="el-game-end__zizi-clip">
            <motion.div
              initial={{ y: 130 }}
              animate={{ y: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 11, delay: 0.15 }}
            >
              <Zizi mood="celebrate" size={92} />
            </motion.div>
          </div>
          <span className="el-game-end__burrow" aria-hidden="true" />
        </div>

        <motion.p
          className="el-game-end__cheer"
          initial={{ opacity: 0, y: 10, rotate: -4, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 300, damping: 12 }}
        >
          {CHEERS[rating]}
        </motion.p>

        <p className="visually-hidden">
          {rating} of 3 stars. {correct} of {played} right first time.
        </p>
        <div className="el-game-end__stars" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`el-game-end__star el-game-end__star--${i}`}>
              <StarShape size={i === 1 ? 84 : 64} earned={false} className="el-game-end__star-slot" />
              {i < rating && (
                <motion.span
                  className="el-game-end__star-earned"
                  initial={{ scale: 3, rotate: -120, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ delay: STAR_DELAY + i * STAR_GAP, type: 'spring', stiffness: 260, damping: 13 }}
                >
                  <StarShape size={i === 1 ? 84 : 64} />
                  <motion.span
                    className="el-game-end__flash"
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: [0.3, 1.8], opacity: [0, 0.9, 0] }}
                    transition={{ delay: STAR_DELAY + i * STAR_GAP + 0.15, duration: 0.55 }}
                  />
                </motion.span>
              )}
            </span>
          ))}
        </div>

        {levelUp && (
          <motion.p
            className="el-game-end__unlock"
            initial={{ opacity: 0, scale: 0.4, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ delay: STAR_DELAY + rating * STAR_GAP + 0.1, type: 'spring', stiffness: 380, damping: 12 }}
          >
            Level {levelUp} is open!
          </motion.p>
        )}

        <p className="el-game-end__score" aria-hidden="true">
          <CountUp to={correct} delay={STAR_DELAY + rating * STAR_GAP} />
          <span className="el-game-end__of"> / {played}</span>
          <span className="el-game-end__sub"> right first time</span>
        </p>

        <p className={`el-game-end__save is-${save.state}`} role="status">
          {save.state === 'error' ? (
            <>
              Couldn’t save the score.{' '}
              <button type="button" className="btn btn-link p-0 align-baseline" onClick={onRetrySave}>
                Try again
              </button>
            </>
          ) : (
            <>
              {save.state === 'saved' && <LuCheck aria-hidden="true" />}
              {save.state === 'queued' && <LuCloudOff aria-hidden="true" />}
              {SAVE_TEXT[save.state]}
            </>
          )}
        </p>

        <motion.div
          className="el-game-end__actions"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: STAR_DELAY + rating * STAR_GAP + 0.3 }}
        >
          {levelUp && (
            <Link to={nextLevelTo} className="el-game-cta el-game-cta--level">
              Level {levelUp} <LuArrowRight aria-hidden="true" />
            </Link>
          )}
          <motion.button
            type="button"
            className={`el-game-cta${levelUp ? ' el-game-cta--soft' : ''}`}
            onClick={onPlayAgain}
            whileTap={{ scale: 0.94, y: 3 }}
          >
            <LuRotateCcw aria-hidden="true" /> Play again
          </motion.button>
          <Link to={gamesTo} state={gamesState} className="el-game-cta el-game-cta--soft">
            Another game
          </Link>
          {nextLearnerTo && (
            <Link to={nextLearnerTo} className="el-game-cta el-game-cta--soft">
              <LuUsers aria-hidden="true" /> Next learner
            </Link>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
};

export default GameEnd;
