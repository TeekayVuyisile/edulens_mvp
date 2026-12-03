// Where a parent is in the app, as a phone app would see it: which bottom tab, and how
// deep inside it. Used by the tab bar (which tab is active) and by the page transition
// (which way to slide).

/** The tabs in the order they appear in the bottom bar. */
export const PARENT_TABS = ['/dashboard', '/parent/messages', '/parent/privacy'];

/** { tab, depth }: tab is an index into PARENT_TABS, or -1 for pages outside them (e.g. profile). */
export const parentPlace = (pathname) => {
  const parts = pathname.split('/').filter(Boolean);
  if (pathname === '/dashboard') return { tab: 0, depth: 0 };
  // /parent/children/:id is one level in, /games two, /games/:game three.
  if (parts[0] === 'parent' && parts[1] === 'children') return { tab: 0, depth: parts.length - 2 };
  if (parts[0] === 'parent' && (parts[1] === 'messages' || parts[1] === 'announcements')) {
    return { tab: 1, depth: pathname === '/parent/messages' ? 0 : 1 };
  }
  if (pathname === '/parent/privacy') return { tab: 2, depth: 0 };
  return { tab: -1, depth: 0 };
};

/** 1 to slide forward (a tab to the right, or deeper), -1 back, 0 to just fade. */
export const directionBetween = (from, to) => {
  const a = parentPlace(from);
  const b = parentPlace(to);
  if (a.tab === -1 || b.tab === -1) return 0;
  if (a.tab === b.tab) return Math.sign(b.depth - a.depth);
  return Math.sign(b.tab - a.tab);
};
