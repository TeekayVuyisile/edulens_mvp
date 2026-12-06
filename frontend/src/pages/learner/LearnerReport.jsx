import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useApi';
import { fullName } from '../../lib/format';
import TermReportPanel from '../../components/literacy/TermReportPanel';

/** Term report: the comment for each term and the PDF. */
const LearnerReport = () => {
  const { learner, role, canEditReport } = useOutletContext();
  useDocumentTitle(`${fullName(learner)} · Term report`);
  return <TermReportPanel learner={learner} role={role} canEdit={canEditReport} />;
};

export default LearnerReport;
