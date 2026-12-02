import { Button } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import { LuHouse, LuPrinter, LuRoute } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { gradeLabel } from '../../../lib/format';
import { GROUPINGS, STAGES, SUBTASKS } from '../../../lib/literacy';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import '../../../styles/literacy.css';

/** One activity, ready to teach from or print. */
const ActivityDetail = () => {
  const { activityId } = useParams();
  const { data, loading, error, reload } = useApi(`/api/teacher/activities/${activityId}`);
  const activity = data?.activity;
  useDocumentTitle(activity?.title ?? 'Activity');

  if (loading && !data) return <FullPageLoader label="Loading the activity…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuRoute} title="Couldn’t load this activity" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const facts = [
    ['Skill', SUBTASKS[activity.skill].label],
    ['Stage', STAGES[activity.stage]],
    ['Time', `${activity.minutes} minutes`],
    ['Learners', GROUPINGS[activity.grouping]],
    ['Grades', activity.grades.map(gradeLabel).join(', ')],
  ];

  return (
    <>
      <PageHeader
        back={{ to: '/teacher/activities', label: 'Reading activities' }}
        eyebrow={`${SUBTASKS[activity.skill].label} · ${STAGES[activity.stage]}`}
        title={activity.title}
        description={activity.summary}
        actions={
          <Button variant="outline-primary" onClick={() => window.print()} className="d-inline-flex align-items-center gap-2 d-print-none">
            <LuPrinter aria-hidden="true" /> Print
          </Button>
        }
      />
      <div className="el-split el-activity">
        <section className="el-panel" aria-labelledby="steps-heading">
          <div className="el-panel__header">
            <h2 id="steps-heading" className="el-panel__title">
              What to do
            </h2>
          </div>
          <div className="el-panel__body">
            {activity.materials && (
              <p>
                <strong>You need:</strong> {activity.materials}
              </p>
            )}
            <ol className="el-activity__steps">
              {activity.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </section>
        <div className="el-stack">
          <section className="el-panel" aria-labelledby="facts-heading">
            <div className="el-panel__header">
              <h2 id="facts-heading" className="el-panel__title">
                At a glance
              </h2>
            </div>
            <dl className="el-activity__facts el-panel__body mb-0">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {activity.home_tip && (
            <section className="el-panel" aria-labelledby="home-heading">
              <div className="el-panel__header">
                <h2 id="home-heading" className="el-panel__title d-flex align-items-center gap-2">
                  <LuHouse aria-hidden="true" /> At home
                </h2>
              </div>
              <p className="el-panel__body mb-0">{activity.home_tip}</p>
              <p className="el-panel__body pt-0 mb-0 small text-body-secondary">
                Parents see this tip while the activity is next on their child’s pathway.
              </p>
            </section>
          )}
          {(activity.source || activity.licence) && (
            <p className="small text-body-secondary mb-0">{[activity.source, activity.licence].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </div>
    </>
  );
};

export default ActivityDetail;
