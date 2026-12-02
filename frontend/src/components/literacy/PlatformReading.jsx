import { Table } from 'react-bootstrap';
import { LuBookOpenCheck } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { gradeLabel } from '../../lib/format';
import { LEVELS } from '../../lib/literacy';
import EmptyState from '../ui/EmptyState';

/** Counts of reading assessments across schools. No learner names. */
const PlatformReading = () => {
  const { data, error, loading } = useApi('/api/super-admin/literacy/summary');
  const summary = data?.summary;

  return (
    <section className="el-panel" aria-labelledby="platform-reading-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="platform-reading-heading" className="el-panel__title">
            Reading assessments
          </h2>
          <p className="el-panel__subtitle">
            {summary
              ? `${summary.assessments} assessments · ${summary.learners_assessed} learners in ${summary.year}, term ${summary.term}. Counts only.`
              : 'Counts only. Learner names stay at the school.'}
          </p>
        </div>
      </div>
      {error && !data ? (
        <EmptyState compact icon={LuBookOpenCheck} title="Couldn’t load reading counts">
          {error}
        </EmptyState>
      ) : loading && !summary ? (
        <div className="el-panel__body text-body-secondary">Loading reading counts…</div>
      ) : summary.assessments === 0 ? (
        <EmptyState compact icon={LuBookOpenCheck} title="No reading assessments this year" />
      ) : (
        <>
          <div className="el-table-wrap">
            <Table className="el-table">
              <thead>
                <tr>
                  <th scope="col">Grade</th>
                  <th scope="col" className="text-end">On track</th>
                  <th scope="col" className="text-end d-none d-sm-table-cell">Needs support</th>
                  <th scope="col" className="text-end d-none d-md-table-cell">{LEVELS.urgent.label}</th>
                </tr>
              </thead>
              <tbody>
                {summary.grades.map((grade) => (
                  <tr key={grade.grade}>
                    <th scope="row">
                      {gradeLabel(grade.grade)}
                      <div className="el-cell-secondary d-sm-none fw-normal">{grade.needs_support} need support</div>
                    </th>
                    <td className="text-end tabular-nums">{grade.on_track}</td>
                    <td className="text-end tabular-nums d-none d-sm-table-cell">{grade.needs_support}</td>
                    <td className="text-end tabular-nums d-none d-md-table-cell">{grade.urgent}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <ul className="el-list">
            {summary.schools.map((school) => (
              <li key={school.school_name}>
                <span className="el-cell-primary">{school.school_name}</span>
                <span className="el-cell-secondary text-end">
                  {school.assessments} assessments · {school.learners_assessed} learners
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

export default PlatformReading;
