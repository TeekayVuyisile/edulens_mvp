import { useId, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CAPS_LEVELS, capsLevel } from '../../lib/format';
import { EXPECTATION, termLabel } from '../../lib/progress';
import { INK, monotonePath, useWidth } from './chartKit';
import { ChartTip, SrTable } from './ChartParts';

const PAD = { top: 30, right: 22, bottom: 40, left: 40 };
const TICKS = [0, 25, 50, 75, 100];

/**
 * Average mark per term on a 0–100% scale, with the grade expectation (50%, CAPS
 * level 4) drawn as a labelled rule. One series, so no legend: the heading names it.
 * Hover or arrow keys move a crosshair between terms; the tooltip gives the average,
 * the CAPS level and how many marks it's based on. The latest point carries its value.
 *
 * points: [{ key, year, term, average, count }] oldest first (lib/progress termAverages).
 */
const ProgressTrend = ({ points, label, height = 220 }) => {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const reduce = useReducedMotion();
  const gradient = useId();
  const clip = useId();

  const plotW = Math.max(120, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const showYear = new Set(points.map((p) => p.year)).size > 1;
  // Few points sit apart from the edges rather than clinging to them.
  const inset = points.length <= 3 ? plotW * 0.12 : 8;
  const x = (i) => PAD.left + inset + (points.length === 1 ? (plotW - 2 * inset) / 2 : (i * (plotW - 2 * inset)) / (points.length - 1));
  const y = (v) => PAD.top + plotH - (Math.max(0, Math.min(100, v)) / 100) * plotH;
  const pts = points.map((p, i) => ({ ...p, x: x(i), y: y(p.average) }));
  const line = monotonePath(pts);
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${y(0)} L${pts[0].x},${y(0)} Z` : '';
  const last = pts[pts.length - 1];
  const shown = active === null ? null : pts[active];

  const nearest = (clientX, rect) => {
    const px = clientX - rect.left;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - px) < Math.abs(pts[best].x - px)) best = i;
    });
    return best;
  };

  const onKey = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const start = active ?? pts.length - 1;
      setActive(Math.max(0, Math.min(pts.length - 1, start + (e.key === 'ArrowRight' ? 1 : -1))));
    } else if (e.key === 'Escape') {
      setActive(null);
    }
  };

  const draw = reduce
    ? {}
    : {
        initial: { pathLength: 0 },
        animate: { pathLength: 1 },
        transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
      };

  return (
    <figure className="el-trend" ref={ref}>
      <div
        className="el-trend__plot"
        tabIndex={0}
        role="group"
        aria-label={`${label}. Use the left and right arrow keys to read each term.`}
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? pts.length - 1)}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setActive(null)}
      >
        <svg width={width} height={height} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={INK.series} stopOpacity={0.16} />
              <stop offset="100%" stopColor={INK.series} stopOpacity={0} />
            </linearGradient>
            <clipPath id={clip}>
              <rect x={PAD.left} y={PAD.top - 12} width={plotW} height={plotH + 12} />
            </clipPath>
          </defs>

          {TICKS.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={t === EXPECTATION ? INK.rule : INK.grid}
                strokeWidth={1}
              />
              <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="el-trend__tick">
                {t}%
              </text>
            </g>
          ))}
          <text x={PAD.left + 6} y={y(EXPECTATION) + 15} className="el-trend__rule-label">
            Grade expectation
          </text>

          {area && (
            <motion.path
              d={area}
              fill={`url(#${gradient})`}
              clipPath={`url(#${clip})`}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.35 }}
            />
          )}
          {pts.length > 1 && (
            <motion.path
              d={line}
              fill="none"
              stroke={INK.series}
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              {...draw}
            />
          )}

          {shown && <line x1={shown.x} x2={shown.x} y1={PAD.top - 8} y2={y(0)} stroke={INK.rule} strokeWidth={1} />}

          {pts.map((p, i) => {
            const isLast = i === pts.length - 1;
            const isActive = active === i;
            const fill = p.average < EXPECTATION ? INK.below : INK.series;
            return (
              <g key={p.key}>
                {isLast && <circle cx={p.x} cy={p.y} r={11} fill={fill} opacity={0.12} />}
                <motion.circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 6.5 : isLast ? 5.5 : 4.5}
                  fill={fill}
                  stroke="#fff"
                  strokeWidth={2}
                  initial={reduce ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{
                    delay: reduce ? 0 : 0.15 + i * 0.08,
                    type: 'spring',
                    stiffness: 420,
                    damping: 24,
                  }}
                  style={{ transformOrigin: `${p.x}px ${p.y}px` }}
                />
                <text x={p.x} y={y(0) + 18} textAnchor="middle" className={`el-trend__x${isActive || isLast ? ' is-strong' : ''}`}>
                  {`T${p.term}`}
                </text>
                {showYear && (i === 0 || pts[i - 1].year !== p.year) && (
                  <text x={p.x} y={y(0) + 32} textAnchor="middle" className="el-trend__year">
                    {p.year}
                  </text>
                )}
              </g>
            );
          })}

          {/* Only the latest value is printed; the rest are in the tooltip and the table. */}
          {last && active === null && (
            <text x={last.x} y={last.y - 15} textAnchor={last.x > PAD.left + plotW - 24 ? 'end' : 'middle'} className="el-trend__value">
              {`${last.average}%`}
            </text>
          )}
        </svg>

        {shown && (
          <ChartTip x={shown.x} y={shown.y} width={width} title={`Term ${shown.term} · ${shown.year}`}>
            <div className="el-chart-tooltip__row">
              <span
                className="el-chart-tooltip__key"
                style={{
                  background: shown.average < EXPECTATION ? INK.below : INK.series,
                }}
                aria-hidden="true"
              />
              <strong className="tabular-nums">{shown.average}%</strong>
              <span>average</span>
            </div>
            <div className="el-chart-tip__note">
              Level {capsLevel(shown.average)} · {CAPS_LEVELS[capsLevel(shown.average)].replace(/ \(.*\)/, '')}
            </div>
            <div className="el-chart-tip__note">
              From {shown.count} mark{shown.count === 1 ? '' : 's'}
            </div>
          </ChartTip>
        )}
      </div>
      <div className="visually-hidden" aria-live="polite">
        {shown ? `Term ${shown.term} ${shown.year}: ${shown.average}% average, level ${capsLevel(shown.average)}` : ''}
      </div>
      <SrTable
        caption={label}
        head={['Term', 'Average', 'CAPS level', 'Marks']}
        rows={points.map((p) => [termLabel(p, true), `${p.average}%`, `Level ${capsLevel(p.average)}`, p.count])}
      />
    </figure>
  );
};

export default ProgressTrend;
