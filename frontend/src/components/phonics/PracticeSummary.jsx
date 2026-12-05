import { LuGamepad2 } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../lib/format';
import { GAME_LABELS } from '../../lib/phonics';
import EmptyState from '../ui/EmptyState';
import InfoButton from '../ui/InfoButton';

const where = { home: 'At home', class: 'In class' };

/**
 * A short list of recent games: how many were right, and whether it was at home or in class.
 * Pass `query` (a useApi result for the same list) when the page has already fetched it.
 */
const PracticeSummary = ({ url, query, audience = 'teacher' }) => {
  const own = useApi(query ? null : url);
  const { data, error, loading } = query ?? own;
  const rows = data?.practice ?? [];

  return (
    <section className="el-panel" aria-labelledby="phonics-practice-title">
      <div className="el-panel__header">
        <div>
          <div className="el-title-row">
            <h2 id="phonics-practice-title" className="el-panel__title">
              Phonics practice
            </h2>
            {audience === 'parent' && (
              <InfoButton label="About phonics practice" title="Phonics practice">
                <p className="mb-0">
                  These are games played on this phone. The teacher can see that you practised, not each answer.
                </p>
              </InfoButton>
            )}
          </div>
          {audience !== 'parent' && (
            <p className="el-panel__subtitle">
              In class, and practice done at home. Each line is the score, not every answer.
            </p>
          )}
        </div>
      </div>
      {error && !data ? (
        <p className="el-panel__body text-body-secondary mb-0">{error}</p>
      ) : loading && !data ? (
        <p className="el-panel__body text-body-secondary mb-0">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState compact icon={LuGamepad2} title="No games yet" />
      ) : (
        <ul className="el-list">
          {rows.map((row) => (
            <li key={row.session_id}>
              <div>
                <div className="el-cell-primary">{GAME_LABELS[row.game] ?? row.game}</div>
                <div className="el-cell-secondary">
                  {where[row.played_on]} · Level {row.level ?? 1} · {formatDate(row.recorded_at)}
                </div>
              </div>
              <span className="fw-semibold tabular-nums">
                {row.correct} of {row.played}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default PracticeSummary;
