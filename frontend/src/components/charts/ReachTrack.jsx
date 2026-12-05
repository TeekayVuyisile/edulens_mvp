import { motion, useReducedMotion } from 'framer-motion';
import '../../styles/charts.css';

const niceMax = (value) => {
  const steps = [10, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200];
  return steps.find((s) => s >= value) ?? Math.ceil(value / 50) * 50;
};

/**
 * Where a skill score sits on its own scale: the earlier score as a hollow dot, the
 * latest as a solid one, a bar between them showing the step, and the term's aim as a
 * marker. Percent skills use 0–100; per-minute skills a round scale just past the
 * highest of the three numbers. Visual only: the row beside it says every number in words.
 */
const ReachTrack = ({ score, previous = null, aim = null, percent }) => {
  const reduce = useReducedMotion();
  const max = percent ? 100 : niceMax(Math.max(score, previous ?? 0, aim ?? 0, 10) * 1.15);
  const at = (v) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const from = previous ?? 0;
  const lo = Math.min(from, score);
  const hi = Math.max(from, score);
  const down = previous !== null && score < previous;
  const reached = aim !== null && score >= aim;
  return (
    <div className="el-reach" aria-hidden="true">
      <div className="el-reach__track">
        <motion.span
          className={`el-reach__step${down ? ' is-down' : ''}${previous === null ? ' is-first' : ''}`}
          style={{
            left: at(lo),
            width: `calc(${at(hi)} - ${at(lo)})`,
            originX: down ? 1 : 0,
          }}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
        {aim !== null && (
          <span className={`el-reach__aim${reached ? ' is-reached' : ''}`} style={{ left: at(aim) }}>
            <span className="el-reach__aim-label">Aim</span>
          </span>
        )}
        {previous !== null && <span className="el-reach__dot el-reach__dot--before" style={{ left: at(previous) }} />}
        <motion.span
          className={`el-reach__dot el-reach__dot--now${down ? ' is-down' : ''}`}
          style={{ left: at(score), x: '-50%', y: '-50%' }}
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{
            delay: reduce ? 0 : 0.45,
            type: 'spring',
            stiffness: 420,
            damping: 22,
          }}
        />
      </div>
      <div className="el-reach__ends">
        <span>0</span>
        <span>{percent ? '100%' : `${max} a minute`}</span>
      </div>
    </div>
  );
};

export default ReachTrack;
