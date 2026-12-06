import { useLayoutEffect, useRef, useState } from 'react';
import '../../styles/charts.css';

// Small pieces shared by the hand-drawn charts (Phase A). Colours come from the design
// tokens and were checked with the dataviz palette validator: indigo and amber pass the
// colour-blind separation and 3:1 contrast checks on the white panel surface.

export const INK = {
  series: '#2B4CB3', // on or above the grade expectation
  below: '#D97706', // below the grade expectation (always with a label or legend too)
  track: '#D6DFF5', // the lighter step of the series ramp
  trackBelow: '#FDF0D2',
  grid: '#E7E2D8',
  rule: '#D6D0C4',
  axis: '#5E6472',
  text: '#1B1E27',
  muted: '#4A4F5C',
  quiet: '#94A3B8',
};

/** The element's width, kept up to date (falls back to `initial` where ResizeObserver is missing). */
export const useWidth = (initial = 640) => {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const next = el.getBoundingClientRect().width;
      if (next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
};

/**
 * A smooth path through points that never overshoots them (monotone cubic,
 * Fritsch–Carlson), so a curve can't suggest a mark higher than the real one.
 */
export const monotonePath = (pts) => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  const n = pts.length;
  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const tangent = [slope[0]];
  for (let i = 1; i < n - 1; i += 1) {
    tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  tangent.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i += 1) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      tangent[i] = (3 / h) * a * slope[i];
      tangent[i + 1] = (3 / h) * b * slope[i];
    }
  }
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const third = dx[i] / 3;
    d += ` C${pts[i].x + third},${pts[i].y + tangent[i] * third} ${pts[i + 1].x - third},${pts[i + 1].y - tangent[i + 1] * third} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return d;
};
