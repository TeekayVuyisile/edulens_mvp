import { motion, useReducedMotion } from 'framer-motion';
import '../../styles/charts.css';
import { LuArrowDownRight, LuArrowUpRight, LuMinus } from 'react-icons/lu';
import { CAPS_LEVELS, capsLevel } from '../../lib/format';
import { EXPECTATION } from '../../lib/progress';
import { LevelPill } from '../learners/LearnerPanels';

/** "▲ 6 since T2" in words and an arrow (never colour alone). */
export const Change = ({ change, compact = false }) => {
  if (!change) return null;
  const { delta, from } = change;
  const flat = Math.abs(delta) < 1;
  const Icon = flat ? LuMinus : delta > 0 ? LuArrowUpRight : LuArrowDownRight;
  const tone = flat ? 'flat' : delta > 0 ? 'up' : 'down';
  const words = flat
    ? `About the same as Term ${from.term}`
    : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(Math.round(delta))}% since Term ${from.term}`;
  return (
    <span className={`el-change el-change--${tone}`}>
      <Icon aria-hidden="true" />
      {compact ? (
        <>
          <span aria-hidden="true">{flat ? 'Same' : `${Math.abs(Math.round(delta))}%`}</span>
          <span className="visually-hidden">{words}</span>
        </>
      ) : (
        words
      )}
    </span>
  );
};

/**
 * Average per subject as meters, largest first: a fill on a lighter track of the same
 * hue, a marker at the grade expectation (50%), the value and CAPS level beside it, and
 * the change since the subject's previous term. Below the expectation the fill turns
 * amber, and the level pill says so in words.
 *
 * subjects: [{ subject_name, average, assessments }]; changes: { [subject_name]: change }.
 */
const SubjectMeters = ({ subjects, changes = {}, label }) => {
  const reduce = useReducedMotion();
  const ranked = [...subjects].sort((a, b) => b.average - a.average);
  return (
    <figure className="el-meters" aria-label={label}>
      <div className="el-meters__scale" aria-hidden="true">
        <span className="el-meters__scale-mark" style={{ left: `${EXPECTATION}%` }}>
          Grade expectation
        </span>
      </div>
      <ul className="el-meters__list">
        {ranked.map((s, i) => {
          const below = s.average < EXPECTATION;
          const level = capsLevel(s.average);
          return (
            <li key={s.subject_name} className="el-meter">
              <div className="el-meter__name">
                <span className="el-cell-primary">{s.subject_name}</span>
                <span className="el-meter__meta">
                  {s.assessments} mark{s.assessments === 1 ? '' : 's'}
                  {changes[s.subject_name] && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <Change change={changes[s.subject_name]} />
                    </>
                  )}
                </span>
              </div>
              <div
                className={`el-meter__track${below ? ' is-below' : ''}`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={s.average}
                aria-label={`${s.subject_name}: ${s.average}%, level ${level}, ${CAPS_LEVELS[level]}`}
              >
                <motion.span
                  className="el-meter__fill"
                  style={{
                    width: `${Math.max(2, Math.min(100, s.average))}%`,
                    originX: 0,
                  }}
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: 0.7,
                    delay: 0.08 * i,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
                <span className="el-meter__mark" style={{ left: `${EXPECTATION}%` }} aria-hidden="true" />
              </div>
              <div className="el-meter__value">
                <span className="el-meter__percent">{s.average}%</span>
                <LevelPill percentage={s.average} />
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
};

export default SubjectMeters;
