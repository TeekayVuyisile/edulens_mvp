import { LuChartColumn } from 'react-icons/lu';
import { termAverages } from '../../lib/progress';
import EmptyState from '../ui/EmptyState';
import ProgressTrend from '../charts/ProgressTrend';
import RankedMeters from '../charts/RankedMeters';
import { Panel } from './LearnerPanels';

/**
 * A learner's average per subject (staff view), strongest first, each against the class
 * average on the same assessments. With `marks` from two or more terms, the average per
 * term is drawn above.
 */
const SubjectMarksPanel = ({ learner, performance, marks = [] }) => {
  const points = termAverages(marks);
  const withClass = performance.some((s) => s.class_average != null);
  return (
    <Panel
      id="marks-heading"
      title="Marks by subject"
      subtitle={
        withClass
          ? 'Average of all marked assessments, with the class average on the same assessments.'
          : 'Average of all marked assessments, with the CAPS achievement level.'
      }
    >
      {performance.length === 0 ? (
        <EmptyState compact icon={LuChartColumn} title="No marks yet">
          Marks appear here once {learner.first_name}’s teacher records an assessment.
        </EmptyState>
      ) : (
        <div className="el-panel__body">
          {points.length >= 2 && (
            <div className="mb-4">
              <h3 className="el-chart-heading">
                Term by term <span>· average of all subjects</span>
              </h3>
              <ProgressTrend points={points} label={`${learner.first_name}’s average mark per term`} height={200} />
            </div>
          )}
          <RankedMeters
            label={`${learner.first_name}’s average mark per subject`}
            compareLabel={withClass ? 'Class average' : null}
            rows={performance.map((s) => ({
              id: s.subject_name,
              name: s.subject_name,
              value: s.average,
              compare: s.class_average,
              meta: [
                `${s.assessments} assessment${s.assessments === 1 ? '' : 's'}`,
                s.class_average != null && `class ${s.class_average}%`,
              ]
                .filter(Boolean)
                .join(' · '),
            }))}
          />
        </div>
      )}
    </Panel>
  );
};

export default SubjectMarksPanel;
