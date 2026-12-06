import { useOutletContext } from 'react-router-dom';
import { LuChartColumn } from 'react-icons/lu';
import { useDocumentTitle } from '../../../hooks/useApi';
import { CAPS_LEVELS, fullName } from '../../../lib/format';
import { subjectChanges } from '../../../lib/progress';
import EmptyState from '../../../components/ui/EmptyState';
import InfoButton from '../../../components/ui/InfoButton';
import SubjectMeters from '../../../components/charts/SubjectMeters';

/** The Subjects tab: one meter per subject, strongest first, with the change since last term. */
const ChildSubjects = () => {
  const { child, subjects, marks } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Subjects`);

  return (
    <section className="el-panel" aria-labelledby="subjects-heading">
      <div className="el-panel__header">
        <div className="el-title-row">
          <h2 id="subjects-heading" className="el-panel__title">
            How {child.first_name} is doing
          </h2>
          <InfoButton label="What the levels mean" title="What the levels mean">
            <p>
              Each bar is the average mark in that subject, strongest first. The small line on every bar is the grade
              expectation (50%), and the arrow says how the subject changed since the term before.
            </p>
            <p>
              South African schools report Foundation Phase results on a 7-level scale (CAPS). Level 4 and above means your
              child has achieved what the grade expects.
            </p>
            <ul className="el-levels-legend">
              {[7, 6, 5, 4, 3, 2, 1].map((level) => (
                <li key={level}>
                  <span className={`el-level el-level--${level}`}>Level {level}</span> {CAPS_LEVELS[level]}
                </li>
              ))}
            </ul>
          </InfoButton>
        </div>
      </div>
      {subjects.length === 0 ? (
        <EmptyState compact icon={LuChartColumn} title="No marks yet">
          Marks appear here once {child.first_name}’s teacher records a test or task.
        </EmptyState>
      ) : (
        <div className="el-panel__body">
          <SubjectMeters subjects={subjects} changes={subjectChanges(marks)} label={`${child.first_name}’s average mark per subject`} />
        </div>
      )}
    </section>
  );
};

export default ChildSubjects;
