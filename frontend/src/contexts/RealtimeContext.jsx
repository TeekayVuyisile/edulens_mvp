import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tokenStore } from '../lib/http';
import { MESSAGING_ROLES } from '../lib/messaging';
import { createSocket } from '../lib/realtime';
import { useAuth } from './useAuth';
import { RealtimeContext } from './useRealtime';

/**
 * Holds the live connection for parents, teachers and school admins while they're
 * signed in (inside the app shell). Screens subscribe with useRealtimeEvent; when the
 * connection is down they fall back to polling, so nothing depends on it.
 */
export const RealtimeProvider = ({ children }) => {
  const { user } = useAuth();
  const enabled = MESSAGING_ROLES.includes(user?.role);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const handlers = useRef(new Map()); // event → Set of handlers

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = createSocket(tokenStore.get());
    socketRef.current = socket;
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onAny = (event, payload) => {
      for (const handler of handlers.current.get(event) ?? []) handler(payload);
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.onAny(onAny);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.offAny(onAny);
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
    // A different user (sign-out, then in as someone else) gets a new connection.
  }, [enabled, user?.user_id]);

  const emit = useCallback((event, payload) => {
    if (socketRef.current?.connected) socketRef.current.emit(event, payload);
  }, []);

  const subscribe = useCallback((event, handler) => {
    if (!handlers.current.has(event)) handlers.current.set(event, new Set());
    handlers.current.get(event).add(handler);
    return () => handlers.current.get(event)?.delete(handler);
  }, []);

  const value = useMemo(() => ({ connected: enabled && connected, emit, subscribe }), [enabled, connected, emit, subscribe]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
};
