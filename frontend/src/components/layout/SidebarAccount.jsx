import { Dropdown } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { LuEllipsisVertical, LuLogOut, LuUser } from 'react-icons/lu';
import { ROLE_LABELS } from '../../config/navigation';
import { initials } from '../../lib/format';
import { useSignOut } from '../offline/useSignOut';

/** The signed-in person at the foot of the desktop sidebar, with their profile and sign out. */
const SidebarAccount = ({ user, collapsed }) => {
  const { signOut, dialog } = useSignOut();
  const name = `${user.first_name} ${user.last_name}`;
  const role = ROLE_LABELS[user.role] ?? user.role;

  return (
    <Dropdown drop="up" className="el-sidebar__account">
      <Dropdown.Toggle
        as="button"
        type="button"
        className="el-sidebar__account-toggle"
        aria-label={`Your account: ${name}, ${role}`}
        title={collapsed ? name : undefined}
      >
        <span className="el-avatar" aria-hidden="true">
          {initials(user.first_name, user.last_name)}
        </span>
        {!collapsed && (
          <>
            <span className="el-sidebar__account-text" aria-hidden="true">
              <span className="el-sidebar__account-name">{name}</span>
              <span className="el-sidebar__account-role">{role}</span>
            </span>
            <LuEllipsisVertical className="el-sidebar__account-more" aria-hidden="true" />
          </>
        )}
      </Dropdown.Toggle>
      <Dropdown.Menu className="el-dropdown">
        <Dropdown.Item as={Link} to="/profile" className="d-flex align-items-center gap-2">
          <LuUser aria-hidden="true" /> My profile
        </Dropdown.Item>
        <Dropdown.Divider />
        <Dropdown.Item as="button" onClick={signOut} className="d-flex align-items-center gap-2 text-danger">
          <LuLogOut aria-hidden="true" /> Sign out
        </Dropdown.Item>
      </Dropdown.Menu>
      {dialog}
    </Dropdown>
  );
};

export default SidebarAccount;
