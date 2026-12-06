import { useMemo, useState } from 'react';
import { Button } from 'react-bootstrap';
import { Link, Outlet } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuCalendarCheck, LuCircleCheck, LuGraduationCap } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { formatDate, plural } from '../../../lib/format';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';
import StatCard from '../../../components/ui/StatCard';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import OutcomeBars from './OutcomeBars';
import { NEXT_GRADE, targetGrade } from './outcomes';

const BASE = '/school-admin/year-end';

/** After the year is closed: what happened, and where to go next. */
const YearClosed = ({ fromYear, toYear, rollover }) => {
  const s = rollover.summary;
  return (
    <>
      <PageHeader
        title="Year end"
        description={`${fromYear} was closed on ${formatDate(rollover.completed_at)} by ${rollover.completed_by_first_name ?? 'an admin'} ${rollover.completed_by_last_name ?? ''}.`}
      />
      <div className="el-stat-grid">
        <StatCard label="Promoted" value={s.promote} icon={LuCircleCheck} tone="success" />
        <StatCard label="Repeating" value={s.repeat} tone="warning" />
        <StatCard label="Finished Grade 3" value={s.graduate} icon={LuGraduationCap} />
        <StatCard label="Left" value={s.leave} tone="neutral" />
      </div>
      <section className="el-panel mb-4" aria-labelledby="ye-outcomes">
        <div className="el-panel__header">
          <div>
            <h2 id="ye-outcomes" className="el-panel__title">
              How {fromYear} ended
            </h2>
            <p className="el-panel__subtitle">What happened to each learner when the year closed.</p>
          </div>
        </div>
        <div className="el-panel__body">
          <OutcomeBars size="lg" label={`Year-end outcomes for ${fromYear}`} rows={[{ id: 'school', counts: s }]} />
        </div>
      </section>
      <section className="el-panel">
        <EmptyState
          icon={LuCalendarCheck}
          title={`${toYear} is under way`}
          action={
            <Button as={Link} to="/school-admin/classes">
              Go to {toYear} classes
            </Button>
          }
        >
          {s.unplaced > 0
            ? `${plural(s.unplaced, 'learner')} still need a ${toYear} class — find them under Learners, “Not in a class”.`
            : `Every learner who stayed is in a ${toYear} class. Their ${fromYear} marks are kept, read-only.`}
        </EmptyState>
      </section>
    </>
  );
};

/**
 * Closing a school year, in three steps with their own addresses: next year's classes,
 * a decision per learner (one class at a time), then review and close. The decisions
 * live here, so moving between steps keeps them; nothing is saved until the year closes.
 */
