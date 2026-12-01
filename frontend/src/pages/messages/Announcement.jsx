import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LuMegaphone, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';
import { formatDate, formatTime, plural } from '../../lib/format';
import { messagesPath, SENDER_ROLES } from '../../lib/messaging';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FullPageLoader from '../../components/ui/FullPageLoader';

/** One announcement. Opening it marks it read. */
const Announcement = () => {
  const { announcementId } = useParams();
  const { user } = useAuth();
  const { refresh } = useUnread();
  const { data, loading, error } = useApi(`/api/messages/announcements/${announcementId}`);
  const announcement = data?.announcement;
  useDocumentTitle(announcement?.title ?? 'Announcement');
  const back = `${messagesPath(user.role)}?tab=announcements`;

  useEffect(() => {
    if (announcement) refresh();
  }, [announcement, refresh]);

  if (loading && !data) return <FullPageLoader label="Loading announcement…" />;
  if (error && !data) {
    return (
      <EmptyState
        icon={LuMegaphone}
        title="Couldn’t open this announcement"
        action={
          <Link to={back} className="btn btn-primary">
            Back to announcements
          </Link>
        }
      >
        {error}
      </EmptyState>
    );
  }

  const a = announcement;
  const audience = a.class_name ?? (user.role === 'parent' ? `${a.school_name} (whole school)` : 'Whole school');

  return (
    <>
      <PageHeader
        back={{ to: back, label: 'Announcements' }}
        eyebrow={audience}
        title={a.title}
        description={
          <>
            {a.author_first_name ? `From ${a.author_first_name} ${a.author_last_name} (${SENDER_ROLES[a.author_role]})` : 'From the school'}{' '}
            · {formatDate(a.created_at)} at {formatTime(a.created_at)}
          </>
        }
      />
      <article className="el-panel el-panel__body el-announcement">
        <p className="el-announcement__body">{a.body}</p>
        {user.role !== 'parent' && (
          <p className="el-announcement__meta">
            <LuUsers aria-hidden="true" />{' '}
            {a.recipient_count ? `Sent to ${plural(a.recipient_count, 'parent')}` : 'No parents had accounts when this was sent'}
          </p>
        )}
      </article>
    </>
  );
};

export default Announcement;
