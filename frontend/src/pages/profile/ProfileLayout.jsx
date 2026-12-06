import { Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { ROLE_LABELS } from '../../config/navigation';
import { initials } from '../../lib/format';
import PageHeader from '../../components/ui/PageHeader';
import PageTabs from '../../components/ui/PageTabs';

/** The signed-in user's own account: Details (/profile) and Password (/profile/password). */
const ProfileLayout = () => {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        title={
          <span className="d-inline-flex align-items-center gap-3">
            <span className="el-avatar el-avatar--lg" aria-hidden="true">
              {initials(user.first_name, user.last_name)}
            </span>
            My profile
          </span>
        }
        description={[`${user.first_name} ${user.last_name}`, ROLE_LABELS[user.role], user.school_name].filter(Boolean).join(' · ')}
      />
      <PageTabs
        label="My profile"
        tabs={[
          { to: '/profile', label: 'Details', end: true, replace: true },
          { to: '/profile/password', label: 'Password', replace: true },
        ]}
      />
      <div className="el-profile">
        <Outlet />
      </div>
    </>
  );
};

export default ProfileLayout;
