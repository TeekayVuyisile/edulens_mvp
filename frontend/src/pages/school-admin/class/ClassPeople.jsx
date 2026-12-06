import { Button, Table } from 'react-bootstrap';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { LuArrowRightLeft, LuEye, LuStar, LuUserMinus, LuUserPlus, LuUsers } from 'react-icons/lu';
import { ageFrom, CAPS_LEVELS, capsLevel, fullName, initials, plural } from '../../../lib/format';
import EmptyState from '../../../components/ui/EmptyState';
import RowActions from '../../../components/ui/RowActions';
import CapacityMeter from '../../../components/ui/CapacityMeter';

/** Class › Learners & teachers: the register, and who teaches the class. */
const ClassPeople = () => {
  const { klass, learners, setDialog, makeClassTeacher } = useOutletContext();
  const navigate = useNavigate();
  return (
    <div className="el-split">
      <section className="el-panel" aria-labelledby="learners-heading">
        <div className="el-panel__header">
          <div>
            <h2 id="learners-heading" className="el-panel__title">
              Learners
            </h2>
            <p className="el-panel__subtitle">{plural(learners.length, 'learner')} in this class.</p>
          </div>
        </div>
        {learners.length === 0 ? (
          <EmptyState
            compact
            icon={LuUsers}
            title="No learners yet"
            action={
              klass.is_active && (
                <Button size="sm" onClick={() => setDialog({ type: 'add' })}>
                  Add learners
                </Button>
              )
            }
          >
            Add learners who aren’t in a class yet, or move them from another class.
          </EmptyState>
        ) : (
          <div className="el-table-wrap">
            <Table className="el-table">
              <thead>
                <tr>
                  <th scope="col">Learner</th>
                  <th scope="col" className="d-none d-sm-table-cell">Age</th>
                  <th scope="col" className="d-none d-lg-table-cell">Guardian</th>
                  <th scope="col" className="text-end">Average</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {learners.map((learner) => {
                  const open = () => navigate(`/school-admin/learners/${learner.learner_id}`);
                  return (
                    <tr key={learner.learner_id} className="is-clickable" onClick={open}>
                      <td>
                        <div className="el-cell-primary">
                          {learner.last_name}, {learner.first_name}
                          {learner.has_special_needs && (
                            <span className="el-support-dot" title="Needs learning support">
                              <span className="visually-hidden"> (needs learning support)</span>
                            </span>
                          )}
                        </div>
                        {learner.admission_number && (
                          <div className="el-cell-secondary font-monospace">{learner.admission_number}</div>
                        )}
                      </td>
                      <td className="d-none d-sm-table-cell tabular-nums">{ageFrom(learner.date_of_birth) ?? '—'}</td>
                      <td className="d-none d-lg-table-cell">
                        <div>{learner.guardian_name || '—'}</div>
                        {learner.guardian_phone && <div className="el-cell-secondary">{learner.guardian_phone}</div>}
                      </td>
                      <td className="text-end text-nowrap">
                        {learner.average === null ? (
                          <span className="el-cell-secondary">No marks</span>
                        ) : (
                          <span title={CAPS_LEVELS[capsLevel(learner.average)]}>
                            <span className="tabular-nums fw-semibold">{learner.average}%</span>
                            <span className="el-cell-secondary d-none d-md-inline"> · L{capsLevel(learner.average)}</span>
                          </span>
                        )}
                      </td>
                      <td className="el-cell-actions">
                        <RowActions
                          label={`Actions for ${fullName(learner)}`}
                          items={[
                            { label: 'View record', icon: LuEye, onClick: open },
                            {
                              label: 'Move to another class',
                              icon: LuArrowRightLeft,
                              onClick: () => setDialog({ type: 'move', learner: { ...learner, current_class_id: klass.class_id } }),
                            },
                            null,
                            { label: 'Take out of class', icon: LuUserMinus, danger: true, onClick: () => setDialog({ type: 'remove', learner }) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </section>

      <div className="el-stack">
        <section className="el-panel" aria-labelledby="teachers-heading">
          <div className="el-panel__header">
            <div>
              <h2 id="teachers-heading" className="el-panel__title">
                Teachers
              </h2>
              <p className="el-panel__subtitle">They see these learners and record their marks.</p>
            </div>
            {klass.is_active && (
              <Button size="sm" onClick={() => setDialog({ type: 'assign' })} className="d-inline-flex align-items-center gap-2">
                <LuUserPlus aria-hidden="true" /> Assign
              </Button>
            )}
          </div>
          {klass.teachers.length === 0 ? (
            <EmptyState
              compact
              icon={LuUsers}
              title="No teacher yet"
              action={
                klass.is_active && (
                  <Button size="sm" onClick={() => setDialog({ type: 'assign' })}>
                    Assign a class teacher
                  </Button>
                )
              }
            >
              A class needs a teacher before marks can be recorded.
            </EmptyState>
          ) : (
            <ul className="el-list">
              {klass.teachers.map((teacher) => (
                <li key={teacher.user_id}>
                  <div className="el-person">
                    <span className="el-avatar el-avatar--sm" aria-hidden="true">
                      {initials(teacher.first_name, teacher.last_name)}
                    </span>
                    <div className="el-person__text">
                      <div className="el-cell-primary">
                        {teacher.first_name} {teacher.last_name}
                      </div>
                      <div className="el-cell-secondary">
                        {teacher.is_primary ? 'Class teacher' : 'Support teacher'}
                        {!teacher.is_active && ' · deactivated'}
                      </div>
                    </div>
                  </div>
                  <RowActions
                    label={`Actions for ${teacher.first_name} ${teacher.last_name}`}
                    items={[
                      {
                        label: 'Make class teacher',
                        icon: LuStar,
                        onClick: () => makeClassTeacher(teacher),
                        hidden: teacher.is_primary || !teacher.is_active,
                      },
                      { label: 'Remove from class', icon: LuUserMinus, danger: true, onClick: () => setDialog({ type: 'unassign', teacher }) },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="el-panel" aria-labelledby="capacity-heading">
          <div className="el-panel__header">
            <h2 id="capacity-heading" className="el-panel__title">
              Places
            </h2>
            <Button size="sm" variant="light" onClick={() => setDialog({ type: 'edit' })}>
              Change
            </Button>
          </div>
          <div className="el-panel__body">
            <CapacityMeter count={klass.learner_count} capacity={klass.max_capacity} />
          </div>
        </section>
      </div>
    </div>
  );
};

export default ClassPeople;
