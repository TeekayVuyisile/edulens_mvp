import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import '../../styles/charts.css';
import { SrTable } from './ChartParts';

/** Reading levels in the order they're stacked, with staff wording. */
const BANDS = [
  { key: 'on_track', label: 'On track' },
  { key: 'needs_support', label: 'Needs support' },
  { key: 'urgent', label: 'Needs urgent support' },
  { key: 'no_level', label: 'Not assessed' },
];

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/**
 * Shares of learners per reading level as 100% stacked bars, one per row (a skill, a
 * grade, a group), so rows compare at a glance. Each segment carries its count when
 * there's room, the row ends with "12 of 20 on track", hovering a segment gives the
 * level, count and share, and a table repeats it all. Colours are the status palette
 * (validated: green / amber / red pass the colour-blind and contrast checks) and are
 * never alone: the legend, counts and words carry the same.
 *
 * rows: [{ id, name, to?, meta?, counts: { on_track, needs_support, urgent, no_level } }]
 * onSelect(band): makes segments buttons (e.g. to filter a list); `selected` marks one.
 * Other splits (year-end outcomes, consent answers) pass their own `bands` (each key needs
 * an `.el-band--<key>` colour), `unit` and `figure(counts, sum)` for the end of the row.
 */
const BandBars = ({ rows, label, noLevelLabel = 'Not assessed', onSelect, selected = null, size = 'md', bands: ownBands, unit = 'learner', figure }) => {
  const reduce = useReducedMotion();
  const [tip, setTip] = useState(null); // { row, band }
  const bands = ownBands ?? BANDS.map((b) => (b.key === 'no_level' ? { ...b, label: noLevelLabel } : b));
  const total = (counts) => bands.reduce((n, b) => n + (counts[b.key] ?? 0), 0);

  return (
    <figure className={`el-bands el-bands--${size}`} aria-label={label}>
      <ul className="el-legend el-bands__legend" aria-label="Legend">
        {bands.map((b) => (
          <li key={b.key}>
            <span className={`el-legend__swatch el-band--${b.key}`} aria-hidden="true" /> {b.label}
          </li>
        ))}
      </ul>
      <ul className="el-bands__list">
        {rows.map((row, r) => {
          const sum = total(row.counts);
          const sentence = sum
            ? bands
                .filter((b) => row.counts[b.key])
                .map((b) => `${row.counts[b.key]} ${b.label.toLowerCase()}`)
                .join(', ')
            : `no ${unit}s`;
          return (
            <li key={row.id} className="el-bands__row">
              {row.name && (
                <div className="el-bands__name">
                  {row.to ? (
                    <Link to={row.to} className="el-cell-primary">
                      {row.name}
                    </Link>
                  ) : (
                    <span className="el-cell-primary">{row.name}</span>
                  )}
                  {row.meta && <span className="el-rank__meta">{row.meta}</span>}
                </div>
              )}
              <div
                className="el-bands__bar"
                {...(onSelect ? { role: 'group' } : { role: 'img' })}
                aria-label={`${row.name ? `${row.name}: ` : ''}${sentence}`}
                onPointerLeave={() => setTip(null)}
              >
                {sum === 0 && <span className="el-bands__empty" />}
                {bands.map((b, i) => {
                  const count = row.counts[b.key] ?? 0;
                  if (!count) return null;
                  const shown = bands.filter((x) => row.counts[x.key]);
                  const edge = shown[0].key === b.key ? ' is-start' : shown[shown.length - 1].key === b.key ? ' is-end' : '';
                  const share = Math.round((count / sum) * 100);
                  const Tag = onSelect ? 'button' : 'span';
                  const isTip = tip && tip.row === r && tip.band === b.key;
                  return (
                    <Tag
                      key={b.key}
                      {...(onSelect && {
                        type: 'button',
                        onClick: () => onSelect(selected === b.key ? 'all' : b.key),
                        'aria-pressed': selected === b.key,
                        'aria-label': `${b.label}: ${plural(count, unit)} (${share}%)`,
                        onFocus: () => setTip({ row: r, band: b.key }),
                        onBlur: () => setTip(null),
                      })}
                      className={`el-bands__seg el-band--${b.key}${selected && selected !== b.key ? ' is-dimmed' : ''}`}
                      style={{ flexGrow: count, flexBasis: 0 }}
                      onPointerEnter={() => setTip({ row: r, band: b.key })}
                    >
                      <motion.span
                        className="el-bands__fill"
                        initial={reduce ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.55, delay: Math.min(r * 0.06 + i * 0.05, 0.6), ease: [0.22, 1, 0.36, 1] }}
                      />
                      {share >= (size === 'lg' ? 6 : 9) && (
                        <span className="el-bands__count" aria-hidden="true">
                          {count}
                        </span>
                      )}
                      {isTip && (
                        <span className={`el-chart-tooltip el-bands__tip${edge}`} role="presentation">
                          <span className="el-chart-tooltip__title">{b.label}</span>
                          <span className="el-chart-tooltip__row">
                            <strong className="tabular-nums">{count}</strong>
                            <span>
                              of {sum} ({share}%)
                            </span>
                          </span>
                        </span>
                      )}
                    </Tag>
                  );
                })}
              </div>
              <div className="el-bands__figure">
                {sum === 0 ? (
                  <span className="el-cell-secondary">No {unit}s</span>
                ) : figure ? (
                  figure(row.counts, sum)
                ) : (
                  <>
                    <strong className="tabular-nums">{row.counts.on_track ?? 0}</strong>
                    <span className="el-cell-secondary"> of {sum} on track</span>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <SrTable
        caption={label}
        head={['Row', ...bands.map((b) => b.label)]}
        rows={rows.map((row) => [row.name || label, ...bands.map((b) => row.counts[b.key] ?? 0)])}
      />
    </figure>
  );
};

export default BandBars;
