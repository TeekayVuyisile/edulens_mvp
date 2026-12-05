import { useState } from 'react';
import { Alert, Button } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRightLeft, LuDownload, LuLogOut, LuMessageCircle, LuPencil, LuSchool, LuTrash2, LuUndo2 } from 'react-icons/lu';
import http, { errorMessage } from '../../lib/http';
import ConsentPanel from '../../components/learners/ConsentPanel';
import ReadingPanel from '../../components/literacy/ReadingPanel';
import PathwayPanel from '../../components/literacy/PathwayPanel';
import PracticeSummary from '../../components/phonics/PracticeSummary';
import TermReportPanel from '../../components/literacy/TermReportPanel';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatDate, fullName, gradeLabel, isCurrentLearner, learnerStatus } from '../../lib/format';
import {
  ClassHistoryPanel,
  DetailsPanel,
  GuardianPanel,
  SupportPanel,
} from '../../components/learners/LearnerPanels';
import SubjectMarksPanel from '../../components/learners/SubjectMarksPanel';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import RowActions from '../../components/ui/RowActions';
import FullPageLoader from '../../components/ui/FullPageLoader';
import LearnerFormModal from '../../components/learners/LearnerFormModal';
import MoveLearnerModal from './components/MoveLearnerModal';
import LearnerStatusDialogs from './components/LearnerStatusDialogs';
import ParentAccessPanel from './components/ParentAccessPanel';
import NewMessageModal from '../../components/messages/NewMessageModal';
import { messagesPath } from '../../lib/messaging';

const LearnerDetail = () => {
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

  const { learner, history, performance, consents } = data;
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
    <>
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
              <Link to={`/school-admin/classes/${learner.current_class_id}`}>{learner.class_name}</Link> ·{' '}
              {gradeLabel(learner.grade_level)} · {learner.academic_year}
              {learner.teacher_first_name && ` · ${learner.teacher_first_name} ${learner.teacher_last_name}`}
            </>
          ) : current ? (
            'Not in a class yet'
          ) : (
            'No longer at the school'
          )
        }
        actions={
          <>
            {!anonymised && (
              <Button variant="light" onClick={() => setDialog({ type: 'edit' })} className="d-inline-flex align-items-center gap-2">
                <LuPencil aria-hidden="true" /> Edit
              </Button>
            )}
            {current && (
              <Button variant="light" onClick={() => setDialog({ type: 'message' })} className="d-inline-flex align-items-center gap-2">
                <LuMessageCircle aria-hidden="true" /> Message parent
              </Button>
            )}
            {current && (
              <Button onClick={() => setDialog({ type: 'move' })} className="d-inline-flex align-items-center gap-2">
                <LuArrowRightLeft aria-hidden="true" /> {learner.current_class_id ? 'Move class' : 'Place in a class'}
              </Button>
            )}
            <RowActions
              label={`More actions for ${fullName(learner)}`}
              items={
                anonymised
                  ? [{ label: 'Download data', icon: LuDownload, onClick: downloadData }]
                  : [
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

      <div className="el-split">
        <div className="el-stack">
          <SubjectMarksPanel learner={learner} performance={performance} />
          <ReadingPanel learner={learner} role="school-admin" />
          <TermReportPanel learner={learner} role="school-admin" canEdit={!anonymised} />
          {learner.current_class_id && <PathwayPanel learner={learner} role="school-admin" />}
          <PracticeSummary url={`/api/school-admin/learners/${learner.learner_id}/phonics`} />
          <ClassHistoryPanel learner={learner} history={history} />
        </div>
        <div className="el-stack">
          <DetailsPanel learner={learner} />
          {!anonymised && <GuardianPanel learner={learner} onEdit={() => setDialog({ type: 'edit' })} />}
          {!anonymised && <ParentAccessPanel learner={learner} />}
          {!anonymised && <SupportPanel learner={learner} />}
          <ConsentPanel
            learner={learner}
            consents={consents}
            canRecord
            onChanged={(message) => {
              toast.success(message);
              reload();
            }}
          />
        </div>
      </div>

      {dialog?.type === 'message' && (
        <NewMessageModal
          learner={learner}
          onClose={close}
          onSent={(conversation) => navigate(messagesPath('school_admin', conversation.conversation_id))}
        />
      )}
      {dialog?.type === 'edit' && (
        <LearnerFormModal learner={learner} onClose={close} onSaved={(_, message) => afterChange(message)} />
      )}
      {dialog?.type === 'move' && (
        <MoveLearnerModal
          learner={learner}
          classes={classesQuery.data?.classes ?? []}
          onClose={close}
          onSaved={(_, message) => afterChange(message)}
        />
      )}
      <LearnerStatusDialogs dialog={dialog} mutate={mutate} onClose={close} onDone={afterChange} />
    </>
  );
};

export default LearnerDetail;
