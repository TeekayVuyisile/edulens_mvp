import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Outlet, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuChartColumn, LuClipboardList, LuPencil, LuPower, LuSchool, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { gradeLabel } from '../../../lib/format';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';
import StatCard from '../../../components/ui/StatCard';
import StatusBadge from '../../../components/ui/StatusBadge';
import EmptyState from '../../../components/ui/EmptyState';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import ShareLinkDialog from '../../../components/ui/ShareLinkDialog';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import SchoolFormModal from '../components/SchoolFormModal';
import InviteStaffModal from '../components/InviteStaffModal';
import AssignCurriculumModal from '../components/AssignCurriculumModal';

/**
 * One school for the super admin, split into tabs with their own addresses: Overview (index),
 * Administrators and Curricula. The header, summary strip and every dialog live here; tabs
 * get { school, admins, curricula, stats, base, setDialog, sendLink, pending } as outlet context.
 */
const SchoolLayout = () => {
  const { schoolId } = useParams();
  const { data, loading, error, reload } = useApi(`/api/super-admin/schools/${schoolId}`);
  useDocumentTitle(data?.school.school_name ?? 'School');

  const [dialog, setDialog] = useState(null); // 'edit' | 'invite' | 'assign' | 'status' | { unassign }
  const [shareLink, setShareLink] = useState(null);
  const mutate = useMutation();
  const close = () => setDialog(null);

  if (loading && !data) return <FullPageLoader label="Loading school…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuSchool} title="Couldn’t load this school" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { school, admins, curricula, stats } = data;
  const base = `/super-admin/schools/${school.school_id}`;

  const sendLink = async (admin) => {
    const result = await mutate.run('post', `/api/super-admin/users/${admin.user_id}/account-link`);
    if (result.ok) setShareLink({ link: result.data, person: admin });
    else toast.error(result.message);
  };

  const toggleStatus = async () => {
    const result = await mutate.run('patch', `/api/super-admin/schools/${school.school_id}/status`, {
      is_active: !school.is_active,
    });
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result;
  };

  const unassign = async () => {
    const result = await mutate.run(
      'delete',
      `/api/super-admin/schools/${school.school_id}/curricula/${dialog.unassign.assignment_id}`
    );
    if (result.ok) {
      toast.success(result.message);
      reload();
    }
    return result;
  };

  return (
    <>
      <PageHeader
        back={{ to: '/super-admin/schools', label: 'All schools' }}
        eyebrow={<span className="font-monospace">{school.school_code}</span>}
        title={
          <span className="d-inline-flex flex-wrap align-items-center gap-3">
            {school.school_name}
            <StatusBadge status={school.is_active ? 'active' : 'inactive'} />
          </span>
        }
        description={[school.city, school.province].filter(Boolean).join(', ') || undefined}
        actions={
          <>
            <Button variant="light" onClick={() => setDialog('edit')} className="d-inline-flex align-items-center gap-2">
              <LuPencil aria-hidden="true" /> Edit
            </Button>
            <Button
              variant={school.is_active ? 'outline-danger' : 'primary'}
              onClick={() => setDialog('status')}
              className="d-inline-flex align-items-center gap-2"
            >
              <LuPower aria-hidden="true" /> {school.is_active ? 'Deactivate' : 'Reactivate'}
            </Button>
          </>
        }
      />

      <div className="el-stat-grid">
        <StatCard label="Teachers" value={school.teacher_count} icon={LuUsers} />
        <StatCard label="Learners" value={school.learner_count} icon={LuSchool} tone="success" />
        <StatCard label="Classes" value={school.class_count} icon={LuClipboardList} tone="neutral" />
        <StatCard
          label="Average mark this year"
          value={stats.averageScore === null ? '—' : `${stats.averageScore}%`}
          hint={`${stats.assessmentsThisYear} assessments`}
          icon={LuChartColumn}
          tone="warning"
        />
      </div>

      <PageTabs
        label={`${school.school_name} sections`}
        tabs={[
          { to: base, label: 'Overview', end: true, replace: true },
          { to: `${base}/admins`, label: 'Administrators', count: admins.length, replace: true },
          { to: `${base}/curricula`, label: 'Curricula', count: curricula.length, replace: true },
        ]}
      />

      <Outlet context={{ school, admins, curricula, stats, base, setDialog, sendLink, pending: mutate.pending }} />

      {dialog === 'edit' && (
        <SchoolFormModal
          show
          school={school}
          onClose={close}
          onSaved={(_, message) => {
            close();
            toast.success(message);
            reload();
          }}
        />
      )}
      {dialog === 'invite' && (
        <InviteStaffModal
          show
          school={school}
          onClose={close}
          onInvited={({ user, invite }) => {
            close();
            setShareLink({ link: { ...invite, kind: 'invite' }, person: user });
            reload();
          }}
        />
      )}
      {dialog === 'assign' && (
        <AssignCurriculumModal
          show
          school={school}
          onClose={close}
          onAssigned={(message) => {
            close();
            toast.success(message);
            reload();
          }}
        />
      )}

      <ConfirmDialog
        show={dialog === 'status'}
        title={school.is_active ? `Deactivate ${school.school_name}?` : `Reactivate ${school.school_name}?`}
        confirmLabel={school.is_active ? 'Deactivate' : 'Reactivate'}
        variant={school.is_active ? 'danger' : 'primary'}
        onConfirm={toggleStatus}
        onClose={close}
      >
        {school.is_active
          ? 'Its administrators and teachers won’t be able to sign in until you reactivate it. No data is deleted.'
          : 'Its staff will be able to sign in again.'}
      </ConfirmDialog>

      <ConfirmDialog
        show={Boolean(dialog?.unassign)}
        title="Remove this curriculum?"
        confirmLabel="Remove"
        onConfirm={unassign}
        onClose={close}
      >
        {dialog?.unassign &&
          `${dialog.unassign.curriculum_name} will no longer be available to ${gradeLabel(dialog.unassign.grade_level)} in ${dialog.unassign.academic_year}. Existing assessments are kept.`}
      </ConfirmDialog>

      <ShareLinkDialog link={shareLink?.link} person={shareLink?.person} onClose={() => setShareLink(null)} />
    </>
  );
};

export default SchoolLayout;
