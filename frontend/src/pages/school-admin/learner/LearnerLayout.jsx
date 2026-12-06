import { useState } from 'react';
import { Alert, Button } from 'react-bootstrap';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRightLeft, LuDownload, LuLogOut, LuMessageCircle, LuPencil, LuSchool, LuTrash2, LuUndo2 } from 'react-icons/lu';
import http, { errorMessage } from '../../../lib/http';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { formatDate, fullName, isCurrentLearner, learnerStatus } from '../../../lib/format';
import { messagesPath } from '../../../lib/messaging';
import PageHeader from '../../../components/ui/PageHeader';
import StatusBadge from '../../../components/ui/StatusBadge';
import EmptyState from '../../../components/ui/EmptyState';
import RowActions from '../../../components/ui/RowActions';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import LearnerFormModal from '../../../components/learners/LearnerFormModal';
import NewMessageModal from '../../../components/messages/NewMessageModal';
import { LearnerFacts, LearnerTabs } from '../../../components/learners/LearnerRecord';
import MoveLearnerModal from '../components/MoveLearnerModal';
import LearnerStatusDialogs from '../components/LearnerStatusDialogs';

/**
 * A learner's record for a school admin: header with the record's actions (edit, message,
 * move, leave/return, download, delete), the facts strip, then the shared tabs.
 */
const AdminLearnerLayout = () => {
  const { learnerId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/api/school-admin/learners/${learnerId}`);
  const classesQuery = useApi('/api/school-admin/classes');
  useDocumentTitle(data ? fullName(data.learner) : 'Learner');
  const [dialog, setDialog] = useState(null);
  const mutate = useMutation();
  const close = () => setDialog(null);

  if (loading && !data) return <FullPageLoader label="Loading learner…" />;
  if (error && !data) {
    return (
      <EmptyState icon={LuSchool} title="Couldn’t load this learner" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const { learner } = data;
  const marks = data.marks ?? [];
  const base = `/school-admin/learners/${learner.learner_id}`;
  const current = isCurrentLearner(learner);
  const anonymised = Boolean(learner.anonymised_at);

  // Everything held about the learner, for a POPIA access request.
  const downloadData = async () => {
    try {
      const res = await http.get(`/api/school-admin/learners/${learner.learner_id}/export`, { responseType: 'blob' });
      const name = res.headers['content-disposition']?.match(/filename="(.+)"/)?.[1] ?? 'learner-data.json';
      const url = URL.createObjectURL(res.data);
      Object.assign(document.createElement('a'), { href: url, download: name }).click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const afterChange = (message, type) => {
    close();
    toast.success(message);
    if (type === 'delete') navigate('/school-admin/learners', { replace: true });
    else reload();
  };

  return (
    <div className="el-learner">
      <PageHeader
        back={{ to: '/school-admin/learners', label: 'All learners' }}
        eyebrow={learner.admission_number && <span className="font-monospace">{learner.admission_number}</span>}
        title={
          <span className="d-inline-flex flex-wrap align-items-center gap-3">
            {fullName(learner)}
            <StatusBadge status={learnerStatus(learner)} label={learnerStatus(learner) === 'active' ? 'At school' : undefined} />
          </span>
        }
        description={
          learner.class_name ? (
            <>
              <Link to={`/school-admin/classes/${learner.current_class_id}`}>{learner.class_name}</Link>
              {learner.teacher_first_name && ` · Class teacher: ${learner.teacher_first_name} ${learner.teacher_last_name}`}
            </>
          ) : current ? (
            'Not in a class yet'
          ) : (
            'No longer at the school'
          )
        }
        actions={
          <>
            {current && (
              <Button onClick={() => setDialog({ type: 'move' })} className="d-inline-flex align-items-center gap-2">
                <LuArrowRightLeft aria-hidden="true" /> {learner.current_class_id ? 'Move class' : 'Place in a class'}
              </Button>
            )}
            {current && (
              // Icon only on a phone, so the actions stay on one line.
              <Button
                variant="light"
                onClick={() => setDialog({ type: 'message' })}
                className="d-inline-flex align-items-center gap-2"
                aria-label="Message parent"
              >
                <LuMessageCircle aria-hidden="true" /> <span className="d-none d-sm-inline">Message parent</span>
              </Button>
            )}
            <RowActions
              label={`More actions for ${fullName(learner)}`}
              items={
                anonymised
                  ? [{ label: 'Download data', icon: LuDownload, onClick: downloadData }]
                  : [
                      { label: 'Edit details', icon: LuPencil, onClick: () => setDialog({ type: 'edit' }) },
                      current
                        ? { label: 'Mark as left school', icon: LuLogOut, onClick: () => setDialog({ type: 'leave', learner }) }
                        : { label: 'Return to school', icon: LuUndo2, onClick: () => setDialog({ type: 'return', learner }) },
                      { label: 'Download data', icon: LuDownload, onClick: downloadData },
                      null,
                      { label: 'Delete', icon: LuTrash2, danger: true, onClick: () => setDialog({ type: 'delete', learner }) },
                    ]
              }
            />
          </>
        }
      />

      {anonymised && (
        <Alert variant="secondary">
          This record was anonymised on {formatDate(learner.anonymised_at)}, once the retention period had passed. Only marks remain, for the
          school’s reports.
        </Alert>
      )}

      <LearnerFacts learner={learner} marks={marks} />
      <LearnerTabs base={base} learner={learner} marks={marks} />

      <Outlet
        context={{
          ...data,
          marks,
          role: 'school-admin',
          base,
          anonymised,
          canEditReport: !anonymised,
          openDialog: (type) => setDialog({ type }),
          reload,
        }}
      />

      {dialog?.type === 'message' && (
        <NewMessageModal
          learner={learner}
          onClose={close}
          onSent={(conversation) => navigate(messagesPath('school_admin', conversation.conversation_id))}
        />
      )}
      {dialog?.type === 'edit' && <LearnerFormModal learner={learner} onClose={close} onSaved={(_, message) => afterChange(message)} />}
      {dialog?.type === 'move' && (
        <MoveLearnerModal
          learner={learner}
          classes={classesQuery.data?.classes ?? []}
          onClose={close}
          onSaved={(_, message) => afterChange(message)}
        />
      )}
      <LearnerStatusDialogs dialog={dialog} mutate={mutate} onClose={close} onDone={afterChange} />
    </div>
  );
};

export default AdminLearnerLayout;
