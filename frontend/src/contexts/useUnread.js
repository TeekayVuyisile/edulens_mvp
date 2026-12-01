import { createContext, useContext } from 'react';

export const UnreadContext = createContext({
  enabled: false,
  counts: { conversations: 0, announcements: 0, notifications: 0 },
  refresh: () => {},
});

/** Unread conversations, announcements and notifications for the signed-in user. */
export const useUnread = () => useContext(UnreadContext);
