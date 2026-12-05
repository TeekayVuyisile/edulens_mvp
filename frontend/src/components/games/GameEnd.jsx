import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { LuCheck, LuCloudOff, LuRotateCcw, LuUsers } from 'react-icons/lu';

/** Counts up from 0 so the score lands with a little drama. */
const CountUp = ({ to }) => {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const controls = animate(0, to, { duration: 0.9, delay: 0.35, ease: 'easeOut', onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [to, reduce]);
  return <span className="tabular-nums">{value}</span>;
};

const SAVE_TEXT = {
  saving: 'Saving…',
  saved: 'Saved',
  queued: 'Saved on this device',
};

/**
 * The end of a game: the score springs in and counts up, and the next step is one big
 * button (play again), with another game, or the next learner for a teacher passing the
 * tablet round. The score saves on its own; `save` says how that went.
 */
const GameEnd = ({ correct, played, save, onRetrySave, onPlayAgain, gamesTo, nextLearnerTo }) => {
  const cheer = correct === played ? 'Amazing!' : correct >= played / 2 ? 'Great playing!' : 'Good effort!';
  return (
    <motion.div
      className="el-game-end"
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
    >
      <motion.p
        className="el-game-end__cheer"
        initial={{ opacity: 0, y: 10, rotate: -4 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 14 }}
      >
        {cheer}
      </motion.p>
      <p className="el-game-end__score">
        <span className="visually-hidden">
          {correct} of {played} right first time
        </span>
        <span aria-hidden="true">
          <CountUp to={correct} />
          <span className="el-game-end__of"> / {played}</span>
        </span>
      </p>
      <p className="el-game-end__sub" aria-hidden="true">
        right first time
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

      <div className="el-game-end__actions">
        <motion.button type="button" className="el-game-cta" onClick={onPlayAgain} whileTap={{ scale: 0.94, y: 3 }}>
          <LuRotateCcw aria-hidden="true" /> Play again
        </motion.button>
        <Link to={gamesTo} className="el-game-cta el-game-cta--soft">
          Another game
        </Link>
        {nextLearnerTo && (
          <Link to={nextLearnerTo} className="el-game-cta el-game-cta--soft">
            <LuUsers aria-hidden="true" /> Next learner
          </Link>
        )}
      </div>
    </motion.div>
  );
};

export default GameEnd;
