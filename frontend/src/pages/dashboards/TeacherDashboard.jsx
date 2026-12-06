import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  LuActivity,
  LuCalendarDays,
  LuChartColumn,
  LuChevronRight,
  LuCircle,
  LuCircleCheck,
  LuClipboardCheck,
  LuSchool,
  LuSparkles,
  LuTrendingDown,
  LuUsers,
} from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { capsLevel, currentTerm, formatDate, gradeLabel, greeting, plural, toDate } from '../../lib/format';
import { EXPECTATION } from '../../lib/progress';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import EmptyState from '../../components/ui/EmptyState';
import ProgressMeter from '../../components/ui/ProgressMeter';
import { LevelPill } from '../../components/learners/LearnerPanels';

/** Marks entered against marks expected this year, as one bar with the numbers in words. */
const MarkingProgress = ({ marking }) => {
  const share = Math.round((marking.marked / marking.expected) * 100);
  const left = marking.expected - marking.marked;
  return (
    <div className="el-panel__body el-marking">
      <div className="d-flex justify-content-between align-items-baseline gap-3 flex-wrap">
        <span>
          <strong className="tabular-nums">{marking.marked}</strong>
          <span className="el-cell-secondary"> of {marking.expected} marks entered this year</span>
        </span>
        <span className="el-cell-secondary tabular-nums">{left === 0 ? 'All done' : `${left} to go`}</span>
      </div>
      <div
        className="el-marking__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={marking.expected}
        aria-valuenow={marking.marked}
        aria-label={`${marking.marked} of ${marking.expected} marks entered (${share}%)`}
      >
        <span className="el-marking__fill" style={{ width: `${share}%` }} />
      </div>
    </div>
  );
};

/** Days from today to a 'YYYY-MM-DD' date (0 = today). */
const daysUntil = (value) => {
  const day = toDate(value);
  if (!day) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((day - today) / 86_400_000);
};

const whenLabel = (days, date) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : formatDate(date));

