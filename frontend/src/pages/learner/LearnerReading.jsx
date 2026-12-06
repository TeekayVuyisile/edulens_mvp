import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import ReadingPanel from '../../components/literacy/ReadingPanel';
import PracticeSummary from '../../components/phonics/PracticeSummary';

/** Reading: reading levels per skill, then phonics practice from the games. */
const LearnerReading = () => {
  const { learner, role } = useOutletContext();
  useDocumentTitle(`${fullName(learner)} · Reading`);
  const api = role === 'teacher' ? '/api/teacher' : '/api/school-admin';
  return (
    <div className="el-stack">
      <ReadingPanel learner={learner} role={role} />
      <PracticeSummary url={`${api}/learners/${learner.learner_id}/phonics`} />
    </div>
  );
};

export default LearnerReading;
