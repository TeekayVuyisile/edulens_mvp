import { Button } from 'react-bootstrap';
import { useOutletContext } from 'react-router-dom';
import { LuSend, LuUserPlus } from 'react-icons/lu';
import { accountStatus, initials, timeAgo } from '../../../lib/format';
import StatusBadge from '../../../components/ui/StatusBadge';
import EmptyState from '../../../components/ui/EmptyState';

/** School › Administrators: who runs the school, with invite and reset links. */
const SchoolAdmins = () => {
  const { school, admins, setDialog, sendLink, pending } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="admins-heading">
      <div className="el-panel__header">
        <div>
          <h2 id="admins-heading" className="el-panel__title">
            School administrators
          </h2>
          <p className="el-panel__subtitle">They manage teachers, classes and learners for this school.</p>
        </div>
        {school.is_active && admins.length > 0 && (
          <Button size="sm" onClick={() => setDialog('invite')} className="d-inline-flex align-items-center gap-2">
            <LuUserPlus aria-hidden="true" /> Invite
          </Button>
        )}
      </div>
      {admins.length === 0 ? (
        <EmptyState
          compact
          icon={LuUserPlus}
          title="No administrator yet"
          action={
            school.is_active && (
              <Button size="sm" onClick={() => setDialog('invite')}>
                Invite an administrator
              </Button>
            )
          }
        >
          The school can’t be set up until someone runs it.
        </EmptyState>
      ) : (
        <ul className="el-list">
          {admins.map((admin) => {
            const status = accountStatus(admin);
            return (
              <li key={admin.user_id}>
                <div className="el-person">
                  <span className="el-avatar el-avatar--sm" aria-hidden="true">
                    {initials(admin.first_name, admin.last_name)}
                  </span>
                  <div className="el-person__text">
                    <div className="el-cell-primary">
                      {admin.first_name} {admin.last_name}
                    </div>
                    <div className="el-cell-secondary text-truncate">
                      {admin.email}
                      {status === 'active' && ` · Last signed in ${timeAgo(admin.last_login)}`}
                    </div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                  <StatusBadge status={status} />
                  {admin.is_active && (
                    <Button
                      size="sm"
                      variant="light"
                      onClick={() => sendLink(admin)}
                      disabled={pending}
                      className="d-inline-flex align-items-center gap-1"
                      aria-label={`${status === 'pending' ? 'Resend invitation to' : 'Send password reset link to'} ${admin.first_name}`}
                    >
                      <LuSend aria-hidden="true" />
                      <span className="d-none d-md-inline">{status === 'pending' ? 'Resend invite' : 'Reset link'}</span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default SchoolAdmins;
