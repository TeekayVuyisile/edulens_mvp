import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuBookOpenCheck } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../lib/format';
import { formatScore, SUBTASKS } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';

/** A learner's reading assessments, newest first, on the teacher's learner page. */
const ReadingPanel = ({ learner }) => {
  const { data, error, reload } = useApi('/api/teacher/literacy/assessments', { learner_id: learner.learner_id });
  const sittings = data?.assessments ?? [];

  return (
    <section className="el-panel" aria-labelledby="reading-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="reading-heading" className="el-panel__title">
            Reading assessments
          </h2>
          <p className="el-panel__subtitle">Letter sounds, words, reading fluency and comprehension.</p>
        </div>
        {learner.class_is_active && (
          <Link to={`/teacher/literacy/assess/${learner.learner_id}`} className="btn btn-primary btn-sm">
            Assess reading
          </Link>
        )}
      </div>
      {error && !data ? (
        <EmptyState compact icon={LuBookOpenCheck} title="Couldn’t load reading results" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : data && sittings.length === 0 ? (
        <EmptyState compact icon={LuBookOpenCheck} title="Not assessed yet">
          A reading assessment takes about 10 minutes, one to one.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {sittings.map((s) => (
            <li key={s.literacy_assessment_id} className="el-reading-row">
              <Link to={`/teacher/literacy/results/${s.literacy_assessment_id}`} className="el-cell-primary">
                {formatDate(s.recorded_at)} · Term {s.term}
              </Link>
              <div className="el-cell-secondary">{s.form_title}</div>
              <ul className="el-reading-row__scores" aria-label="Scores">
                {s.results.map((r) => (
                  <li key={r.subtask} className="el-chip">
                    {SUBTASKS[r.subtask].label}: <span className="tabular-nums">{formatScore(r.subtask, r.score)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ReadingPanel;
