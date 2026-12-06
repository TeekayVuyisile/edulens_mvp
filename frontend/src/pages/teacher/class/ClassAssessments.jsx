import { Button } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuClipboardList } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { formatDate } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import ProgressMeter from '../../../components/ui/ProgressMeter';

/** The Assessments tab: the class's assessments with how far marking has got. */
const ClassAssessments = () => {
  const { klass, openDialog } = useOutletContext();
  useDocumentTitle(`${klass.class_name} · Assessments`);
  const { data, loading } = useApi('/api/teacher/assessments', { class_id: klass.class_id });
  const assessments = data?.assessments ?? [];

  return (
    <section className="el-panel" aria-label="Assessments">
      {loading && !data ? (
        <div className="el-panel__body text-body-secondary">Loading…</div>
      ) : assessments.length === 0 ? (
        <EmptyState
          compact
          icon={LuClipboardList}
          title="No assessments yet"
          action={klass.is_active && <Button size="sm" onClick={() => openDialog('assessment')}>Create one</Button>}
        >
          Create a test or task for this class, then enter marks.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {assessments.map((a) => (
            <li key={a.assessment_id}>
              <Link to={`/teacher/assessments/${a.assessment_id}`} className="el-list-link">
                <span className="min-w-0">
                  <span className="el-cell-primary d-block">{a.assessment_name}</span>
                  <span className="el-cell-secondary">
                    {[a.subject_name, `Term ${a.term_number}`, a.scheduled_date && formatDate(a.scheduled_date)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="d-flex align-items-center gap-3">
                  <span className="d-none d-sm-block el-cell-progress">
                    <ProgressMeter value={a.marked_count} max={a.learner_count} label="marked" compact />
                  </span>
                  <span className="tabular-nums fw-semibold">{a.average === null ? '—' : `${a.average}%`}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ClassAssessments;
