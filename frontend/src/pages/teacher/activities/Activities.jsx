import { Button } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { LuClock, LuRoute, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { gradeLabel } from '../../../lib/format';
import { GROUPINGS, STAGES, SUBTASK_KEYS, SUBTASKS } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import FilterTabs from '../../../components/ui/FilterTabs';
import '../../../styles/literacy.css';

const GRADES = ['R', '1', '2', '3'];

/** One activity as a card: stage chip, title, what learners do, and how long / who with. */
const ActivityCard = ({ activity: a }) => (
  <li className="el-activity-card">
    <span className={`el-stage el-stage--${a.stage}`}>{STAGES[a.stage]}</span>
    <Link to={`/teacher/activities/${a.activity_id}`} className="el-activity-card__title stretched-link">
      {a.title}
    </Link>
    <p className="el-activity-card__summary">{a.summary}</p>
    <p className="el-activity-card__meta">
      <span>
        <LuClock aria-hidden="true" /> {a.minutes} min
      </span>
      <span>
        <LuUsers aria-hidden="true" /> {GROUPINGS[a.grouping]}
      </span>
      <span>{a.grades.map(gradeLabel).join(', ')}</span>
    </p>
  </li>
);

/**
 * The reading activity library: what learning pathways are made of, for any lesson too.
 * One tab per reading skill (?skill=, so a skill can be linked), activities as cards
 * from first steps (Build) to Practise and Stretch.
 */
const Activities = () => {
  useDocumentTitle('Reading activities');
  const [params, setParams] = useSearchParams();
  const skill = SUBTASK_KEYS.includes(params.get('skill')) ? params.get('skill') : '';
  const grade = GRADES.includes(params.get('grade')) ? params.get('grade') : '';
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const { data, error, reload } = useApi('/api/teacher/activities', { skill: skill || undefined, grade: grade || undefined });
  const activities = [...(data?.activities ?? [])].sort((a, b) => a.stage - b.stage);
  // With every skill shown, group the cards under the skill's name.
  const groups = skill
    ? [{ key: skill, items: activities }]
    : SUBTASK_KEYS.map((key) => ({ key, items: activities.filter((a) => a.skill === key) })).filter((g) => g.items.length);

  return (
    <>
      <PageHeader
        title="Reading activities"
        description="Short, teacher-led activities for each reading skill, from first steps (build) to practice and stretch. Learning pathways are made of these."
      />

      <div className="el-activity-tabs">
        <FilterTabs
          variant="underline"
          label="Reading skill"
          value={skill}
          onChange={(value) => setFilter('skill', value)}
          options={[{ value: '', label: 'All skills' }, ...SUBTASK_KEYS.map((key) => ({ value: key, label: SUBTASKS[key].label }))]}
        />
      </div>
      <div className="el-toolbar el-toolbar--bare">
        <FilterTabs
          label="Grade"
          value={grade}
          onChange={(value) => setFilter('grade', value)}
          options={[{ value: '', label: 'All grades' }, ...GRADES.map((g) => ({ value: g, label: gradeLabel(g) }))]}
        />
      </div>

      {error && !data ? (
        <section className="el-panel">
          <EmptyState compact icon={LuRoute} title="Couldn’t load the activities" action={<Button onClick={reload}>Try again</Button>}>
            {error}
          </EmptyState>
        </section>
      ) : !data ? (
        <div className="el-chart-placeholder" />
      ) : activities.length === 0 ? (
        <section className="el-panel">
          <EmptyState compact icon={LuRoute} title="No activities match">
            Try another skill or grade.
          </EmptyState>
        </section>
      ) : (
        <div className="el-stack">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`skill-${g.key}`}>
              <h2 id={`skill-${g.key}`} className="el-section-head__title mb-3">
                {SUBTASKS[g.key].label}
              </h2>
              <ul className="el-activity-grid">
                {g.items.map((a) => (
                  <ActivityCard key={a.activity_id} activity={a} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
};

export default Activities;
