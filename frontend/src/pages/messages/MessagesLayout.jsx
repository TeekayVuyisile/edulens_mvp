import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Link, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuMegaphone, LuMessageCirclePlus, LuMessagesSquare, LuSquarePen } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useRealtimeEvent } from '../../contexts/useRealtime';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';
import { initials, timeAgo } from '../../lib/format';
import { announcementPath, messagesPath } from '../../lib/messaging';
import PageHeader from '../../components/ui/PageHeader';
import FilterTabs from '../../components/ui/FilterTabs';
import EmptyState from '../../components/ui/EmptyState';
import InfoButton from '../../components/ui/InfoButton';
import Pagination from '../../components/ui/Pagination';
import NewMessageModal from '../../components/messages/NewMessageModal';
import NewAnnouncementModal from '../../components/messages/NewAnnouncementModal';

const DESCRIPTIONS = {
  teacher: 'Conversations with the parents of learners in your classes, and announcements to your classes.',
  school_admin: 'Every conversation between parents and the school, and announcements to classes or the whole school.',
};

/** One row of the conversation list, worded for whoever is reading it. */
const ConversationRow = ({ conversation: c, role, search, open }) => {
  const isParent = role === 'parent';
  const title = isParent ? `About ${c.learner_first_name}` : `${c.guardian_first_name} ${c.guardian_last_name}`;
  const context = isParent
    ? [c.class_name, c.school_name].filter(Boolean).join(' · ')
    : `About ${c.learner_first_name} ${c.learner_last_name}${c.class_name ? ` · ${c.class_name}` : ''}`;
  const who = c.last_message_mine ? 'You' : c.last_sender_first_name;
  const unread = c.unread_count > 0;

  return (
    <li>
      <Link
        to={`${messagesPath(role, c.conversation_id)}${search}`}
        className={`el-inbox__row ${unread ? 'is-unread' : ''} ${open ? 'is-open' : ''}`}
        aria-current={open ? 'page' : undefined}
      >
        <span className="el-avatar el-avatar--soft" aria-hidden="true">
          {isParent ? initials(c.learner_first_name, c.learner_last_name) : initials(c.guardian_first_name, c.guardian_last_name)}
        </span>
        <span className="el-inbox__main">
          <span className="el-inbox__title">{title}</span>
          <span className="el-inbox__context">{context}</span>
          {(c.last_message || c.last_message_deleted) && (
            <span className="el-inbox__preview">
              {who && `${who}: `}
              {c.last_message_deleted ? <em>This message was deleted</em> : c.last_message}
            </span>
          )}
        </span>
        <span className="el-inbox__meta">
          <span className="el-inbox__time">{timeAgo(c.last_message_at)}</span>
          {unread && (
            <span className="el-count-badge">
              {c.unread_count}
              <span className="visually-hidden"> unread</span>
            </span>
          )}
        </span>
      </Link>
    </li>
  );
};

const AnnouncementRow = ({ announcement: a, role, search, open }) => (
  <li>
    <Link
      to={`${announcementPath(role, a.announcement_id)}${search}`}
      className={`el-inbox__row ${a.is_read ? '' : 'is-unread'} ${open ? 'is-open' : ''}`}
      aria-current={open ? 'page' : undefined}
    >
      <span className="el-avatar el-avatar--accent" aria-hidden="true">
        <LuMegaphone size={18} />
      </span>
      <span className="el-inbox__main">
        <span className="el-inbox__title">{a.title}</span>
        <span className="el-inbox__context">
          {a.class_name ?? `Whole school${role === 'parent' ? ` · ${a.school_name}` : ''}`}
          {a.author_first_name && ` · ${a.author_first_name} ${a.author_last_name}`}
        </span>
        <span className="el-inbox__preview">{a.body}</span>
      </span>
      <span className="el-inbox__meta">
        <span className="el-inbox__time">{timeAgo(a.created_at)}</span>
        {!a.is_read && (
          <span className="el-count-badge el-count-badge--dot">
            <span className="visually-hidden">Unread</span>
          </span>
        )}
      </span>
    </Link>
  </li>
);

/**
 * Messages in two panes: the list (conversations or announcements) on the left, the open
 * conversation or announcement on the right (the child route). On a phone one pane shows
 * at a time: the list at /messages, the conversation once one is open.
 */
