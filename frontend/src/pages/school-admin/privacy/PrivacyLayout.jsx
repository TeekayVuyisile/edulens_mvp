import { Button } from 'react-bootstrap';
import { Link, Outlet } from 'react-router-dom';
import { LuArchiveX, LuExternalLink, LuShieldCheck, LuUserCheck, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../../hooks/useApi';
import PageHeader from '../../../components/ui/PageHeader';
import PageTabs from '../../../components/ui/PageTabs';
import StatCard from '../../../components/ui/StatCard';
import EmptyState from '../../../components/ui/EmptyState';

const BASE = '/school-admin/privacy';

/**
 * POPIA tools for a school, one screen each: what parents agreed to (Consent), who
 * parents contact (Information Officer) and records due to be anonymised (Keeping records).
 */
const PrivacyLayout = () => {
  useDocumentTitle('Privacy');
  const { data, error, reload } = useApi('/api/school-admin/privacy');

  if (error && !data) {
    return (
      <EmptyState icon={LuShieldCheck} title="Couldn’t load privacy settings" action={<Button onClick={reload}>Try again</Button>}>
        {error}
      </EmptyState>
    );
  }

  const officer = data?.information_officer;
  const processing = data?.consents.data_processing;
  const learners = processing ? processing.given + processing.declined + processing.not_answered : 0;
  const due = data?.due_for_anonymisation ?? [];

  return (
    <>
      <PageHeader
        title="Privacy"
        description="What parents have agreed to, who they contact about their child’s information, and how long records are kept (POPIA)."
        actions={
          <Link to="/privacy" target="_blank" className="btn btn-light d-inline-flex align-items-center gap-2">
            <LuExternalLink aria-hidden="true" /> Privacy notice
          </Link>
        }
      />

      <div className="el-stat-grid">
        <StatCard
          label="Information Officer"
          text
          value={data && (officer?.name || 'Not set')}
          hint={data && (officer?.name ? officer.email : 'Parents need someone to contact')}
          icon={LuUserCheck}
          tone={officer?.name ? 'success' : 'warning'}
          loading={!data}
        />
        <StatCard
          label="Agreed to data use"
          value={data && `${processing.given} of ${learners}`}
          hint={data && (processing.not_answered ? `${processing.not_answered} still to answer` : 'Every learner answered')}
          icon={LuUsers}
          tone="neutral"
          loading={!data}
        />
        <StatCard
          label="Records to anonymise"
          value={data && due.length}
          hint={data && `Kept ${data.retention_years} years after leaving`}
          icon={LuArchiveX}
          tone={due.length ? 'warning' : 'neutral'}
          loading={!data}
        />
      </div>

      <PageTabs
        label="Privacy"
        tabs={[
          { to: BASE, label: 'Consent', end: true, replace: true },
          { to: `${BASE}/officer`, label: 'Information Officer', replace: true },
          { to: `${BASE}/records`, label: 'Keeping records', count: data ? due.length : undefined, replace: true },
        ]}
      />
      {data ? <Outlet context={{ data, reload }} /> : <div className="el-chart-placeholder" />}
    </>
  );
};

export default PrivacyLayout;
