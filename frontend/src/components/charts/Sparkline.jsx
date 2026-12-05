import { useId } from 'react';
import { EXPECTATION } from '../../lib/progress';
import { INK, monotonePath } from './chartKit';

/**
 * A tiny trend (average per term) for a card: the history in a quiet grey, the latest
 * term as an indigo dot (amber below the grade expectation). Decorative: the card says
 * the numbers in words, so this is hidden from screen readers.
 */
const Sparkline = ({ points, width = 112, height = 40 }) => {
  const gradient = useId();
  if (points.length < 2) return null;
  const pad = 5;
  const values = points.map((p) => p.average);
  // A little headroom so small changes are visible without exaggerating them.
  const min = Math.max(0, Math.min(...values) - 10);
  const max = Math.min(100, Math.max(...values) + 10);
  const x = (i) => pad + (i * (width - 2 * pad)) / (points.length - 1);
  const y = (v) => height - pad - ((v - min) / (max - min || 1)) * (height - 2 * pad);
  const pts = points.map((p, i) => ({ x: x(i), y: y(p.average) }));
  const line = monotonePath(pts);
  const last = pts[pts.length - 1];
  const lastValue = values[values.length - 1];
  return (
    <svg className="el-sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={INK.series} stopOpacity={0.14} />
          <stop offset="100%" stopColor={INK.series} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${last.x},${height} L${pts[0].x},${height} Z`} fill={`url(#${gradient})`} />
      <path d={line} fill="none" stroke={INK.quiet} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r={4.5} fill={lastValue < EXPECTATION ? INK.below : INK.series} stroke="#fff" strokeWidth={2} />
    </svg>
  );
};

export default Sparkline;
