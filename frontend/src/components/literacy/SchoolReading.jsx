import { useState } from 'react';
import { Button, Form, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuChartColumn, LuDownload, LuInfo } from 'react-icons/lu';
import { useApi } from '../../hooks/useApi';
import { CLASS_GRADES, gradeLabel, TERMS } from '../../lib/format';
import { downloadFile } from '../../lib/download';
import { SUBTASKS } from '../../lib/literacy';
import '../../styles/literacy.css';
import EmptyState from '../ui/EmptyState';
import BandBars from '../charts/BandBars';

/** School-wide reading progress, with a CSV of every score. */
const SchoolReading = () => {
  const [filters, setFilters] = useState({ year: '', grade: '', term: '' });
  const { data, error, loading, reload } = useApi('/api/school-admin/literacy/analytics', {
    year: filters.year || undefined,
    grade: filters.grade || undefined,
    term: filters.term || undefined,
  });
  const set = (name) => (event) => setFilters((current) => ({ ...current, [name]: event.target.value }));
  const analytics = data?.analytics;

  const download = async () => {
    const result = await downloadFile('/api/school-admin/literacy/export', {
      year: analytics?.year,
      term: filters.term || analytics?.term,
    });
    if (!result.ok) toast.error(result.message);
  };

  return (
    <section className="el-panel mt-4" aria-labelledby="reading-reports-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="reading-reports-heading" className="el-panel__title">
            Reading
          </h2>
          <p className="el-panel__subtitle">How reading is going this term, from the assessments teachers record.</p>
        </div>
        {analytics && (
          <Button variant="light" size="sm" onClick={download} className="d-inline-flex align-items-center gap-2">
            <LuDownload aria-hidden="true" /> Download CSV
          </Button>
        )}
      </div>
      {error && !data ? (
        <EmptyState compact icon={LuChartColumn} title="Couldn’t load reading reports" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      ) : (
        <>
          <div className="el-toolbar">
            <Form.Select aria-label="Year" value={filters.year || analytics?.year || ''} onChange={set('year')} disabled={!data}>
              {(data?.years ?? []).map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Form.Select>
            <Form.Select aria-label="Grade" value={filters.grade} onChange={set('grade')}>
              <option value="">All grades</option>
              {CLASS_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {gradeLabel(grade)}
                </option>
              ))}
            </Form.Select>
            <Form.Select aria-label="Term" value={filters.term || (analytics ? String(analytics.term) : '')} onChange={set('term')}>
              {TERMS.map((item) => (
                <option key={item} value={item}>
                  Term {item}
                </option>
              ))}
            </Form.Select>
          </div>
          {loading && !analytics ? (
            <div className="el-panel__body text-body-secondary">Loading reading reports…</div>
          ) : analytics.learners === 0 ? (
            <EmptyState compact icon={LuChartColumn} title="No classes for this selection">
              Reading reports fill in once the school has classes for the year.
            </EmptyState>
          ) : (
            <>
              {analytics.provisional && (
                <p className="el-reading-note">
                  <LuInfo aria-hidden="true" /> These benchmarks are provisional until they are confirmed, so treat the levels as a guide.
                </p>
              )}
              <p className="el-panel__body mb-0">
                <strong className="tabular-nums">
                  {analytics.assessed} of {analytics.learners}
                </strong>{' '}
                learners assessed in term {analytics.term}.
              </p>
              <div className="el-table-wrap">
                <Table className="el-table">
                  <thead>
                    <tr>
                      <th scope="col">Class</th>
                      <th scope="col" className="text-end d-none d-sm-table-cell">Assessed</th>
                      <th scope="col" className="text-end">Moved up</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.classes.map((row) => (
                      <tr key={row.class_id}>
                        <td>
                          <Link to={`/school-admin/classes/${row.class_id}`} className="el-cell-primary">
                            {row.class_name}
                          </Link>
                          <div className="el-cell-secondary">
                            {gradeLabel(row.grade_level)}
                            <span className="d-sm-none"> · {row.assessed} of {row.learners} assessed</span>
                          </div>
                        </td>
                        <td className="text-end tabular-nums d-none d-sm-table-cell">
                          {row.assessed} of {row.learners}
                        </td>
                        <td className="text-end tabular-nums">{row.moved_up}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <div className="el-panel__body d-grid gap-4">
                <div>
                  <h3 className="el-chart-heading">
                    Levels per grade <span>· each learner’s weakest skill in term {analytics.term}</span>
                  </h3>
                  <BandBars
                    label={`Reading levels per grade in term ${analytics.term}`}
                    rows={analytics.grades.map((grade) => ({
                      id: grade.grade,
                      name: gradeLabel(grade.grade),
                      meta: `${grade.learners} learner${grade.learners === 1 ? '' : 's'}`,
                      counts: grade,
                    }))}
                  />
                </div>
                <div>
                  <h3 className="el-chart-heading">
                    Levels per skill <span>· the whole school</span>
                  </h3>
                  <BandBars
                    label={`Reading levels per skill in term ${analytics.term}`}
                    rows={analytics.skills.map((skill) => ({
                      id: skill.subtask,
                      name: SUBTASKS[skill.subtask].label,
                      counts: skill.this_term,
                    }))}
                  />
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
};

export default SchoolReading;
