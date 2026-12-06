import { useState } from 'react';
import { Alert, Button } from 'react-bootstrap';
import { Link, useOutletContext } from 'react-router-dom';
import { LuCalendarCheck, LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { gradeLabel, plural } from '../../../lib/format';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import OutcomeBars from './OutcomeBars';
import { totalsText } from './outcomes';

/** Year end › step 3: the outcomes per grade, anything still open, and closing the year. */
const YearEndReview = () => {
  const { fromYear, toYear, classes, decisions, totals, unplaced, overfull, missingGrades, closeYear } = useOutletContext();
  const [confirming, setConfirming] = useState(false);
  const grades = [...new Set(classes.map((c) => c.grade_level))];
  const problems = [
    ...overfull.map((c) => ({ key: `full-${c.class_id}`, danger: true, text: `${c.class_name} would be over capacity. Move some learners to another class.` })),
    ...(missingGrades.length
      ? [{ key: 'missing', text: `There’s no ${missingGrades.map(gradeLabel).join(' or ')} class for ${toYear} yet.`, to: '/school-admin/year-end' }]
      : []),
    ...(unplaced > 0 ? [{ key: 'unplaced', text: `${plural(unplaced, 'learner')} staying on will start ${toYear} without a class.`, to: '/school-admin/year-end/decisions' }] : []),
  ];

  return (
    <div className="el-stack">
      <section className="el-panel" aria-labelledby="ye-preview">
        <div className="el-panel__header">
          <div>
            <h2 id="ye-preview" className="el-panel__title">
              Outcomes per grade
            </h2>
            <p className="el-panel__subtitle">From your choices in step 2. Nothing is saved until you close the year.</p>
          </div>
        </div>
        <div className="el-panel__body">
          <OutcomeBars
            label={`Planned outcomes per grade for ${fromYear}`}
            rows={grades.map((grade) => ({
              id: grade,
              name: gradeLabel(grade),
              counts: classes
                .filter((c) => c.grade_level === grade)
                .flatMap((c) => c.learners)
                .reduce((acc, l) => {
                  const o = decisions[l.learner_id]?.outcome;
                  return o ? { ...acc, [o]: (acc[o] ?? 0) + 1 } : acc;
                }, {}),
            }))}
          />
        </div>
      </section>

      <section className="el-panel" aria-labelledby="ye-close">
        <div className="el-panel__header">
          <div>
            <h2 id="ye-close" className="el-panel__title">
              Close {fromYear}
            </h2>
            <p className="el-panel__subtitle">{totalsText(totals, ', ', (n) => plural(n, 'learner'))}.</p>
          </div>
        </div>
        <div className="el-panel__body d-grid gap-3">
          {problems.length === 0 ? (
            <p className="mb-0 d-flex align-items-center gap-2">
              <LuCircleCheck aria-hidden="true" className="text-success" /> Every learner has an outcome, and everyone staying on has a {toYear} class.
            </p>
          ) : (
            problems.map((p) => (
              <Alert key={p.key} variant={p.danger ? 'danger' : 'warning'} className="mb-0 d-flex gap-2">
                <LuTriangleAlert aria-hidden="true" className="flex-shrink-0 mt-1" />
                <span>
                  {p.text} {p.to && <Link to={p.to} className="alert-link text-decoration-underline">Fix it</Link>}
                </span>
              </Alert>
            ))
          )}
          <p className="el-cell-secondary mb-0">
            All {fromYear} classes close and become read-only for teachers. Marks and class history are kept.
          </p>
          <div>
            <Button onClick={() => setConfirming(true)} disabled={overfull.length > 0} className="d-inline-flex align-items-center gap-2">
              <LuCalendarCheck aria-hidden="true" /> Close {fromYear}
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        show={confirming}
        title={`Close ${fromYear} and start ${toYear}?`}
        confirmLabel={`Close ${fromYear}`}
        variant="primary"
        onConfirm={closeYear}
        onClose={() => setConfirming(false)}
      >
        <p>{totalsText(totals, ', ', (n) => plural(n, 'learner'))}.</p>
        <p className="mb-0">
          All {fromYear} classes close and become read-only for teachers. Marks and class history are kept. This can’t be undone
          from the app.
          {unplaced > 0 && ` ${plural(unplaced, 'learner')} will start ${toYear} without a class.`}
        </p>
      </ConfirmDialog>
    </div>
  );
};

export default YearEndReview;