const YearEndLayout = () => {
  useDocumentTitle('Year end');
  const { data, loading, error, reload } = useApi('/api/school-admin/year-end');
  const [decisions, setDecisions] = useState({}); // learner_id → { outcome, class_id }
  const [syncedData, setSyncedData] = useState(null);
  const [copyTeachers, setCopyTeachers] = useState(true);
  const mutate = useMutation();

  // Start from the suggested outcome for each class whenever fresh data arrives, keeping
  // choices already made (copying next year's classes reloads the data mid-way).
  if (data && data !== syncedData) {
    setSyncedData(data);
    setDecisions((current) =>
      Object.fromEntries(
        data.classes.flatMap((klass) =>
          klass.learners.map((l) => {
            const kept = current[l.learner_id];
            const fallback = { outcome: klass.suggestion.outcome, class_id: klass.suggestion.class_id ?? '' };
            if (!kept) return [l.learner_id, fallback];
            // A kept choice without a class can now pick up a newly created one.
            if (!kept.class_id && kept.outcome === klass.suggestion.outcome) return [l.learner_id, fallback];
            return [l.learner_id, kept];
          })
        )
      )
    );
  }

  const nextClasses = useMemo(() => data?.nextClasses ?? [], [data]);

  // Places taken in each of next year's classes by these decisions.
  const adding = useMemo(() => {
    const counts = {};
    for (const d of Object.values(decisions)) if (d.class_id) counts[d.class_id] = (counts[d.class_id] ?? 0) + 1;
    return counts;
  }, [decisions]);

  if (loading && !data) return <FullPageLoader label="Loading year end…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuCalendarCheck} title="Couldn’t load year end" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { fromYear, toYear, rollover, classes } = data;
  if (rollover) return <YearClosed fromYear={fromYear} toYear={toYear} rollover={rollover} />;

  if (classes.length === 0) {
    return (
      <>
        <PageHeader title="Year end" />
        <section className="el-panel">
          <EmptyState
            icon={LuCalendarCheck}
            title={`No ${fromYear} classes to close`}
            action={
              <Button as={Link} to="/school-admin/classes">
                Go to classes
              </Button>
            }
          >
            Year end moves the learners in this year’s classes on to next year.
          </EmptyState>
        </section>
      </>
    );
  }

  const learnerCount = classes.reduce((n, c) => n + c.learners.length, 0);
  const set = (learnerId, changes) => setDecisions((current) => ({ ...current, [learnerId]: { ...current[learnerId], ...changes } }));
  const optionsFor = (grade, outcome) => nextClasses.filter((c) => c.grade_level === targetGrade(grade, outcome));

  // Choosing an outcome also picks a sensible class for it ("Grade 1A" → "Grade 2A").
  const chooseOutcome = (klass, learnerId, outcome) => {
    const options = optionsFor(klass.grade_level, outcome);
    const sameName = outcome === 'repeat' ? klass.class_name : klass.class_name.replace(klass.grade_level, NEXT_GRADE[klass.grade_level] ?? '');
    const pick = options.find((c) => c.class_name.toLowerCase() === sameName.toLowerCase()) ?? options[0];
    set(learnerId, { outcome, class_id: pick?.class_id ?? '' });
  };

  const applyToClass = (klass, outcome) => {
    const target = optionsFor(klass.grade_level, outcome)[0]?.class_id ?? '';
    setDecisions((current) => {
      const next = { ...current };
      for (const l of klass.learners) next[l.learner_id] = { outcome, class_id: target };
      return next;
    });
  };

  const totals = Object.values(decisions).reduce(
    (acc, d) => ({ ...acc, [d.outcome]: (acc[d.outcome] ?? 0) + 1 }),
    { promote: 0, repeat: 0, graduate: 0, leave: 0 }
  );
  const unplaced = Object.values(decisions).filter((d) => ['promote', 'repeat'].includes(d.outcome) && !d.class_id).length;
  const overfull = nextClasses.filter((c) => c.learner_count + (adding[c.class_id] ?? 0) > c.max_capacity);
  const neededGrades = [...new Set(classes.map((c) => NEXT_GRADE[c.grade_level]).filter(Boolean))];
  const missingGrades = neededGrades.filter((g) => !nextClasses.some((c) => c.grade_level === g));
  const toDiscuss = classes.reduce((n, c) => n + c.learners.filter((l) => l.needs_review).length, 0);

  const createClasses = async () => {
    const result = await mutate.run('post', '/api/school-admin/year-end/next-classes', { from_year: fromYear, copy_teachers: copyTeachers });
    if (result.ok) {
      toast.success(result.message);
      reload();
    } else toast.error(result.message);
  };

  const closeYear = async () => {
    const result = await mutate.run('post', '/api/school-admin/year-end/complete', {
      from_year: fromYear,
      decisions: Object.entries(decisions).map(([learnerId, d]) => ({
        learner_id: learnerId,
        outcome: d.outcome,
        class_id: ['promote', 'repeat'].includes(d.outcome) && d.class_id ? d.class_id : null,
      })),
    });
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result.ok ? result : { ok: false, message: result.response?.data?.problems?.join(' · ') ?? result.message };
  };

  return (
    <>
      <PageHeader
        title={`Close ${fromYear}`}
        description={`Decide what happens to each of your ${plural(learnerCount, 'learner')} and move them into ${toYear}. Nothing changes until you close the year in step 3.`}
      />
      <div className="el-stat-grid">
        <StatCard label="Learners" value={learnerCount} hint={`In ${plural(classes.length, 'class', 'classes')}`} tone="neutral" />
        <StatCard
          label={`${toYear} classes`}
          value={nextClasses.length}
          hint={missingGrades.length ? 'Some grades have none yet' : 'Every grade has one'}
          tone={missingGrades.length ? 'warning' : 'success'}
        />
        <StatCard label="To discuss" value={toDiscuss} hint="Averaging below 40%" tone={toDiscuss ? 'warning' : 'neutral'} />
        <StatCard
          label={`Without a ${toYear} class`}
          value={unplaced}
          hint={unplaced ? 'Choose a class for them' : 'Everyone staying is placed'}
          tone={unplaced ? 'warning' : 'success'}
        />
      </div>
      <PageTabs
        label="Year-end steps"
        tabs={[
          { to: BASE, label: `1. ${toYear} classes`, end: true },
          { to: `${BASE}/decisions`, label: '2. Decisions' },
          { to: `${BASE}/review`, label: '3. Review and close' },
        ]}
      />
      <Outlet
        context={{
          fromYear,
          toYear,
          classes,
          nextClasses,
          decisions,
          adding,
          set,
          optionsFor,
          chooseOutcome,
          applyToClass,
          totals,
          unplaced,
          overfull,
          missingGrades,
          copyTeachers,
          setCopyTeachers,
          createClasses,
          pending: mutate.pending,
          closeYear,
        }}
      />
    </>
  );
};

export default YearEndLayout;