/** Today: the marking still open, then anything scheduled for today or tomorrow. */
const Today = ({ data, loading }) => {
  const soon = (data?.upcoming ?? []).filter((a) => {
    const days = daysUntil(a.scheduled_date);
    return days !== null && days <= 1;
  });
  const toMark = data?.toMark ?? [];
  const nothing = !loading && toMark.length === 0 && soon.length === 0;

  return (
    <section className="el-panel" aria-labelledby="today-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="today-heading" className="el-panel__title">
            Today
          </h2>
          <p className="el-panel__subtitle">Marking to finish and what’s on.</p>
        </div>
        <Button as={Link} to="/teacher/assessments?status=to_mark" size="sm" variant="light">
          All to mark
        </Button>
      </div>
      {data?.marking?.expected > 0 && <MarkingProgress marking={data.marking} />}
      {nothing ? (
        <EmptyState compact icon={LuCircleCheck} title="All marked">
          Every learner has a mark for every assessment, and nothing is scheduled for today. Nice work.
        </EmptyState>
      ) : (
        <ul className="el-list el-todo">
          {soon.map((a) => (
            <li key={`soon-${a.assessment_id}`}>
              <Link to={`/teacher/assessments/${a.assessment_id}`} className="el-list-link">
                <span className="el-todo__icon el-todo__icon--event" aria-hidden="true">
                  <LuCalendarDays />
                </span>
                <span className="min-w-0 flex-grow-1">
                  <span className="el-cell-primary d-block">{a.assessment_name}</span>
                  <span className="el-cell-secondary">{[a.class_name, a.subject_name].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="el-chip el-chip--accent">{whenLabel(daysUntil(a.scheduled_date), a.scheduled_date)}</span>
              </Link>
            </li>
          ))}
          {toMark.map((a) => (
            <li key={a.assessment_id}>
              <Link to={`/teacher/assessments/${a.assessment_id}`} className="el-list-link">
                <span className="el-todo__icon" aria-hidden="true">
                  <LuCircle />
                </span>
                <span className="min-w-0 flex-grow-1">
                  <span className="el-cell-primary d-block">Mark {a.assessment_name}</span>
                  <span className="el-cell-secondary">
                    {[a.class_name, a.subject_name, `${a.marked_count} of ${a.learner_count} marked`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="d-flex align-items-center gap-3">
                  <span className="el-cell-progress d-none d-sm-block">
                    <ProgressMeter value={a.marked_count} max={a.learner_count} label="marked" compact />
                  </span>
                  <LuChevronRight aria-hidden="true" className="flex-shrink-0" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** One card per class: size, average against the expectation, and the two pages used most. */
const ClassCards = ({ classes }) => (
  <ul className="el-tclass-grid">
    {classes.map((c) => {
      const average = c.average;
      const level = average === null ? null : capsLevel(average);
      const below = average !== null && average < EXPECTATION;
      return (
        <li key={c.class_id} className="el-tclass">
          <div className="el-tclass__head">
            <Link to={`/teacher/classes/${c.class_id}`} className="el-tclass__name stretched-link">
              {c.class_name}
            </Link>
            {c.is_primary && <span className="el-chip">Class teacher</span>}
          </div>
          <p className="el-tclass__meta">
            {gradeLabel(c.grade_level)} · {plural(c.learner_count, 'learner')}
          </p>
          {average === null ? (
            <p className="el-tclass__empty">No marks yet</p>
          ) : (
            <div className="el-tclass__avg">
              <span className="el-tclass__value tabular-nums">{Math.round(average)}%</span>
              <LevelPill percentage={average} />
              <span
                className={`el-tclass__track${below ? ' is-below' : ''}`}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={average}
                aria-label={`${c.class_name}: ${Math.round(average)}%, level ${level}`}
              >
                <span className="el-tclass__fill" style={{ width: `${Math.min(100, average)}%` }} />
                <span className="el-tclass__mark" style={{ left: `${EXPECTATION}%` }} />
              </span>
            </div>
          )}
          <div className="el-tclass__links">
            <Link to={`/teacher/classes/${c.class_id}/marks`}>Marksheet</Link>
            <Link to={`/teacher/classes/${c.class_id}/reading`}>Reading</Link>
          </div>
        </li>
      );
    })}
  </ul>
);

/** Worth a look: learners whose average fell sharply since the term before. */
const WorthALook = ({ insights, loading }) => {
  const dropped = insights?.dropped ?? [];
  return (
    <section className="el-panel el-insight" aria-labelledby="insight-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="insight-heading" className="el-panel__title d-flex align-items-center gap-2">
            <LuSparkles aria-hidden="true" className="el-insight__spark" /> Worth a look
          </h2>
          <p className="el-panel__subtitle">
            Learners whose average fell by {insights?.drop_points ?? 15} points or more since the term before.
          </p>
        </div>
      </div>
      {!loading && dropped.length === 0 ? (
        <EmptyState compact icon={LuCircleCheck} title="Nothing stands out">
          No learner’s marks have dropped sharply since last term.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {dropped.map((l) => (
            <li key={l.learner_id}>
              <Link to={`/teacher/learners/${l.learner_id}`} className="el-list-link">
                <span className="el-todo__icon el-todo__icon--down" aria-hidden="true">
                  <LuTrendingDown />
                </span>
                <span className="min-w-0 flex-grow-1">
                  <span className="el-cell-primary d-block">
                    {l.first_name} {l.last_name}
                  </span>
                  <span className="el-cell-secondary">
                    {l.class_name} · Term {l.previous_term} {Math.round(l.previous_average)}% → Term {l.term} {Math.round(l.average)}%
                  </span>
                </span>
                <span className="el-chip el-chip--down tabular-nums">−{Math.round(l.drop)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const TeacherDashboard = () => {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const { data, error, reload } = useApi('/api/teacher/dashboard');
  const loading = !data;
  const summary = data?.summary;

  if (error && !data) {
    return (
      <EmptyState icon={LuActivity} title="Couldn’t load the dashboard" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={[`Term ${currentTerm()}`, user.school_name].filter(Boolean).join(' · ')}
        title={`${greeting()}, ${user.first_name}`}
        description="Here’s what needs you today."
        actions={
          <Button as={Link} to="/teacher/assessments?status=to_mark">
            Mark assessments
          </Button>
        }
      />

      <div className="el-stat-grid">
        <StatCard label="My classes" value={summary?.classes} icon={LuSchool} tone="neutral" loading={loading} />
        <StatCard label="Learners" value={summary?.learners} icon={LuUsers} tone="success" loading={loading} />
        <StatCard
          label="To mark"
          value={summary?.to_mark}
          hint="Assessments with learners still unmarked"
          icon={LuClipboardCheck}
          tone="warning"
          loading={loading}
        />
        <StatCard
          label="Average mark"
          value={summary && (summary.average === null ? '—' : `${summary.average}%`)}
          hint={summary?.average != null && `CAPS level ${capsLevel(summary.average)}`}
          icon={LuChartColumn}
          loading={loading}
        />
      </div>

      <div className="el-split">
        <div className="el-stack">
          <Today data={data} loading={loading} />

          <section aria-labelledby="classes-heading">
            <div className="el-section-head">
              <h2 id="classes-heading" className="el-section-head__title">
                My classes
              </h2>
              <Link to="/teacher/classes">All classes</Link>
            </div>
            {!loading && data.classes.length === 0 ? (
              <section className="el-panel">
                <EmptyState compact icon={LuUsers} title="No classes yet">
                  Your school admin assigns you to classes. They’ll appear here.
                </EmptyState>
              </section>
            ) : (
              <ClassCards classes={data?.classes ?? []} />
            )}
          </section>
        </div>

        <div className="el-stack">
          <WorthALook insights={data?.insights} loading={loading} />

          <section className="el-panel" aria-labelledby="upcoming-heading">
            <div className="el-panel__header">
              <div>
                <h2 id="upcoming-heading" className="el-panel__title">
                  Coming up
                </h2>
                <p className="el-panel__subtitle">Assessments scheduled from today.</p>
              </div>
            </div>
            {!loading && data.upcoming.length === 0 ? (
              <EmptyState compact icon={LuCalendarDays} title="Nothing scheduled">
                Give an assessment a date and it shows up here.
              </EmptyState>
            ) : (
              <ul className="el-list">
                {(data?.upcoming ?? []).map((a) => (
                  <li key={a.assessment_id}>
                    <Link to={`/teacher/assessments/${a.assessment_id}`} className="el-list-link">
                      <span className="min-w-0">
                        <span className="el-cell-primary d-block">{a.assessment_name}</span>
                        <span className="el-cell-secondary">{[a.class_name, a.subject_name].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="el-chip">{whenLabel(daysUntil(a.scheduled_date), a.scheduled_date)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
};

export default TeacherDashboard;
