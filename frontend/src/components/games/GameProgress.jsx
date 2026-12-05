import { motion } from 'framer-motion';

/**
 * A chunky progress bar, one segment per turn. A finished turn fills with a springy
 * "pour" and a shine; the turn being played gently pulses. `results` holds 'right'
 * (first try) or 'found' (after another go) for each finished turn; both are wins.
 */
const GameProgress = ({ step, total, results = [] }) => (
  <div
    className="el-game-progress"
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={total}
    aria-valuenow={Math.min(step, total)}
    aria-label={`Turn ${Math.min(step + 1, total)} of ${total}`}
  >
    {Array.from({ length: total }, (_, i) => {
      const result = results[i];
      return (
        <span key={i} className={`el-game-progress__seg${i === step ? ' is-current' : ''}`}>
          {result && (
            <motion.span
              className={`el-game-progress__fill is-${result}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ type: 'spring', stiffness: 160, damping: 18 }}
            >
              <span className="el-game-progress__shine" />
            </motion.span>
          )}
        </span>
      );
    })}
  </div>
);

export default GameProgress;
