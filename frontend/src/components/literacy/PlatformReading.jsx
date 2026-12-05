import { LuBookOpenCheck } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { gradeLabel } from '../../lib/format';
import EmptyState from '../ui/EmptyState';
import BandBars from '../charts/BandBars';

const GRADE_ORDER = ['R', '1', '2', '3'];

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
          <div className="el-panel__body">
            <BandBars
              label={`Reading levels per grade across schools, term ${summary.term}`}
              noLevelLabel="No level yet"
              rows={[...summary.grades]
                .sort((x, y) => GRADE_ORDER.indexOf(x.grade) - GRADE_ORDER.indexOf(y.grade))
                .map((grade) => ({ id: grade.grade, name: gradeLabel(grade.grade), counts: grade }))}
            />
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
