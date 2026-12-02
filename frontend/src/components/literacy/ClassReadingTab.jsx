import { useMemo } from 'react';
import { Button, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuBookOpenCheck, LuPrinter } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { currentTerm, formatDate, fullName } from '../../lib/format';
import { formatScore, SUBTASKS } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import TableSkeleton from '../ui/TableSkeleton';

/** A class's reading assessments this year: each learner's latest result, and who is still to do. */
const ClassReadingTab = ({ klass, learners }) => {
  const { data, error, reload } = useApi('/api/teacher/literacy/assessments', {
    class_id: klass.class_id,
    year: klass.academic_year,
    limit: 200,
  });
  const formsQuery = useApi('/api/teacher/literacy/forms', { grade: klass.grade_level });
  const sheetForm =
    formsQuery.data?.forms.find((f) => f.language === (klass.language_of_teaching ?? 'English')) ?? formsQuery.data?.forms[0];

  // The list is newest first, so the first sitting seen per learner is their latest.
  const latest = useMemo(() => {
    const map = new Map();
    for (const s of data?.assessments ?? []) if (!map.has(s.learner_id)) map.set(s.learner_id, s);
    return map;
  }, [data]);
  const term = Number(currentTerm());
  const doneThisTerm = learners.filter((l) => latest.get(l.learner_id)?.term === term).length;

  if (error && !data) {
    return (
      <EmptyState compact icon={LuBookOpenCheck} title="Couldn’t load reading results" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }
  if (learners.length === 0) {
    return <EmptyState compact icon={LuBookOpenCheck} title="No learners in this class yet" />;
  }

  return (
    <>
      <div className="el-reading-summary">
        <p className="mb-0">
          <strong className="tabular-nums">
            {doneThisTerm} of {learners.length}
          </strong>{' '}
          assessed in term {term}
        </p>
        {sheetForm && (
          <Link
            to={`/teacher/literacy/forms/${sheetForm.form_id}/sheet`}
            target="_blank"
            rel="noopener"
            className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-2"
          >
            <LuPrinter aria-hidden="true" /> Learner sheet
            <span className="visually-hidden"> (opens in a new tab)</span>
          </Link>
        )}
      </div>
      <div className="el-table-wrap">
        <Table className="el-table">
          <thead>
            <tr>
              <th scope="col">Learner</th>
              <th scope="col" className="d-none d-md-table-cell">Latest scores</th>
              <th scope="col" className="el-cell-actions">
                <span className="visually-hidden">Assess</span>
              </th>
            </tr>
          </thead>
          {!data ? (
            <TableSkeleton rows={Math.min(learners.length, 6)} columns={3} />
          ) : (
            <tbody>
              {learners.map((l) => {
                const s = latest.get(l.learner_id);
                const scores = s && (
                  <ul className="el-reading-row__scores" aria-label={`${l.first_name}’s latest scores`}>
                    {s.results.map((r) => (
                      <li key={r.subtask} className="el-chip">
                        {SUBTASKS[r.subtask].label}: <span className="tabular-nums">{formatScore(r.subtask, r.score)}</span>
                      </li>
                    ))}
                  </ul>
                );
                return (
                  <tr key={l.learner_id}>
                    <td>
                      <Link to={`/teacher/learners/${l.learner_id}`} className="el-cell-primary text-reset">
                        {fullName(l)}
                      </Link>
                      <div className="el-cell-secondary">
                        {s ? (
                          <Link to={`/teacher/literacy/results/${s.literacy_assessment_id}`}>
                            {formatDate(s.recorded_at)} · term {s.term}
                          </Link>
                        ) : (
                          'Not assessed this year'
                        )}
                      </div>
                      <div className="d-md-none">{scores}</div>
                    </td>
                    <td className="d-none d-md-table-cell">{scores ?? <span className="text-body-secondary">—</span>}</td>
                    <td className="el-cell-actions">
                      {klass.is_active && (
                        <Link
                          to={`/teacher/literacy/assess/${l.learner_id}`}
                          className={`btn btn-sm ${s?.term === term ? 'btn-outline-primary' : 'btn-primary'}`}
                          aria-label={`Assess ${fullName(l)}`}
                        >
                          Assess
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          )}
        </Table>
      </div>
    </>
  );
};

export default ClassReadingTab;
