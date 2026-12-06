import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuArrowRight, LuPlus, LuTriangleAlert } from 'react-icons/lu';
import { gradeLabel, plural } from '../../../lib/format';
import CapacityMeter from '../../../components/ui/CapacityMeter';

/** Year end › step 1: make sure next year has classes for learners to move into. */
const YearEndClasses = () => {
  const { fromYear, toYear, nextClasses, adding, missingGrades, copyTeachers, setCopyTeachers, createClasses, pending } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="step-1">
      <div className="el-panel__header">
        <div>
          <h2 id="step-1" className="el-panel__title">
            Classes for {toYear}
          </h2>
          <p className="el-panel__subtitle">
            {nextClasses.length
              ? `${plural(nextClasses.length, 'class', 'classes')} ready for ${toYear}. Places fill in as you decide in step 2.`
              : `Learners moving up need ${toYear} classes to go into.`}
          </p>
        </div>
      </div>
      <div className="el-panel__body d-grid gap-3">
        {missingGrades.length > 0 && (
          <Alert variant="warning" className="mb-0 d-flex gap-2">
            <LuTriangleAlert aria-hidden="true" className="flex-shrink-0 mt-1" />
            <span>
              There’s no {missingGrades.map(gradeLabel).join(' or ')} class for {toYear} yet, so learners moving up can’t be placed.
              Create the classes below, or learners will start {toYear} without a class.
            </span>
          </Alert>
        )}
        {nextClasses.length > 0 && (
          <ul className="el-ye-next">
            {nextClasses.map((c) => (
              <li key={c.class_id}>
                <span className="el-cell-primary">{c.class_name}</span>
                <CapacityMeter count={c.learner_count + (adding[c.class_id] ?? 0)} capacity={c.max_capacity} compact />
              </li>
            ))}
          </ul>
        )}
        <div className="d-flex flex-wrap align-items-center gap-3">
          <Button onClick={createClasses} disabled={pending} variant={nextClasses.length ? 'light' : 'primary'} className="d-inline-flex align-items-center gap-2">
            {pending ? <Spinner size="sm" aria-hidden="true" /> : <LuPlus aria-hidden="true" />}
            Copy {fromYear}’s classes into {toYear}
          </Button>
          <Form.Check
            type="checkbox"
            id="copy-teachers"
            label="Keep the same teachers"
            checked={copyTeachers}
            onChange={(e) => setCopyTeachers(e.target.checked)}
            className="mb-0"
          />
        </div>
        <p className="el-cell-secondary mb-0">
          Same names, grades and sizes. Classes that already exist are skipped; you can rename or add classes on the{' '}
          <Link to="/school-admin/classes">Classes</Link> page.
        </p>
      </div>
      <div className="el-panel__footer">
        <Button as={Link} to="/school-admin/year-end/decisions" className="d-inline-flex align-items-center gap-2">
          Next: decide for each learner <LuArrowRight aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
};

export default YearEndClasses;
