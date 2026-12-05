import { AnimatePresence, motion } from 'framer-motion';
import Zizi from './Zizi';

/**
 * Zizi with a speech bubble. The bubble says the instruction, then "Try again!" or the
 * hint when needed, and springs each time its words change. It is a live region, so a
 * screen reader hears each new line.
 */
const ZiziSays = ({ mood, beat, text, tone = 'plain' }) => (
  <div className="el-zizi-says">
    <motion.div
      className="el-zizi-says__zizi"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
    >
      <Zizi mood={mood} beat={beat} size={76} />
    </motion.div>
    <div className="el-zizi-says__slot" role="status">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={text}
          className={`el-zizi-says__bubble is-${tone}`}
          initial={{ opacity: 0, scale: 0.6, x: -12 }}
          animate={{ opacity: 1, scale: 1, x: 0, transition: { type: 'spring', stiffness: 480, damping: 18 } }}
          exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.12 } }}
        >
          {text}
        </motion.p>
      </AnimatePresence>
    </div>
  </div>
);

export default ZiziSays;
