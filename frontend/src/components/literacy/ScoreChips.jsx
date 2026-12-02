import { LuCircleAlert, LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { formatScore, LEVELS, SUBTASKS } from '../../lib/literacy';

// A different shape per level, so it never rests on colour alone.
const LEVEL_ICONS = { on_track: LuCircleCheck, needs_support: LuCircleAlert, urgent: LuTriangleAlert };

/** Scores as chips, each tinted and marked with its level when a benchmark applies. */
const ScoreChips = ({ results, label }) => (
  <ul className="el-reading-row__scores" aria-label={label}>
    {results.map((r) => {
      const Icon = LEVEL_ICONS[r.band];
      return (
        <li key={r.subtask} className={`el-chip${r.band ? ` el-tone--${LEVELS[r.band].tone}` : ''}`}>
          {Icon && <Icon aria-hidden="true" />}
          <span>
            {SUBTASKS[r.subtask].label}: <span className="tabular-nums">{formatScore(r.subtask, r.score)}</span>
            {r.band && <span className="visually-hidden"> ({LEVELS[r.band].label.toLowerCase()})</span>}
          </span>
        </li>
      );
    })}
  </ul>
);

export default ScoreChips;
