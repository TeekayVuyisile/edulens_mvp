import { Outlet, useLocation } from 'react-router-dom';
import { useDocumentTitle } from '../../../hooks/useApi';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';

const BASE = '/school-admin/reports';

/**
 * School reports, one screen per question: how the school is doing (Overview), which
 * classes and subjects, who needs support, and reading. The marks tabs share their
 * filters through the address (?year=&grade=&term=), so they carry from tab to tab.
 */
const ReportsLayout = () => {
  useDocumentTitle('Reports');
  const { search } = useLocation();
  const tabs = [
    { to: `${BASE}${search}`, label: 'Overview', end: true },
    { to: `${BASE}/classes${search}`, label: 'Classes' },
    { to: `${BASE}/subjects${search}`, label: 'Subjects' },
    { to: `${BASE}/support${search}`, label: 'Needs support' },
    { to: `${BASE}/reading`, label: 'Reading' },
  ].map((tab) => ({ ...tab, replace: true }));

  return (
    <>
      <PageHeader
        title="Reports"
        description="How learners are doing, from the marks and reading assessments teachers record. Levels follow the CAPS 7-point scale."
      />
      <PageTabs label="Reports" tabs={tabs} />
      <Outlet />
    </>
  );
};

export default ReportsLayout;
