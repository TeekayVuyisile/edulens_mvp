import { useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import ConsentPanel from '../../components/learners/ConsentPanel';
import { ClassHistoryPanel, DetailsPanel, GuardianPanel, SupportPanel } from '../../components/learners/LearnerPanels';
import ParentAccessPanel from '../school-admin/components/ParentAccessPanel';

/** Details & family: personal details, guardians (and parent access), support, consent, class history. */
const LearnerDetails = () => {
  const { learner, history, consents, role, anonymised, openDialog, reload } = useOutletContext();
  useDocumentTitle(`${fullName(learner)} · Details & family`);
  const admin = role === 'school-admin';
  return (
    <div className="el-split">
      <div className="el-stack">
        {!anonymised && <GuardianPanel learner={learner} onEdit={() => openDialog('edit')} />}
        {admin && !anonymised && <ParentAccessPanel learner={learner} />}
        <ClassHistoryPanel learner={learner} history={history} />
      </div>
      <div className="el-stack">
        <DetailsPanel learner={learner} />
        {!anonymised && <SupportPanel learner={learner} />}
        <ConsentPanel
          learner={learner}
          consents={consents}
          canRecord={admin}
          onChanged={(message) => {
            toast.success(message);
            reload();
          }}
        />
      </div>
    </div>
  );
};

export default LearnerDetails;
