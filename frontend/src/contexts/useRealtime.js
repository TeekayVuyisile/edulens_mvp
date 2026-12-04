import { createContext, useContext, useEffect, useRef } from 'react';

export const RealtimeContext = createContext({
  connected: false,
  emit: () => {},
  subscribe: () => () => {},
});

/** { connected, emit(event, payload), subscribe(event, handler) → unsubscribe } */
export const useRealtime = () => useContext(RealtimeContext);

/**
 * Runs `handler(payload)` for each live `event` while the component is mounted.
 * The latest handler is always used, so it may read fresh state without re-subscribing.
 */
export const useRealtimeEvent = (event, handler) => {
  const { subscribe } = useRealtime();
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => subscribe(event, (payload) => latest.current(payload)), [subscribe, event]);
};
