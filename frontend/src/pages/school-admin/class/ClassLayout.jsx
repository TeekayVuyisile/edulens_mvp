import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Outlet, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuClipboardList, LuLifeBuoy, LuPencil, LuPower, LuTrash2, LuTrendingUp, LuUserCheck, LuUserPlus, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { capsLevel, fullName, gradeLabel } from '../../../lib/format';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';
import StatCard from '../../../components/ui/StatCard';
import StatusBadge from '../../../components/ui/StatusBadge';
import EmptyState from '../../../components/ui/EmptyState';
import RowActions from '../../../components/ui/RowActions';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import ClassFormModal from '../components/ClassFormModal';
import AssignTeacherModal from '../components/AssignTeacherModal';
import AddLearnersModal from '../components/AddLearnersModal';
import MoveLearnerModal from '../components/MoveLearnerModal';

/**
 * A class for a school admin, split into tabs with their own addresses: Learners &amp;
 * teachers (index), Reading, Progress and Reading groups. The header, summary strip and
 * every dialog live here; tabs get { klass, learners, setDialog, makeClassTeacher }.
 */
const ClassLayout = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/api/school-admin/classes/${classId}`);
  useDocumentTitle(data?.class.class_name ?? 'Class');

  // { type: 'edit' | 'assign' | 'add' | 'move' | 'remove' | 'unassign' | 'status' | 'delete', learner?, teacher? }
  const [dialog, setDialog] = useState(null);
  const teachersQuery = useApi(dialog?.type === 'assign' ? '/api/school-admin/teachers' : null, { limit: 100 });
  const classesQuery = useApi(dialog?.type === 'move' ? '/api/school-admin/classes' : null);
  const mutate = useMutation();
  const close = () => setDialog(null);

  if (loading && !data) return <FullPageLoader label="Loading class…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuClipboardList} title="Couldn’t load this class" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { class: klass, learners } = data;
  const base = `/api/school-admin/classes/${klass.class_id}`;
  const pageBase = `/school-admin/classes/${klass.class_id}`;
  const full = klass.learner_count >= klass.max_capacity;
  const classTeacher = klass.teachers.find((t) => t.is_primary);
  const marked = learners.filter((l) => l.average !== null);
  const average = marked.length ? Math.round((marked.reduce((n, l) => n + Number(l.average), 0) / marked.length) * 10) / 10 : null;
  const support = learners.filter((l) => l.has_special_needs).length;

  const done = (message) => {
    close();
    toast.success(message);
    reload();
  };

  const confirm = (request, after = done) => async () => {
    const result = await request();
    if (result.ok) after(result.message);
    return result;
  };

  const makeClassTeacher = async (teacher) => {
    const result = await mutate.run('post', `${base}/teachers`, { teacher_id: teacher.user_id, is_primary: true });
    if (result.ok) done(result.message);
    else toast.error(result.message);
  };

  const hasLearners = learners.length > 0;

  return (
    <>
      <PageHeader
        back={{ to: '/school-admin/classes', label: 'All classes' }}
        eyebrow={[gradeLabel(klass.grade_level), klass.academic_year, klass.language_of_teaching].filter(Boolean).join(' · ')}
        title={
          <span className="d-inline-flex flex-wrap align-items-center gap-3">
            {klass.class_name}
            {!klass.is_active && <StatusBadge status="inactive" />}
            {klass.is_active && full && <StatusBadge status="full" />}
          </span>
        }
        actions={
          <>
            {klass.is_active && (
              <Button onClick={() => setDialog({ type: 'add' })} disabled={full} className="d-inline-flex align-items-center gap-2">
                <LuUserPlus aria-hidden="true" /> Add learners
              </Button>
            )}
            <RowActions
              label={`More actions for ${klass.class_name}`}
              items={[
                { label: 'Edit class', icon: LuPencil, onClick: () => setDialog({ type: 'edit' }) },
                {
                  label: klass.is_active ? 'Deactivate class' : 'Reactivate class',
                  icon: LuPower,
                  onClick: () => setDialog({ type: 'status' }),
                },
                null,
                { label: 'Delete class', icon: LuTrash2, danger: true, onClick: () => setDialog({ type: 'delete' }) },
              ]}
            />
          </>
        }
      />

      <div className="el-stat-grid" role="group" aria-label={`${klass.class_name} at a glance`}>
        <StatCard label="Learners" value={`${klass.learner_count} / ${klass.max_capacity}`} hint={full ? 'Class is full' : `${klass.max_capacity - klass.learner_count} places left`} icon={LuUsers} tone="neutral" />
        <StatCard
          label="Class teacher"
          text
          value={classTeacher ? `${classTeacher.first_name} ${classTeacher.last_name}` : 'None'}
          hint={klass.teachers.length > 1 ? `+ ${klass.teachers.length - 1} support` : classTeacher ? 'No support teacher' : 'Assign one to record marks'}
          icon={LuUserCheck}
          tone={classTeacher ? 'success' : 'warning'}
        />
        <StatCard
          label="Average mark"
          value={average === null ? '—' : `${average}%`}
          hint={average === null ? 'No marks yet' : `CAPS level ${capsLevel(average)}`}
          icon={LuTrendingUp}
        />
        <StatCard label="Learning support" value={support} hint={support ? 'Learners with support needs' : 'None recorded'} icon={LuLifeBuoy} tone={support ? 'warning' : 'neutral'} />
      </div>

      <PageTabs
        label={`${klass.class_name} sections`}
        tabs={[
          { to: pageBase, label: 'Learners & teachers', count: learners.length, end: true, replace: true },
          ...(hasLearners
            ? [
                { to: `${pageBase}/reading`, label: 'Reading', replace: true },
                { to: `${pageBase}/progress`, label: 'Progress', replace: true },
                { to: `${pageBase}/groups`, label: 'Reading groups', replace: true },
              ]
            : []),
        ]}
      />
      <Outlet context={{ klass, learners, setDialog, makeClassTeacher }} />

      {dialog?.type === 'edit' && (
        <ClassFormModal klass={klass} onClose={close} onSaved={(_, message) => done(message)} />
      )}
      {dialog?.type === 'assign' && teachersQuery.data && (
        <AssignTeacherModal
          klass={klass}
          teachers={teachersQuery.data.teachers.filter((t) => t.is_active)}
          onClose={close}
          onSaved={done}
        />
      )}
      {dialog?.type === 'add' && <AddLearnersModal klass={klass} onClose={close} onSaved={done} />}
      {dialog?.type === 'move' && classesQuery.data && (
        <MoveLearnerModal
          learner={dialog.learner}
          classes={classesQuery.data.classes}
          onClose={close}
          onSaved={(_, message) => done(message)}
        />
      )}

      <ConfirmDialog
        show={dialog?.type === 'remove'}
        title={dialog?.learner && `Take ${fullName(dialog.learner)} out of ${klass.class_name}?`}
        confirmLabel="Take out of class"
        onConfirm={confirm(() => mutate.run('delete', `${base}/learners/${dialog.learner.learner_id}`))}
        onClose={close}
      >
        They stay on the register without a class, and keep their marks. Place them in another class from the Learners
        page.
      </ConfirmDialog>

      <ConfirmDialog
        show={dialog?.type === 'unassign'}
        title={dialog?.teacher && `Remove ${dialog.teacher.first_name} ${dialog.teacher.last_name} from ${klass.class_name}?`}
        confirmLabel="Remove"
        onConfirm={confirm(() => mutate.run('delete', `${base}/teachers/${dialog.teacher.user_id}`))}
        onClose={close}
      >
        They’ll no longer see this class. Marks they already recorded are kept.
      </ConfirmDialog>

      <ConfirmDialog
        show={dialog?.type === 'status'}
        title={`${klass.is_active ? 'Deactivate' : 'Reactivate'} ${klass.class_name}?`}
        confirmLabel={klass.is_active ? 'Deactivate' : 'Reactivate'}
        variant={klass.is_active ? 'danger' : 'primary'}
        onConfirm={confirm(() => mutate.run('patch', `${base}/status`, { is_active: !klass.is_active }))}
        onClose={close}
      >
        {klass.is_active
          ? 'Inactive classes are hidden from teachers and from new placements. A class must be empty first.'
          : 'The class becomes available for learners and teachers again.'}
      </ConfirmDialog>

      <ConfirmDialog
        show={dialog?.type === 'delete'}
        title={`Delete ${klass.class_name}?`}
        confirmLabel="Delete permanently"
        onConfirm={confirm(
          () => mutate.run('delete', base),
          (message) => {
            toast.success(message);
            navigate('/school-admin/classes', { replace: true });
          }
        )}
        onClose={close}
      >
        Only delete a class created by mistake. Classes that have had learners or assessments can only be deactivated.
      </ConfirmDialog>
    </>
  );
};

export default ClassLayout;
