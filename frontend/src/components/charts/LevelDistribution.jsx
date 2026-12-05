import { useState } from 'react';
import { CAPS_LEVELS } from '../../lib/format';
import { levelDistribution } from '../../lib/progress';
import { SrTable } from './ChartParts';

const LEVEL_NAME = Object.fromEntries(Object.entries(CAPS_LEVELS).map(([level, text]) => [level, text.replace(/ \(.*\)/, '')]));
const LEVEL_RANGE = Object.fromEntries(Object.entries(CAPS_LEVELS).map(([level, text]) => [level, text.match(/\((.*)\)/)?.[1] ?? '']));
const SHOW_NAMES = 6;

/**
 * How a class did on one assessment: learners per CAPS level, 1 to 7, with the grade
 * expectation (level 4) marked between them. Levels 1–3 are amber, 4–7 indigo, and the
 * legend says which is which. Hover or focus a column to see who is in it. Recomputed
 * from whatever `rows` hold, so it follows marks as they're typed.
 *
 * rows: [{ id, name, percentage }] (percentage null = not marked).
 */
const LevelDistribution = ({ rows, label }) => {
  const [active, setActive] = useState(null);
  const levels = levelDistribution(rows);
  const marked = levels.reduce((n, l) => n + l.learners.length, 0);
  const below = levels.slice(0, 3).reduce((n, l) => n + l.learners.length, 0);
  const max = Math.max(1, ...levels.map((l) => l.learners.length));

  return (
    <figure className="el-dist" aria-label={label}>
      <div className="el-dist__summary">
        <p className="el-dist__headline">
          {below === 0 ? (
            <>
              All <strong>{marked}</strong> marked learner
              {marked === 1 ? '' : 's'} reached the grade expectation.
            </>
          ) : (
            <>
              <strong>{below}</strong> of {marked} marked learner
              {marked === 1 ? '' : 's'} {below === 1 ? 'is' : 'are'} below the grade expectation.
            </>
          )}
        </p>
        <ul className="el-legend" aria-label="Legend">
          <li>
            <span className="el-legend__swatch el-legend__swatch--below" aria-hidden="true" /> Below (levels 1–3)
          </li>
          <li>
            <span className="el-legend__swatch" aria-hidden="true" /> Reached (levels 4–7)
          </li>
        </ul>
      </div>

      <div className="el-dist__plot" onPointerLeave={() => setActive(null)}>
        <div className="el-dist__grid" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        {levels.map(({ level, learners }) => {
          const count = learners.length;
          const isBelow = level < 4;
          const isActive = active === level;
          return (
            <div key={level} className={`el-dist__col${level === 4 ? ' is-expectation' : ''}`}>
              {level === 4 && (
                <span className="el-dist__rule" aria-hidden="true">
                  <span>Grade expectation</span>
                </span>
              )}
              <button
                type="button"
                className={`el-dist__hit${isActive ? ' is-active' : ''}`}
                onPointerEnter={() => setActive(level)}
                onFocus={() => setActive(level)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(isActive ? null : level)}
                aria-label={`Level ${level}, ${LEVEL_NAME[level]} (${LEVEL_RANGE[level]}): ${count} learner${count === 1 ? '' : 's'}${count ? `: ${learners.map((l) => l.name).join(', ')}` : ''}`}
              >
                <span className="el-dist__bar-area">
                  <span className="el-dist__count">{count}</span>
                  <span
                    className={`el-dist__bar${isBelow ? ' is-below' : ''}${count === 0 ? ' is-empty' : ''}`}
                    style={{
                      height: count === 0 ? 2 : `${(count / max) * 100}%`,
                    }}
                  />
                </span>
                <span className="el-dist__level">{level}</span>
                <span className="el-dist__name">{LEVEL_NAME[level]}</span>
              </button>
              {isActive && (
                <div className={`el-chart-tooltip el-dist__tip${level >= 6 ? ' is-flipped' : ''}`} role="presentation">
                  <div className="el-chart-tooltip__title">
                    Level {level} · {LEVEL_NAME[level]} ({LEVEL_RANGE[level]})
                  </div>
                  <div className="el-chart-tooltip__row">
                    <strong className="tabular-nums">{count}</strong>
                    <span>learner{count === 1 ? '' : 's'}</span>
                  </div>
                  {count > 0 && (
                    <ul className="el-dist__names">
                      {learners.slice(0, SHOW_NAMES).map((l) => (
                        <li key={l.id}>
                          <span>{l.name}</span>
                          <span className="tabular-nums">{Math.round(l.percentage)}%</span>
                        </li>
                      ))}
                      {count > SHOW_NAMES && <li className="el-dist__more">and {count - SHOW_NAMES} more</li>}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <SrTable
        caption={label}
        head={['CAPS level', 'Learners', 'Who']}
        rows={levels.map(({ level, learners }) => [
          `Level ${level} ${LEVEL_NAME[level]} (${LEVEL_RANGE[level]})`,
          learners.length,
          learners.map((l) => `${l.name} ${Math.round(l.percentage)}%`).join(', ') || 'None',
        ])}
      />
    </figure>
  );
};

export default LevelDistribution;
