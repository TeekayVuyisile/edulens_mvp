import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { navigationFor } from '../../config/navigation';
import { useUnread } from '../../contexts/useUnread';
import { PARENT_TABS, parentPlace } from '../../lib/parentNav';
import { preloadParentPages } from '../../routes/parentPages';

const SPRING = { type: 'spring', stiffness: 520, damping: 38 };
const BADGE_POP = { type: 'spring', stiffness: 600, damping: 22 };

/**
 * Hides the bar while the parent scrolls down to read and brings it back as soon as
 * they scroll up, reach the end of the page, or move keyboard focus into it.
 */
const useHideOnScroll = () => {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    last.current = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - last.current;
        const nearTop = y < 80;
        const nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 24;
        if (nearTop || nearEnd || delta < -6) setHidden(false);
        else if (delta > 6) setHidden(true);
        last.current = y;
      });
    };
    // While typing, the on-screen keyboard would push the bar up over the text box,
    // so it steps aside until the field loses focus (as chat apps do).
    const typing = (el) => el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable="true"]');
    const onFocusIn = (e) => typing(e.target) && setHidden(true);
    const onFocusOut = (e) => typing(e.target) && !typing(e.relatedTarget) && setHidden(false);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return [hidden, setHidden];
};

/**
 * Fetches the code of the other parent screens once the first page has settled, so
 * tapping a tab or a child slides straight in instead of showing a loader.
 */
const usePrefetchParentPages = () => {
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(preloadParentPages);
    return () => cancel(handle);
  }, []);
};

/** Phone navigation for parents, like an app's bottom tabs. Hidden from the sidebar breakpoint up. */
const ParentTabBar = () => {
  usePrefetchParentPages();
  const { pathname } = useLocation();
  const { counts } = useUnread();
  const [hidden, setHidden] = useHideOnScroll();
  const items = navigationFor('parent').flatMap((section) => section.items);
  const badges = { messages: counts.conversations + counts.announcements };
  const activeTab = parentPlace(pathname).tab;

  // A new page always shows the bar again.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setHidden(false);
  }

  return (
    <nav
      className={`el-tabbar d-lg-none${hidden ? ' is-hidden' : ''}`}
      aria-label="Primary"
      onFocus={() => setHidden(false)}
    >
      {items.map(({ to, label, icon: Icon, badge }) => {
        const count = badge ? badges[badge] : 0;
        const active = PARENT_TABS.indexOf(to) === activeTab;
        return (
          <Link
            key={to}
            to={to}
            className={`el-tabbar__tab${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={count ? `${label}, ${count} unread` : undefined}
          >
            {active && <motion.span layoutId="parent-tab" className="el-tabbar__pill" transition={SPRING} />}
            <motion.span className="el-tabbar__icon" whileTap={{ scale: 0.86 }} transition={SPRING}>
              <Icon size={24} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    className="el-count-badge el-tabbar__badge"
                    aria-hidden="true"
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={BADGE_POP}
                  >
                    {count > 99 ? '99+' : count}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.span>
            <span className="el-tabbar__label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

export default ParentTabBar;
