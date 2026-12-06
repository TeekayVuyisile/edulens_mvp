import { Button, Table } from 'react-bootstrap';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { LuUsers } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { ageFrom, capsLevel } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import CapacityMeter from '../../../components/ui/CapacityMeter';

/** The Learners tab (the class page's first tab): the register with each learner's average. */
const ClassLearners = () => {
  const { klass, learners, openDialog } = useOutletContext();
  useDocumentTitle(klass.class_name);
  const navigate = useNavigate();

  return (
    <section className="el-panel" aria-labelledby="class-learners-title">
      <div className="el-panel__header">
        <h2 id="class-learners-title" className="el-panel__title">
          Learners
        </h2>
        <div className="el-class__capacity">
          <CapacityMeter count={klass.learner_count} capacity={klass.max_capacity} compact />
        </div>
      </div>
      {learners.length === 0 ? (
        <EmptyState
          compact
          icon={LuUsers}
          title="No learners yet"
          action={klass.is_active && <Button size="sm" onClick={() => openDialog('learner')}>Add a learner</Button>}
        >
          Add your learners one by one, or import the class register.
        </EmptyState>
      ) : (
        <div className="el-table-wrap">
          <Table className="el-table">
            <thead>
              <tr>
                <th scope="col">Learner</th>
                <th scope="col" className="d-none d-sm-table-cell">Age</th>
                <th scope="col" className="d-none d-md-table-cell">Guardian</th>
                <th scope="col" className="text-end">Average</th>
              </tr>
            </thead>
            <tbody>
              {learners.map((l) => (
                <tr key={l.learner_id} className="is-clickable" onClick={() => navigate(`/teacher/learners/${l.learner_id}`)}>
                  <td>
                    <Link to={`/teacher/learners/${l.learner_id}`} className="el-cell-primary text-reset" onClick={(e) => e.stopPropagation()}>
                      {l.last_name}, {l.first_name}
                    </Link>
                    {l.has_special_needs && (
                      <span className="el-support-dot" title="Needs learning support">
                        <span className="visually-hidden"> (needs learning support)</span>
                      </span>
                    )}
                  </td>
                  <td className="d-none d-sm-table-cell tabular-nums">{ageFrom(l.date_of_birth) ?? '—'}</td>
                  <td className="d-none d-md-table-cell">
                    <div>{l.guardian_name || '—'}</div>
                    {l.guardian_phone && <div className="el-cell-secondary">{l.guardian_phone}</div>}
                  </td>
                  <td className="text-end tabular-nums">
                    {l.average === null ? <span className="el-cell-secondary">No marks</span> : `${l.average}% · L${capsLevel(l.average)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
      <p className="el-panel__foot el-cell-secondary">Your school admin moves learners between classes.</p>
    </section>
  );
};

export default ClassLearners;
