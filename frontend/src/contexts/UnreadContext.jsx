import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import http from '../lib/http';
import { MESSAGING_ROLES } from '../lib/messaging';
import { useAuth } from './useAuth';
import { useRealtime, useRealtimeEvent } from './useRealtime';
import { UnreadContext } from './useUnread';

// Unread counts update the moment something arrives over the live connection
// (RealtimeContext). Polling stays as a backup: every 30 seconds while the connection
// is down (the free API sleeps), every 2 minutes while it's up, and on window focus.
export const POLL_MS = 30000;
export const LIVE_POLL_MS = 120000;

const EMPTY = { conversations: 0, announcements: 0, notifications: 0 };

export const UnreadProvider = ({ children }) => {
  const { user } = useAuth();
  const { connected, emit } = useRealtime();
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

  // Several events can arrive together (a message and its notification); refresh once.
  const soon = useRef(null);
  const refreshSoon = useCallback(() => {
    clearTimeout(soon.current);
    soon.current = setTimeout(refresh, 250);
  }, [refresh]);
  useEffect(() => () => clearTimeout(soon.current), []);

  useRealtimeEvent('message:new', ({ conversation_id: conversationId, message }) => {
    // Tell the sender it reached this app (the "delivered" tick).
    if (message?.sender_id !== user?.user_id) emit('delivered', { conversation_id: conversationId });
    refreshSoon();
  });
  useRealtimeEvent('message:updated', refreshSoon);
  useRealtimeEvent('announcement:new', refreshSoon);
  useRealtimeEvent('unread', refreshSoon);

  useEffect(() => {
    if (!enabled) return undefined;
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') refresh();
    }, connected ? LIVE_POLL_MS : POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled, refresh, connected]);

  const value = useMemo(() => ({ enabled, counts: enabled ? counts : EMPTY, refresh }), [enabled, counts, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
};
