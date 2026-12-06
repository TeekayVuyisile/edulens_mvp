import { LuCake, LuChartColumn, LuHeartHandshake, LuSchool } from 'react-icons/lu';
import { ageFrom, capsLevel, formatDate, gradeLabel } from '../../lib/format';
import PageTabs from '../ui/PageTabs';
import StatCard from '../ui/StatCard';

// The learner record (teachers and school admins): one layout per role (header, actions,
// dialogs) around the same strip, tabs and tab pages (pages/learner/).

const TABS = [
  { path: '', label: 'Overview' },
  { path: 'marks', label: 'Marks' },
  { path: 'reading', label: 'Reading' },
  { path: 'pathway', label: 'Pathway' },
  { path: 'report', label: 'Term report' },
  { path: 'details', label: 'Details & family' },
];

/** The record's tabs; `base` is the learner's address. */
export const LearnerTabs = ({ base, learner, marks }) => (
  <PageTabs
    label={`${learner.first_name}’s record`}
    tabs={TABS.map((tab) => ({
      to: tab.path ? `${base}/${tab.path}` : base,
      label: tab.label,
      end: !tab.path,
      replace: true,
      count: tab.path === 'marks' && marks.length ? marks.length : undefined,
    }))}
  />
);

/** The headline facts: average and level, class, age, learning support. */
export const LearnerFacts = ({ learner, marks }) => {
  const average = marks.length ? Math.round((marks.reduce((n, m) => n + Number(m.percentage), 0) / marks.length) * 10) / 10 : null;
  const age = ageFrom(learner.date_of_birth);
  return (
    <div className="el-stat-grid" role="group" aria-label={`${learner.first_name} at a glance`}>
      <StatCard
        label="Average mark"
        value={average === null ? '—' : `${average}%`}
        hint={average === null ? 'No marks yet' : `CAPS level ${capsLevel(average)} · ${marks.length} marked`}
        icon={LuChartColumn}
      />
      <StatCard
        label="Class"
        value={learner.class_name ?? '—'}
        hint={learner.class_name ? `${gradeLabel(learner.grade_level)} · ${learner.academic_year}` : 'Not in a class'}
        icon={LuSchool}
        tone="neutral"
      />
      <StatCard
        label="Age"
        value={age ?? '—'}
        hint={learner.date_of_birth ? `Born ${formatDate(learner.date_of_birth)}` : null}
        icon={LuCake}
        tone="warning"
      />
      <StatCard
        label="Learning support"
        value={learner.has_special_needs ? 'Yes' : 'No'}
        hint={learner.has_special_needs ? 'See Details & family' : 'None recorded'}
        icon={LuHeartHandshake}
        tone="success"
      />
    </div>
  );
};
