import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Navigate, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuChartColumn, LuFileUp, LuHeartHandshake, LuPlus, LuTriangleAlert, LuUserPlus, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { capsLevel, gradeLabel, plural } from '../../../lib/format';
import { EXPECTATION } from '../../../lib/progress';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';
import EmptyState from '../../../components/ui/EmptyState';
import StatusBadge from '../../../components/ui/StatusBadge';
import StatCard from '../../../components/ui/StatCard';
import RowActions from '../../../components/ui/RowActions';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import LearnerFormModal from '../../../components/learners/LearnerFormModal';
import ImportLearnersModal from '../../../components/learners/ImportLearnersModal';
import AssessmentFormModal from '../components/AssessmentFormModal';

/** The class's tabs, each its own address under /teacher/classes/:classId. */
const CLASS_TABS = [
  { path: '', label: 'Learners' },
  { path: 'marks', label: 'Marksheet' },
  { path: 'assessments', label: 'Assessments' },
  { path: 'reading', label: 'Reading' },
  { path: 'groups', label: 'Groups' },
  { path: 'progress', label: 'Progress' },
];
const OLD_TABS = { marks: 'marks', marksheet: 'marks', assessments: 'assessments', reading: 'reading', groups: 'groups', progress: 'progress' };

/** One headline strip from the class list: size, average, below the expectation, support. */
const ClassSummary = ({ klass, learners }) => {
  const marked = learners.filter((l) => l.average !== null && l.average !== undefined);
  const average = marked.length ? Math.round((marked.reduce((n, l) => n + l.average, 0) / marked.length) * 10) / 10 : null;
  const below = marked.filter((l) => l.average < EXPECTATION).length;
  const support = learners.filter((l) => l.has_special_needs).length;
  const free = klass.max_capacity ? klass.max_capacity - klass.learner_count : null;
  return (
    <div className="el-stat-grid" role="group" aria-label={`${klass.class_name} at a glance`}>
      <StatCard
        label="Learners"
        value={klass.learner_count}
        hint={free === null ? null : free > 0 ? `${plural(free, 'place')} free of ${klass.max_capacity}` : `Full (${klass.max_capacity} places)`}
        icon={LuUsers}
        tone="neutral"
      />
      <StatCard
        label="Class average"
        value={average === null ? '—' : `${average}%`}
        hint={average === null ? 'No marks yet' : `CAPS level ${capsLevel(average)}`}
        icon={LuChartColumn}
      />
      <StatCard
        label="Below 50%"
        value={marked.length ? below : '—'}
        hint={marked.length ? (below ? 'Average below the grade expectation' : 'Everyone at or above the expectation') : 'No marks yet'}
        icon={LuTriangleAlert}
        tone="warning"
      />
      <StatCard
        label="Learning support"
        value={support}
        hint={support ? 'Flagged on their record' : 'No learners flagged'}
        icon={LuHeartHandshake}
        tone="success"
      />
    </div>
  );
};

/**
 * One class, for a teacher: the header with the main actions, a summary strip, then tabs
 * (Learners, Marksheet, Assessments, Reading, Groups, Progress). Each tab has its own
 * address and reads the class from the outlet context, so switching never reloads it.
 */
const ClassLayout = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, loading, error, reload } = useApi(`/api/teacher/classes/${classId}`);
  const classesQuery = useApi('/api/teacher/classes');
  useDocumentTitle(data?.class.class_name ?? 'Class');
  const [dialog, setDialog] = useState(null); // 'learner' | 'import' | 'assessment'

  // Old links (?tab=groups) open the tab's own address.
  const old = OLD_TABS[searchParams.get('tab')];
  if (old) return <Navigate replace to={`/teacher/classes/${classId}/${old}`} />;

  if (loading && !data) return <FullPageLoader label="Loading class…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuUsers} title="Couldn’t load this class" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { class: klass, learners } = data;
  const base = `/teacher/classes/${klass.class_id}`;
  const teacherNames = klass.teachers.map((t) => `${t.first_name} ${t.last_name}${t.is_primary ? ' (class teacher)' : ''}`);
  const done = (message) => {
    setDialog(null);
    toast.success(message);
    reload();
  };

  return (
    <div className="el-class">
      <PageHeader
        back={{ to: '/teacher/classes', label: 'My classes' }}
        eyebrow={[gradeLabel(klass.grade_level), klass.academic_year, klass.language_of_teaching, klass.is_primary ? 'You’re the class teacher' : 'Support teacher']
          .filter(Boolean)
          .join(' · ')}
        title={
          <span className="d-inline-flex flex-wrap align-items-center gap-3">
            {klass.class_name}
            {!klass.is_active && <StatusBadge status="inactive" label="Past class" />}
          </span>
        }
        description={`Teachers: ${teacherNames.join(', ')}`}
        actions={
          klass.is_active && (
            <>
              <Button onClick={() => setDialog('assessment')} className="d-inline-flex align-items-center gap-2">
                <LuPlus aria-hidden="true" /> New assessment
              </Button>
              <RowActions
                label={`Add learners to ${klass.class_name}`}
                items={[
                  { label: 'Add a learner', icon: LuUserPlus, onClick: () => setDialog('learner') },
                  { label: 'Import the class register', icon: LuFileUp, onClick: () => setDialog('import') },
                ]}
              />
            </>
          )
        }
      />

      <ClassSummary klass={klass} learners={learners} />

      <PageTabs
        label={`${klass.class_name} sections`}
        tabs={CLASS_TABS.map((tab) => ({
          to: tab.path ? `${base}/${tab.path}` : base,
          label: tab.label,
          end: !tab.path,
          replace: true,
          count: tab.path === '' ? learners.length : undefined,
        }))}
      />

      <Outlet context={{ klass, learners, reload, openDialog: setDialog }} />

      {dialog === 'learner' && (
        <LearnerFormModal
          apiBase="/api/teacher"
          createUrl={`/api/teacher/classes/${klass.class_id}/learners`}
          title={`Add a learner to ${klass.class_name}`}
          onClose={() => setDialog(null)}
          onSaved={(_, message) => done(message)}
        />
      )}
      {dialog === 'import' && (
        <ImportLearnersModal
          url={`/api/teacher/classes/${klass.class_id}/learners/import`}
          className={klass.class_name}
          onClose={() => setDialog(null)}
          onImported={done}
        />
      )}
      {dialog === 'assessment' && (
        <AssessmentFormModal
          classes={classesQuery.data?.classes ?? [klass]}
          defaultClassId={klass.class_id}
          onClose={() => setDialog(null)}
          onSaved={(saved, message) => {
            toast.success(message);
            navigate(`/teacher/assessments/${saved.assessment_id}`);
          }}
        />
      )}
    </div>
  );
};

export default ClassLayout;
