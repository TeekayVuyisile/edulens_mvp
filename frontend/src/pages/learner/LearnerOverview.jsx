import { Link, useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useApi';
import { formatDate, fullName } from '../../lib/format';
import SubjectMarksPanel from '../../components/learners/SubjectMarksPanel';
import { LevelPill, Panel, SupportPanel } from '../../components/learners/LearnerPanels';

/** Overview: marks by subject (against the class), the latest marks and support needs. */
const LearnerOverview = () => {
  const { learner, performance, marks, base, anonymised } = useOutletContext();
  useDocumentTitle(fullName(learner));
  const latest = marks.slice(0, 4);

  return (
    <div className="el-split">
      <SubjectMarksPanel learner={learner} performance={performance} marks={marks} />
      <div className="el-stack">
        {latest.length > 0 && (
          <Panel
            id="latest-marks-heading"
            title="Latest marks"
            badge={
              <Link to={`${base}/marks`} className="el-panel__link">
                All marks
              </Link>
            }
          >
            <ul className="el-list">
              {latest.map((m) => (
                <li key={m.assessment_id}>
                  <span className="min-w-0">
                    <span className="el-cell-primary d-block">{m.assessment_name}</span>
                    <span className="el-cell-secondary">
                      {[m.subject_name, m.scheduled_date && formatDate(m.scheduled_date)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="d-flex align-items-center gap-2 flex-shrink-0">
                    <span className="tabular-nums fw-semibold">{Math.round(m.percentage)}%</span>
                    <LevelPill percentage={m.percentage} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {/* Support and health only when there is something to know (the full record is under Details & family). */}
        {!anonymised && (learner.has_special_needs || learner.medical_notes) && <SupportPanel learner={learner} />}
      </div>
    </div>
  );
};

export default LearnerOverview;
