import { Button, Form } from 'react-bootstrap';
import { Outlet, useSearchParams } from 'react-router-dom';
import { LuChartColumn, LuCircleCheck, LuClipboardList, LuLifeBuoy, LuTrendingUp, LuUsers } from 'react-icons/lu';
import { useApi } from '../../../hooks/useApi';
import { CLASS_GRADES, capsLevel, gradeLabel } from '../../../lib/format';
import StatCard from '../../../components/ui/StatCard';
import EmptyState from '../../../components/ui/EmptyState';

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`);

const FILTERS = ['year', 'grade', 'term'];

/**
 * The marks tabs of Reports: one filter bar and summary strip, the tab's panels below.
 * Filters live in the address, so a filtered report can be shared and survives a tab change.
 */
const MarksReport = () => {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTERS.map((key) => [key, params.get(key) ?? '']));
  const { data, error, reload } = useApi('/api/school-admin/reports/performance', {
    year: filters.year || undefined,
    grade: filters.grade || undefined,
    term: filters.term || undefined,
  });
  const set = (name) => (e) => {
    const next = new URLSearchParams(params);
    if (e.target.value) next.set(name, e.target.value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  if (error && !data) {
    return (
      <section className="el-panel">
        <EmptyState icon={LuChartColumn} title="Couldn’t load reports" action={<Button onClick={reload}>Try again</Button>}>
          {error}
        </EmptyState>
      </section>
    );
  }

  const summary = data?.summary;
  const hasMarks = summary?.marks > 0;
  const atLeastAdequate = (data?.levels ?? []).filter((l) => l.level >= 4).reduce((n, l) => n + l.marks, 0);
  const scope = filters.grade ? gradeLabel(filters.grade) : 'the school';

  return (
    <>
      <div className="el-toolbar el-toolbar--bare" role="group" aria-label="Report filters">
        <Form.Select aria-label="Year" value={filters.year || data?.year || ''} onChange={set('year')} disabled={!data}>
          {(data?.years ?? []).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Form.Select>
        <Form.Select aria-label="Grade" value={filters.grade} onChange={set('grade')}>
          <option value="">All grades</option>
          {CLASS_GRADES.map((g) => (
            <option key={g} value={g}>
              {gradeLabel(g)}
            </option>
          ))}
        </Form.Select>
        <Form.Select aria-label="Term" value={filters.term} onChange={set('term')}>
          <option value="">Whole year</option>
          {['1', '2', '3', '4'].map((t) => (
            <option key={t} value={t}>
              Term {t}
            </option>
          ))}
        </Form.Select>
      </div>

      <div className="el-stat-grid">
        <StatCard
          label="Average mark"
          value={summary && percent(summary.average)}
          hint={hasMarks && `CAPS level ${capsLevel(summary.average)}`}
          icon={LuTrendingUp}
          loading={!data}
        />
        <StatCard
          label="At level 4 or above"
          value={summary && (hasMarks ? `${Math.round((atLeastAdequate / summary.marks) * 100)}%` : '—')}
          hint="Of all marks (50% and up)"
          icon={LuCircleCheck}
          tone="success"
          loading={!data}
        />
        <StatCard label="Learners assessed" value={summary?.learners_assessed} icon={LuUsers} tone="neutral" loading={!data} />
        <StatCard label="Need support" value={data?.needsSupport.length} hint="Average below 50%" icon={LuLifeBuoy} tone="warning" loading={!data} />
      </div>

      {!data ? (
        <div className="el-chart-placeholder" />
      ) : !hasMarks ? (
        <section className="el-panel">
          <EmptyState icon={LuClipboardList} title="No marks for this selection yet">
            Reports fill in as teachers record assessments. Try another year, grade or term.
          </EmptyState>
        </section>
      ) : (
        <Outlet context={{ data, scope }} />
      )}
    </>
  );
};

export default MarksReport;
