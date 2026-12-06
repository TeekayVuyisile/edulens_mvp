import { Button } from 'react-bootstrap';
import { useOutletContext } from 'react-router-dom';
import { LuBookOpen, LuPlus, LuTrash2 } from 'react-icons/lu';
import { gradeLabel } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';

/** School › Curricula: what the school teaches, per grade and year. */
const SchoolCurricula = () => {
  const { curricula, setDialog } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="curricula-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="curricula-heading" className="el-panel__title">
            Curricula
          </h2>
          <p className="el-panel__subtitle">What this school teaches, per grade and year.</p>
        </div>
        <Button size="sm" onClick={() => setDialog('assign')} className="d-inline-flex align-items-center gap-2">
          <LuPlus aria-hidden="true" /> Assign
        </Button>
      </div>
      {curricula.length === 0 ? (
        <EmptyState compact icon={LuBookOpen} title="No curriculum assigned">
          Teachers pick subjects and topics from the school’s curricula when they create assessments.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {curricula.map((a) => (
            <li key={a.assignment_id}>
              <div className="el-person">
                <span className="el-avatar el-avatar--sm el-avatar--soft" aria-hidden="true">
                  <LuBookOpen />
                </span>
                <div className="el-person__text">
                  <div className="el-cell-primary">{a.curriculum_name}</div>
                  <div className="el-cell-secondary">
                    {gradeLabel(a.grade_level)} · {a.academic_year}
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                variant="light"
                className="text-danger"
                onClick={() => setDialog({ unassign: a })}
                aria-label={`Remove ${a.curriculum_name} for ${gradeLabel(a.grade_level)} ${a.academic_year}`}
              >
                <LuTrash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default SchoolCurricula;
