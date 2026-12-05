import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import '../../styles/charts.css';
import { CAPS_LEVELS, capsLevel } from '../../lib/format';
import { EXPECTATION } from '../../lib/progress';
import { LevelPill } from '../learners/LearnerPanels';

/**
 * Averages (0–100%) as meters, largest first: a fill on a lighter track of the same hue
 * (amber below the grade expectation), a marker at 50% on every track, and the value
 * with its CAPS level. An optional `compare` value (e.g. the class average) is drawn as
 * a hollow ring and also said in words in the row, so nothing depends on the picture.
 *
 * rows: [{ id, name, to?, meta?, value, compare? }]; a null value (no marks yet) shows an
 * empty track and sorts last.
 */
const RankedMeters = ({ rows, label, compareLabel = null, sort = true, className = '' }) => {
  const reduce = useReducedMotion();
  const ranked = sort ? [...rows].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)) : rows;
  const hasCompare = compareLabel && ranked.some((r) => r.compare != null);
  return (
    <figure className={`el-meters ${className}`} aria-label={label}>
      {hasCompare && (
        <ul className="el-legend el-meters__legend" aria-label="Legend">
          <li>
            <span className="el-legend__ring" aria-hidden="true" /> {compareLabel}
          </li>
          <li>
            <span className="el-legend__tick" aria-hidden="true" /> Grade expectation (50%)
          </li>
        </ul>
      )}
      {!hasCompare && (
        <div className="el-meters__scale" aria-hidden="true">
          <span className="el-meters__scale-mark" style={{ left: `${EXPECTATION}%` }}>
            Grade expectation
          </span>
        </div>
      )}
      <ul className="el-meters__list">
        {ranked.map((row, i) => {
          if (row.value == null) {
            return (
              <li key={row.id} className="el-rank">
                <div className="el-rank__name">
                  {row.to ? (
                    <Link to={row.to} className="el-cell-primary">
                      {row.name}
                    </Link>
                  ) : (
                    <span className="el-cell-primary">{row.name}</span>
                  )}
                  {row.meta && <span className="el-rank__meta">{row.meta}</span>}
                </div>
                <div className="el-rank__track el-rank__track--empty" aria-hidden="true" />
                <div className="el-rank__value el-cell-secondary">No marks yet</div>
              </li>
            );
          }
          const below = row.value < EXPECTATION;
          const level = capsLevel(row.value);
          const compareWords = row.compare != null && compareLabel ? `, ${compareLabel.toLowerCase()} ${row.compare}%` : '';
          return (
            <li key={row.id} className="el-rank">
              <div className="el-rank__name">
                {row.to ? (
                  <Link to={row.to} className="el-cell-primary">
                    {row.name}
                  </Link>
                ) : (
                  <span className="el-cell-primary">{row.name}</span>
                )}
                {row.meta && <span className="el-rank__meta">{row.meta}</span>}
              </div>
              <div
                className={`el-rank__track${below ? ' is-below' : ''}`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={row.value}
                aria-label={`${row.name}: ${row.value}%, level ${level}, ${CAPS_LEVELS[level]}${compareWords}`}
              >
                <motion.span
                  className="el-rank__fill"
                  style={{ width: `${Math.max(2, Math.min(100, row.value))}%`, originX: 0 }}
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.7, delay: Math.min(0.08 * i, 0.6), ease: [0.22, 1, 0.36, 1] }}
                />
                <span className="el-rank__mark" style={{ left: `${EXPECTATION}%` }} aria-hidden="true" />
                {row.compare != null && (
                  <span className="el-rank__compare" style={{ left: `${Math.max(0, Math.min(100, row.compare))}%` }} aria-hidden="true" />
                )}
              </div>
              <div className="el-rank__value">
                <span className="el-rank__percent">{row.value}%</span>
                <LevelPill percentage={row.value} />
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
};

export default RankedMeters;
