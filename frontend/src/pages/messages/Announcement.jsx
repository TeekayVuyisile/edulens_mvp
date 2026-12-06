import { useEffect } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { LuArrowLeft, LuMegaphone, LuUsers } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';
import { formatDate, formatTime, plural } from '../../lib/format';
import { messagesPath, SENDER_ROLES } from '../../lib/messaging';
import EmptyState from '../../components/ui/EmptyState';
import InfoButton from '../../components/ui/InfoButton';

/** The open announcement's pane. Opening it marks it read. */
const Announcement = () => {
  const { announcementId } = useParams();
  const { reloadList, listSearch = '?tab=announcements' } = useOutletContext() ?? {};
  const { user } = useAuth();
  const { refresh } = useUnread();
  const { data, loading, error } = useApi(`/api/messages/announcements/${announcementId}`);
  const announcement = data?.announcement;
  useDocumentTitle(announcement?.title ?? 'Announcement');
  const back = `${messagesPath(user.role)}${listSearch}`;

  useEffect(() => {
    if (!announcement) return;
    refresh();
    // It's read now: the list drops its unread dot.
    reloadList?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per announcement
  }, [announcement, refresh]);

  if (loading && !data) {
    return (
      <section className="el-panel" aria-busy="true" aria-label="Loading announcement">
        <div className="el-inbox__loading">
          {[0, 1, 2].map((i) => (
            <span key={i} className="el-skeleton" aria-hidden="true" />
          ))}
        </div>
      </section>
    );
  }
  if (error && !data) {
    return (
      <section className="el-panel">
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
      </section>
    );
  }

  const a = announcement;
  const isParent = user.role === 'parent';
  const audience = a.class_name ?? (isParent ? `${a.school_name} (whole school)` : 'Whole school');
  const from = a.author_first_name
    ? `From ${a.author_first_name} ${a.author_last_name} (${SENDER_ROLES[a.author_role]})`
    : 'From the school';
  const when = `${formatDate(a.created_at)} at ${formatTime(a.created_at)}`;

  return (
    <article className="el-panel el-announcement" aria-labelledby="announcement-title">
      <header className="el-pane-head">
        <Link to={back} className="el-icon-btn el-pane-head__back" aria-label="Back to announcements">
          <LuArrowLeft aria-hidden="true" />
        </Link>
        <span className="el-avatar el-avatar--accent" aria-hidden="true">
          <LuMegaphone size={18} />
        </span>
        <div className="el-pane-head__text">
          <p className="el-pane-head__eyebrow">{audience}</p>
          <h2 id="announcement-title" className="el-pane-head__title">
            {a.title}
          </h2>
          <p className="el-pane-head__subtitle">{isParent ? when : `${from} · ${when}`}</p>
        </div>
        {isParent && (
          <InfoButton label="Who sent this" title="Who sent this">
            <p>{from}.</p>
            <p className="mb-0">This is an announcement, so there is no reply box. Use Messages if you want to ask the teacher something.</p>
          </InfoButton>
        )}
      </header>
      <div className="el-panel__body">
        <p className="el-announcement__body">{a.body}</p>
        {!isParent && (
          <p className="el-announcement__meta">
            <LuUsers aria-hidden="true" />{' '}
            {a.recipient_count ? `Sent to ${plural(a.recipient_count, 'parent')}` : 'No parents had accounts when this was sent'}
          </p>
        )}
      </div>
    </article>
  );
};

export default Announcement;