const MessagesLayout = () => {
  useDocumentTitle('Messages');
  const { user } = useAuth();
  const role = user.role;
  const staff = role !== 'parent';
  const navigate = useNavigate();
  const { conversationId, announcementId } = useParams();
  const open = Boolean(conversationId || announcementId);
  const { counts, refresh } = useUnread();
  const [params, setParams] = useSearchParams();
  const tab = announcementId || params.get('tab') === 'announcements' ? 'announcements' : 'conversations';
  const unreadOnly = params.get('unread') === 'true';
  const page = Number(params.get('page')) || 1;
  const [dialog, setDialog] = useState(null);
  // On a desktop both panes fill the space left under the page header, so the reply box is
  // in view without scrolling the page: the panes' top is measured into --el-messages-top.
  const panes = useRef(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = panes.current;
      if (el) el.style.setProperty('--el-messages-top', `${Math.max(0, el.getBoundingClientRect().top + window.scrollY)}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open]);

  // Switching lists goes back to /messages (nothing open), keeping the other filters.
  const setParam = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === false || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    if ('tab' in changes && announcementId) {
      navigate({ pathname: messagesPath(role), search: next.toString() ? `?${next}` : '' }, { replace: true });
    } else setParams(next, { replace: true });
  };
  // Rows keep the list's filters (and say which list) in their links.
  const rowParams = new URLSearchParams(params);
  if (tab === 'announcements') rowParams.set('tab', 'announcements');
  const rowSearch = rowParams.toString() ? `?${rowParams}` : '';

  const conversations = useApi(tab === 'conversations' ? '/api/messages/conversations' : null, {
    page,
    limit: 20,
    ...(unreadOnly && { unread: 'true' }),
  });
  const announcements = useApi(tab === 'announcements' ? '/api/messages/announcements' : null, { page, limit: 20 });
  const query = tab === 'conversations' ? conversations : announcements;
  // New messages, edits and announcements update the list as they happen.
  const reloadList = () => query.reload();
  useRealtimeEvent('message:new', reloadList);
  useRealtimeEvent('message:updated', reloadList);
  useRealtimeEvent('announcement:new', reloadList);
  const items = query.data?.[tab];

  const actions = (
    <>
      {staff && (
        <Button variant="light" onClick={() => setDialog('announcement')} className="d-inline-flex align-items-center gap-2">
          <LuMegaphone aria-hidden="true" /> New announcement
        </Button>
      )}
      <Button onClick={() => setDialog('message')} className="d-inline-flex align-items-center gap-2">
        <LuSquarePen aria-hidden="true" /> New message
      </Button>
    </>
  );

  const body = (
    <>
      <div className="el-messages__header">
        <PageHeader
          title="Messages"
          description={staff ? DESCRIPTIONS[role] : undefined}
          info={
            !staff && (
              <InfoButton label="About messages" title="Messages">
                <p>Write to your children’s teachers here. They reply in the same conversation.</p>
                <p className="mb-0">Announcements are notes from the teacher or the school. You don’t reply to those.</p>
              </InfoButton>
            )
          }
          actions={actions}
        />
      </div>

      <div className={`el-messages${open ? ' is-open' : ''}`} ref={panes}>
        <section className="el-panel el-messages__list" aria-label={tab === 'conversations' ? 'Conversations' : 'Announcements'}>
          <div className="el-toolbar">
            <FilterTabs
              variant="underline"
              label="Show"
              value={tab}
              onChange={(value) => setParam({ tab: value === 'conversations' ? null : value, page: null, unread: null })}
              options={[
                { value: 'conversations', label: 'Conversations', count: counts.conversations || undefined },
                { value: 'announcements', label: 'Announcements', count: counts.announcements || undefined },
              ]}
            />
            {tab === 'conversations' && (
              <Form.Check
                type="switch"
                id="unread-only"
                label="Unread only"
                checked={unreadOnly}
                onChange={(e) => setParam({ unread: e.target.checked, page: null })}
              />
            )}
          </div>
          <div className="el-messages__scroll">
            {query.loading && !items ? (
              <div className="el-inbox__loading" aria-busy="true">
                <span className="visually-hidden">Loading…</span>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="el-skeleton" aria-hidden="true" />
                ))}
              </div>
            ) : query.error && !items ? (
              <EmptyState icon={LuMessagesSquare} title="Couldn’t load your messages" action={<Button onClick={query.reload}>Try again</Button>}>
                {query.error}
              </EmptyState>
            ) : items?.length === 0 ? (
              tab === 'conversations' ? (
                <EmptyState
                  icon={LuMessageCirclePlus}
                  title={unreadOnly ? 'No unread conversations' : 'No conversations yet'}
                  action={!unreadOnly && <Button onClick={() => setDialog('message')}>Write a message</Button>}
                >
                  {unreadOnly
                    ? 'You’ve read everything.'
                    : role === 'parent'
                      ? 'Tap New message to write to a teacher.'
                      : 'Conversations with parents appear here, whether you or the parent starts them.'}
                </EmptyState>
              ) : (
                <EmptyState icon={LuMegaphone} title="No announcements yet">
                  {staff
                    ? 'Write to all the parents of a class at once, for example about outings or reading books.'
                    : 'Notes from your children’s teachers and school appear here.'}
                </EmptyState>
              )
            ) : (
              <ul className="el-inbox list-unstyled m-0">
                {tab === 'conversations'
                  ? items.map((c) => (
                      <ConversationRow key={c.conversation_id} conversation={c} role={role} search={rowSearch} open={c.conversation_id === conversationId} />
                    ))
                  : items.map((a) => (
                      <AnnouncementRow key={a.announcement_id} announcement={a} role={role} search={rowSearch} open={a.announcement_id === announcementId} />
                    ))}
              </ul>
            )}
          </div>
          {query.data?.pagination && (
            <Pagination
              page={page}
              limit={query.data.pagination.limit}
              total={query.data.pagination.total}
              onChange={(next) => setParam({ page: next === 1 ? null : next })}
              noun={tab}
            />
          )}
        </section>

        <div className="el-messages__pane">
          <Outlet context={{ reloadList, listSearch: rowSearch }} />
        </div>
      </div>

      {dialog === 'message' && (
        <NewMessageModal
          onClose={() => setDialog(null)}
          onSent={(conversation) => {
            setDialog(null);
            refresh();
            reloadList();
            navigate(messagesPath(role, conversation.conversation_id));
          }}
        />
      )}
      {dialog === 'announcement' && (
        <NewAnnouncementModal
          onClose={() => setDialog(null)}
          onSent={(announcement, message) => {
            setDialog(null);
            toast.success(message);
            navigate(`${announcementPath(role, announcement.announcement_id)}?tab=announcements`);
          }}
        />
      )}
    </>
  );

  return role === 'parent' ? <div className="el-parent">{body}</div> : body;
};

export default MessagesLayout;
