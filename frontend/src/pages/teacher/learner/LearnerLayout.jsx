import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuBookOpenCheck, LuGamepad2, LuMessageCircle, LuPencil, LuSchool } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import { fullName } from '../../../lib/format';
import { messagesPath } from '../../../lib/messaging';
import PageHeader from '../../../components/ui/PageHeader';
import EmptyState from '../../../components/ui/EmptyState';
import FullPageLoader from '../../../components/ui/FullPageLoader';
import RowActions from '../../../components/ui/RowActions';
import LearnerFormModal from '../../../components/learners/LearnerFormModal';
import NewMessageModal from '../../../components/messages/NewMessageModal';
import { LearnerFacts, LearnerTabs } from '../../../components/learners/LearnerRecord';

/**
 * A learner's record for a teacher: header and actions, the facts strip, then tabs
 * (Overview, Marks, Reading, Pathway, Term report, Details & family; pages/learner/).
 */
const TeacherLearnerLayout = () => {
  const { learnerId } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(`/api/teacher/learners/${learnerId}`);
  useDocumentTitle(data ? fullName(data.learner) : 'Learner');
  const [dialog, setDialog] = useState(null); // 'edit' | 'message'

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
  const base = `/teacher/learners/${learner.learner_id}`;

  return (
    <div className="el-learner">
      <PageHeader
        back={learner.current_class_id && { to: `/teacher/classes/${learner.current_class_id}`, label: learner.class_name }}
        eyebrow={learner.admission_number && <span className="font-monospace">{learner.admission_number}</span>}
        title={fullName(learner)}
        actions={
          <>
            {learner.class_is_active && (
              <Link to={`/teacher/literacy/assess/${learner.learner_id}`} className="btn btn-primary d-inline-flex align-items-center gap-2">
                <LuBookOpenCheck aria-hidden="true" /> Assess reading
              </Link>
            )}
            {/* Icon only on a phone, so the actions stay on one line. */}
            <Button variant="light" onClick={() => setDialog('message')} className="d-inline-flex align-items-center gap-2" aria-label="Message parent">
              <LuMessageCircle aria-hidden="true" /> <span className="d-none d-sm-inline">Message parent</span>
            </Button>
            <RowActions
              label={`More actions for ${fullName(learner)}`}
              items={[
                { label: 'Phonics games', icon: LuGamepad2, onClick: () => navigate(`${base}/games`) },
                { label: 'Edit details', icon: LuPencil, onClick: () => setDialog('edit') },
              ]}
            />
          </>
        }
      />

      <LearnerFacts learner={learner} marks={marks} />
      <LearnerTabs base={base} learner={learner} marks={marks} />

      <Outlet
        context={{
          ...data,
          marks,
          role: 'teacher',
          base,
          anonymised: false,
          canEditReport: Boolean(learner.class_is_active),
          openDialog: setDialog,
          reload,
        }}
      />

      {dialog === 'message' && (
        <NewMessageModal
          learner={learner}
          onClose={() => setDialog(null)}
          onSent={(conversation) => navigate(messagesPath('teacher', conversation.conversation_id))}
        />
      )}
      {dialog === 'edit' && (
        <LearnerFormModal
          learner={learner}
          apiBase="/api/teacher"
          onClose={() => setDialog(null)}
          onSaved={(_, message) => {
            setDialog(null);
            toast.success(message);
            reload();
          }}
        />
      )}
    </div>
  );
};

export default TeacherLearnerLayout;
