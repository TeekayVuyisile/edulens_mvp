import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LuArrowRight, LuCheck, LuSparkles } from 'react-icons/lu';

/**
 * The strip that springs up from the bottom when a turn is won: a big tick that pops in,
 * a short cheer and one big arrow to carry on. `tone` is 'right' (first try) or 'found'
 * (after another go): both are celebrated, the second a little more gently.
 */
const FeedbackSheet = ({ open, tone, line, detail, nextLabel, onNext }) => {
  const next = useRef(null);
  useEffect(() => {
    if (open) next.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`el-game-sheet is-${tone}`}
          initial={{ y: '110%' }}
          animate={{ y: 0, transition: { type: 'spring', stiffness: 320, damping: 26 } }}
          exit={{ y: '110%', transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
        >
          <div className="el-game-sheet__inner">
            <motion.span
              className="el-game-sheet__badge"
              aria-hidden="true"
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: [0, 1.25, 1], rotate: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
            >
              {tone === 'right' ? <LuCheck /> : <LuSparkles />}
            </motion.span>
            <div className="el-game-sheet__text" role="status">
              <motion.strong
                className="el-game-sheet__line"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
              >
                {line}
              </motion.strong>
              {detail && <span className="el-game-sheet__detail">{detail}</span>}
            </div>
            <motion.button
              ref={next}
              type="button"
              className="el-game-cta"
              onClick={onNext}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18, delay: 0.2 }}
              whileTap={{ scale: 0.94, y: 3 }}
            >
              {nextLabel} <LuArrowRight aria-hidden="true" />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FeedbackSheet;
