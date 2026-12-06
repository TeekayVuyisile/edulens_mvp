import { Button, Form, Table } from 'react-bootstrap';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { gradeLabel, plural } from '../../../lib/format';
import { OUTCOME_LABELS, outcomesFor, targetGrade, totalsText } from './outcomes';

/** Year end › step 2: an outcome and next year's class for every learner, one class at a time (?class=). */
const YearEndDecisions = () => {
  const { toYear, fromYear, classes, decisions, set, optionsFor, chooseOutcome, applyToClass, totals, unplaced, overfull } = useOutletContext();
  const [params] = useSearchParams();
  const index = Math.max(0, classes.findIndex((c) => c.class_id === params.get('class')));
  const klass = classes[index];
  const previous = classes[index - 1];
  const next = classes[index + 1];
  const outcomes = outcomesFor(klass.grade_level);
  const unplacedIn = (c) =>
    c.learners.filter((l) => {
      const d = decisions[l.learner_id];
      return d && ['promote', 'repeat'].includes(d.outcome) && !d.class_id;
    }).length;

  return (
    <>
      <p className="text-body-secondary">Learners averaging below 40% are flagged to discuss with their teacher; the decision is yours.</p>
      <div className="el-ye">
        <nav className="el-ye__classes" aria-label={`${fromYear} classes`}>
          <ul>
            {classes.map((c) => {
              const flagged = c.learners.filter((l) => l.needs_review).length;
              const open = unplacedIn(c);
              return (
                <li key={c.class_id}>
                  <Link
                    to={`?class=${c.class_id}`}
                    replace
                    className={`el-ye__class${c === klass ? ' is-active' : ''}`}
                    aria-current={c === klass ? 'true' : undefined}
                  >
                    <span className="el-cell-primary">{c.class_name}</span>
                    <span className="el-cell-secondary">
                      {plural(c.learners.length, 'learner')}
                      {flagged > 0 && ` · ${flagged} to discuss`}
                      {open > 0 && ` · ${open} without a class`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="el-panel min-w-0" aria-labelledby={`ye-${klass.class_id}`}>
          <div className="el-panel__header">
            <div>
              <h2 id={`ye-${klass.class_id}`} className="el-panel__title">
                {klass.class_name}
              </h2>
              <p className="el-panel__subtitle">
                {gradeLabel(klass.grade_level)} · {plural(klass.learners.length, 'learner')}
              </p>
            </div>
            {klass.learners.length > 0 && (
              <Form.Select
                size="sm"
                aria-label={`Outcome for everyone in ${klass.class_name}`}
                value=""
                onChange={(e) => applyToClass(klass, e.target.value)}
                className="w-auto"
              >
                <option value="" disabled>
                  Set everyone to…
                </option>
                {outcomes.map((o) => (
                  <option key={o} value={o}>
                    {OUTCOME_LABELS[o]}
                  </option>
                ))}
              </Form.Select>
            )}
          </div>
          {klass.learners.length === 0 ? (
            <p className="el-panel__body text-body-secondary mb-0">No learners in this class.</p>
          ) : (
            <div className="el-table-wrap">
              <Table className="el-table el-year-end-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Learner</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">{toYear} class</th>
                  </tr>
                </thead>
                <tbody>
                  {klass.learners.map((l) => {
                    const d = decisions[l.learner_id] ?? { outcome: klass.suggestion.outcome, class_id: '' };
                    const options = optionsFor(klass.grade_level, d.outcome);
                    const target = targetGrade(klass.grade_level, d.outcome);
                    const name = `${l.first_name} ${l.last_name}`;
                    return (
                      <tr key={l.learner_id}>
                        <td>
                          <div className="el-cell-primary">
                            {l.last_name}, {l.first_name}
                          </div>
                          <div className="el-cell-secondary">
                            {l.average === null ? 'No marks' : `Average ${l.average}%`}
                            {l.needs_review && <span className="el-level el-level--2 ms-2">Discuss repeating</span>}
                          </div>
                        </td>
                        <td>
                          <Form.Select
                            size="sm"
                            aria-label={`Outcome for ${name}`}
                            value={d.outcome}
                            onChange={(e) => chooseOutcome(klass, l.learner_id, e.target.value)}
                          >
                            {outcomes.map((o) => (
                              <option key={o} value={o}>
                                {OUTCOME_LABELS[o]}
                              </option>
                            ))}
                          </Form.Select>
                        </td>
                        <td>
                          {target && options.length === 0 ? (
                            <span className="el-cell-secondary">No {gradeLabel(target)} class yet</span>
                          ) : target ? (
                            <Form.Select
                              size="sm"
                              aria-label={`${toYear} class for ${name}`}
                              value={d.class_id}
                              onChange={(e) => set(l.learner_id, { class_id: e.target.value })}
                              isInvalid={!d.class_id}
                            >
                              <option value="">No class yet</option>
                              {options.map((c) => (
                                <option key={c.class_id} value={c.class_id}>
                                  {c.class_name}
                                </option>
                              ))}
                            </Form.Select>
                          ) : (
                            <span className="el-cell-secondary">Leaves the register</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          )}
          <div className="el-panel__footer d-flex flex-wrap justify-content-between gap-2">
            {previous ? (
              <Button as={Link} to={`?class=${previous.class_id}`} replace variant="light" className="d-inline-flex align-items-center gap-2">
                <LuArrowLeft aria-hidden="true" /> {previous.class_name}
              </Button>
            ) : (
              <span />
            )}
            {next ? (
              <Button as={Link} to={`?class=${next.class_id}`} replace variant="light" className="d-inline-flex align-items-center gap-2">
                Next class: {next.class_name} <LuArrowRight aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </section>
      </div>

      <div className="el-save-bar" role="region" aria-label="Year-end summary">
        <span className="el-save-bar__text">
          {totalsText(totals)}
          {unplaced > 0 && <span className="text-warning-emphasis"> · {unplaced} without a {toYear} class</span>}
          {overfull.length > 0 && <span className="text-danger"> · {overfull.map((c) => c.class_name).join(', ')} over capacity</span>}
        </span>
        <Button as={Link} to="/school-admin/year-end/review" className="d-inline-flex align-items-center gap-2">
          Review and close <LuArrowRight aria-hidden="true" />
        </Button>
      </div>
    </>
  );
};

export default YearEndDecisions;
