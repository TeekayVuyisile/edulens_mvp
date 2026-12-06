import { LuFlaskConical } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { ROLE_LABELS } from '../../config/navigation';
import { useSignOut } from '../offline/useSignOut';

/** Tells visitors they're in the shared demo, and lets them try another role. */
const DemoBanner = () => {
  const { user } = useAuth();
  const { signOut, dialog } = useSignOut();

  if (!user?.is_demo) return null;

  return (
    <div className="el-demo-banner" role="status">
      <LuFlaskConical className="el-demo-banner__icon" aria-hidden="true" />
      <p className="el-demo-banner__text">
        <strong>Demo school</strong> — you’re exploring as {user.first_name} {user.last_name} (
        {(ROLE_LABELS[user.role] ?? user.role).toLowerCase()}). Changes are shared with other visitors.
      </p>
      <button type="button" className="el-demo-banner__action" onClick={signOut}>
        Try another role
      </button>
      {dialog}
    </div>
  );
};

export default DemoBanner;
