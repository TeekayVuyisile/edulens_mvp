import { marksheetMarks, subjectAverages, subjectChanges, termAverages } from '../../lib/progress';
import LevelDistribution from './LevelDistribution';
import ProgressTrend from './ProgressTrend';
import SubjectMeters from './SubjectMeters';

/**
 * The top of a class marksheet: the class average per term (always the whole year),
 * subject averages for the chosen term or year, and how many learners' averages sit at
 * each CAPS level. `sheet` follows the term filter; `yearSheet` is the whole year.
 */
const ClassOverview = ({ sheet, yearSheet, term }) => {
  const marks = marksheetMarks(sheet);
  const yearMarks = marksheetMarks(yearSheet ?? sheet);
  if (marks.length === 0) return null;
  const points = termAverages(yearMarks);
  const subjects = subjectAverages(marks);
  const className = sheet.class?.class_name ?? 'the class';
  const when = term ? `term ${term}` : 'this year';
  const learners = sheet.learners.map((l) => ({ id: l.learner_id, name: `${l.first_name} ${l.last_name}`, percentage: l.average }));

  return (
    <div className="el-panel__body el-class-overview">
      <div className="el-chart-pair">
        <div>
          <h3 className="el-chart-heading">
            Class average <span>· term by term</span>
          </h3>
          {points.length >= 2 ? (
            <ProgressTrend points={points} label={`${className} average mark per term`} height={210} />
          ) : (
            <p className="el-progress-hero__single">The trend appears once the class has marks from a second term.</p>
          )}
        </div>
        <div>
          <h3 className="el-chart-heading">
            Subjects <span>· {when}</span>
          </h3>
          <SubjectMeters
            subjects={subjects}
            changes={term ? {} : subjectChanges(yearMarks)}
            label={`${className} average mark per subject, ${when}`}
          />
        </div>
      </div>
      <div className="mt-4">
        <h3 className="el-chart-heading">
          Learners by average <span>· {when}. Hover or tap a level to see who’s in it.</span>
        </h3>
        <LevelDistribution rows={learners} label={`Learners per CAPS level by their average, ${when}`} />
      </div>
    </div>
  );
};

export default ClassOverview;
