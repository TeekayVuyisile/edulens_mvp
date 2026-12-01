import { useCallback, useEffect, useMemo, useState } from 'react';
import http from '../lib/http';
import { MESSAGING_ROLES } from '../lib/messaging';
import { useAuth } from './useAuth';
import { UnreadContext } from './useUnread';

// The free API sleeps and can't push, so the app asks for unread counts every
// 30 seconds while the tab is visible, whenever the window gets focus, and
// after anything that changes them (refresh()).
export const POLL_MS = 30000;

const EMPTY = { conversations: 0, announcements: 0, notifications: 0 };

export const UnreadProvider = ({ children }) => {
  const { user } = useAuth();
  const enabled = MESSAGING_ROLES.includes(user?.role);
  const [counts, setCounts] = useState(EMPTY);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const res = await http.get('/api/messages/unread');
      setCounts({ ...EMPTY, ...res.data.data });
    } catch {
      // Keep the last counts; the next poll tries again.
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') refresh();
    }, POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled, refresh]);

  const value = useMemo(() => ({ enabled, counts: enabled ? counts : EMPTY, refresh }), [enabled, counts, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
};
