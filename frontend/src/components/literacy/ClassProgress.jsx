import { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuChartColumn, LuInfo } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { TERMS } from '../../lib/format';
import { formatScore, LEVELS, SUBTASKS } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import { TrendChart } from '../charts/Charts';
import BandBars from '../charts/BandBars';

const averageLine = (row) => {
  if (row.this_term.average == null) return 'No scores yet';
  const now = `Average ${formatScore(row.subtask, row.this_term.average)}`;
  return row.previous_term.average == null ? now : `${now} · was ${formatScore(row.subtask, row.previous_term.average)}`;
};

/** One class's reading progress for a term. Teachers and school admins share it. */
const ClassProgress = ({ klass, role = 'teacher' }) => {
  const [term, setTerm] = useState('');
  const [skillKey, setSkillKey] = useState('letter_sounds');
  const { data, error, loading, reload } = useApi(`/api/${role}/classes/${klass.class_id}/analytics`, {
    term: term || undefined,
  });
  const analytics = data?.analytics;

  if (error && !data) {
    return (
      <EmptyState compact icon={LuChartColumn} title="Couldn’t load progress" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (loading && !analytics) return <div className="el-panel__body text-body-secondary">Loading progress…</div>;
  if (!analytics || analytics.learners === 0) {
    return <EmptyState compact icon={LuChartColumn} title="No learners in this class yet" />;
  }

  const shownTerm = String(analytics.term);
  const assessed = analytics.learners - analytics.not_assessed.length;
  const skill = analytics.skills.find((row) => row.subtask === skillKey) ?? analytics.skills[0];
  const trend = (skill?.trend ?? [])
    .filter((point) => point.average != null)
    .map((point) => ({ term: `Term ${point.term}`, average: point.average }));

  return (
    <>
      <div className="el-toolbar">
        <Form.Select aria-label="Term" value={term || shownTerm} onChange={(e) => setTerm(e.target.value)}>
          {TERMS.map((item) => (
            <option key={item} value={item}>
              Term {item}
            </option>
          ))}
        </Form.Select>
        <span className="el-cell-secondary">
          <strong className="tabular-nums">
            {assessed} of {analytics.learners}
          </strong>{' '}
          assessed in term {shownTerm}
          {analytics.previous_term ? `, compared with term ${analytics.previous_term}` : ''}
        </span>
      </div>
      {analytics.provisional && (
        <p className="el-reading-note">
          <LuInfo aria-hidden="true" /> These benchmarks are provisional until they are confirmed, so treat the levels as a guide.
        </p>
      )}

      <div className="el-panel__body">
        <h3 className="el-chart-heading">
          Levels per skill <span>· term {shownTerm}</span>
        </h3>
        <BandBars
          label={`Reading levels per skill in term ${shownTerm}`}
          rows={analytics.skills.map((row) => ({
            id: row.subtask,
            name: SUBTASKS[row.subtask].label,
            meta: averageLine(row),
            counts: row.this_term,
          }))}
        />
      </div>

      {skill && trend.length > 0 && (
        <div className="el-panel__body">
          <Form.Select aria-label="Skill to chart" value={skill.subtask} onChange={(e) => setSkillKey(e.target.value)} className="mb-3">
            {analytics.skills.map((row) => (
              <option key={row.subtask} value={row.subtask}>
                {SUBTASKS[row.subtask].label}
              </option>
            ))}
          </Form.Select>
          <TrendChart
            data={trend}
            xKey="term"
            yKey="average"
            label={`${SUBTASKS[skill.subtask].label} average by term`}
            unit={SUBTASKS[skill.subtask].unit === 'percent' ? 'percent' : 'per minute'}
          />
        </div>
      )}

      <div className="el-panel__body d-grid gap-4">
        <div>
          <h3 className="el-panel__title h6">Who moved</h3>
          {analytics.moved.length === 0 ? (
            <p className="el-cell-secondary mb-0">Nobody changed level since the previous term.</p>
          ) : (
            <ul className="el-list">
              {analytics.moved.map((row) => (
                <li key={row.learner_id}>
                  <div>
                    <Link to={`/${role}/learners/${row.learner_id}`} className="el-cell-primary">
                      {row.first_name} {row.last_name}
                    </Link>
                    <div className="el-cell-secondary">
                      moved {row.direction} from {LEVELS[row.from].label} to {LEVELS[row.to].label}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {analytics.not_assessed.length > 0 && (
          <div>
            <h3 className="el-panel__title h6">Still to assess</h3>
            <ul className="el-list">
              {analytics.not_assessed.map((row) => (
                <li key={row.learner_id}>
                  <Link to={`/${role}/learners/${row.learner_id}`} className="el-cell-primary">
                    {row.first_name} {row.last_name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {analytics.pathways.total > 0 && (
          <p className="mb-0">
            <strong className="tabular-nums">
              {analytics.pathways.done} of {analytics.pathways.total}
            </strong>{' '}
            pathway activities done
          </p>
        )}

        {analytics.groups.length > 0 && (
          <div>
            <h3 className="el-panel__title h6">Reading groups</h3>
            <BandBars
              label={`Reading levels per group in term ${shownTerm}`}
              rows={analytics.groups.map((group) => ({
                id: group.name,
                name: group.name,
                meta: `${group.learners} learner${group.learners === 1 ? '' : 's'}`,
                counts: group,
              }))}
            />
          </div>
        )}
      </div>
    </>
  );
};

export default ClassProgress;
