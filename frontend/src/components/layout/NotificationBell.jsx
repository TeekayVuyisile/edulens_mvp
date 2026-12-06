import { useState } from 'react';
import { Dropdown, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { LuBell, LuCheckCheck, LuMegaphone, LuMessageCircle } from 'react-icons/lu';
import http, { errorMessage } from '../../lib/http';
import { timeAgo } from '../../lib/format';
import { messagesPath } from '../../lib/messaging';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';

const ICONS = { message: LuMessageCircle, announcement: LuMegaphone };

/** The top bar's bell: unread count, the latest notifications, and "mark all as read". */
const NotificationBell = () => {
  const { user } = useAuth();
  const { enabled, counts, refresh } = useUnread();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: false, items: null, error: null });

  if (!enabled) return null;
  const unread = counts.notifications;

  const load = async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await http.get('/api/notifications', { params: { limit: 8 } });
      setState({ loading: false, items: res.data.data.notifications, error: null });
    } catch (error) {
      setState({ loading: false, items: null, error: errorMessage(error) });
    }
  };

  const open = (notification) => {
    if (!notification.read_at) {
      http.post(`/api/notifications/${notification.notification_id}/read`).then(refresh, () => {});
    }
    if (notification.link) navigate(notification.link);
  };

  const markAll = async () => {
    await http.post('/api/notifications/read-all').catch(() => {});
    setState((s) => ({ ...s, items: s.items?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) }));
    refresh();
  };

  return (
    <Dropdown align="end" onToggle={(show) => show && load()}>
      <Dropdown.Toggle
        as="button"
        type="button"
        className="el-icon-btn el-bell"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      >
        <LuBell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span className="el-count-badge el-bell__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Dropdown.Toggle>

      <Dropdown.Menu className="el-dropdown el-notifications">
        <div className="el-notifications__head">
          <span className="fw-semibold">
            Notifications{unread > 0 && <span className="el-notifications__count">{unread} new</span>}
          </span>
          {unread > 0 && (
            <button type="button" className="btn btn-link btn-sm p-0 d-inline-flex align-items-center gap-1" onClick={markAll}>
              <LuCheckCheck aria-hidden="true" /> Mark all as read
            </button>
          )}
        </div>

        {state.loading && !state.items && (
          <div className="el-notifications__empty">
            <Spinner size="sm" aria-hidden="true" /> <span>Loading…</span>
          </div>
        )}
        {state.error && <div className="el-notifications__empty text-danger">{state.error}</div>}
        {state.items?.length === 0 && <div className="el-notifications__empty">You’re all caught up.</div>}

        {[
          { key: 'new', label: 'New', items: state.items?.filter((n) => !n.read_at) ?? [] },
          { key: 'earlier', label: 'Earlier', items: state.items?.filter((n) => n.read_at) ?? [] },
        ]
          .filter((group) => group.items.length)
          .map((group) => [
            <Dropdown.Header key={group.key} as="div" className="el-notifications__group">
              {group.label}
            </Dropdown.Header>,
            ...group.items.map((n) => {
          const Icon = ICONS[n.kind] ?? LuBell;
          return (
            <Dropdown.Item
              key={n.notification_id}
              as="button"
              type="button"
              onClick={() => open(n)}
              className={`el-notifications__item ${n.read_at ? '' : 'is-unread'}`}
            >
              <span className="el-notifications__icon" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="el-notifications__text">
                <span className="el-notifications__title">{n.title}</span>
                <span className="el-notifications__time">
                  {timeAgo(n.created_at)}
                  {!n.read_at && <span className="visually-hidden"> (unread)</span>}
                </span>
              </span>
              {!n.read_at && <span className="el-notifications__dot" aria-hidden="true" />}
            </Dropdown.Item>
          );
            }),
          ])}

        <Dropdown.Divider className="my-1" />
        <Dropdown.Item as={Link} to={messagesPath(user.role)} className="text-center small fw-semibold">
          Open all messages
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  );
};

export default NotificationBell;
