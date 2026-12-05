import { motion } from 'framer-motion';
import { LuVolume2 } from 'react-icons/lu';

/**
 * The big round speaker. While the voice is talking, rings ripple out from it and little
 * sound bars dance, so a child can see that the game is speaking to them.
 */
const ListenButton = ({ speaking, onClick, label = 'Hear it again' }) => (
  <motion.button
    type="button"
    className={`el-game-listen${speaking ? ' is-speaking' : ''}`}
    onClick={onClick}
    aria-label={label}
    initial={{ scale: 0, rotate: -20 }}
    animate={{ scale: 1, rotate: 0 }}
    transition={{ type: 'spring', stiffness: 360, damping: 16 }}
    whileTap={{ scale: 0.9 }}
  >
    <span className="el-game-listen__ripple" aria-hidden="true" />
    <span className="el-game-listen__ripple el-game-listen__ripple--late" aria-hidden="true" />
    <LuVolume2 aria-hidden="true" className="el-game-listen__icon" />
    <span className="el-game-listen__bars" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  </motion.button>
);

export default ListenButton;
