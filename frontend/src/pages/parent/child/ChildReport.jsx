import { useOutletContext } from 'react-router-dom';
import { useDocumentTitle } from '../../../hooks/useApi';
import { fullName } from '../../../lib/format';
import TermReportPanel from '../../../components/literacy/TermReportPanel';

/** The Term report tab: the report for each term, with the PDF to download. */
const ChildReport = () => {
  const { child } = useOutletContext();
  useDocumentTitle(`${fullName(child)} · Term report`);
  return <TermReportPanel learner={child} role="parent" />;
};

export default ChildReport;
