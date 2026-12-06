import { useLayoutEffect, useState } from 'react';
import { Link, useLocation, useOutlet } from 'react-router-dom';
import { Offcanvas } from 'react-bootstrap';
import { AnimatePresence, motion } from 'framer-motion';
import { LuPanelLeftClose, LuPanelLeftOpen } from 'react-icons/lu';
import { useAuth } from '../../contexts/useAuth';
import { RealtimeProvider } from '../../contexts/RealtimeContext';
import { UnreadProvider } from '../../contexts/UnreadContext';
import { pageTransition, slideTransition } from '../../lib/motion';
import { directionBetween } from '../../lib/parentNav';
import { pageKey } from '../../lib/pageKey';
import BrandMark from '../ui/BrandMark';
import DemoBanner from './DemoBanner';
import SyncBar from '../offline/SyncBar';
import ParentTabBar from './ParentTabBar';
import SidebarAccount from './SidebarAccount';
import SidebarContext from './SidebarContext';
import SidebarNav from './SidebarNav';
import Topbar from './Topbar';

const COLLAPSE_KEY = 'edulens.sidebarCollapsed';

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === 'true';
  } catch {
    return false;
  }
};

/** Signed-in layout: sidebar (drawer on mobile), top bar, animated page area.
 * Parents on a phone get a bottom tab bar instead of the menu button. */
const AppShell = () => {
  const { user } = useAuth();
  const location = useLocation();
  const outlet = useOutlet();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, String(!value));
      } catch {
        // Preference just won't persist.
      }
      return !value;
    });
  };

  const parent = user.role === 'parent';

  // Which way the parent's page slides: remembered per path change (updating state
  // while rendering is React's pattern for values derived from the previous render).
  // Tabs of one split page share a key (lib/pageKey.js): no transition between them.
  const key = pageKey(location.pathname);
  const [route, setRoute] = useState({ path: key, direction: 0 });
  if (route.path !== key) {
    setRoute({ path: key, direction: parent ? directionBetween(route.path, key) : 0 });
  }
  const transition = parent ? slideTransition : pageTransition;

  // A new page starts at the top (before it is painted, so it never flashes mid-page).
  useLayoutEffect(() => {
    window.scrollTo?.(0, 0);
  }, [key]);

  return (
    <RealtimeProvider>
    <UnreadProvider>
      <div className={`el-shell${collapsed ? ' is-collapsed' : ''}${parent ? ' el-shell--tabbar' : ''}`}>
        <a href="#main-content" className="el-skip-link">
          Skip to content
        </a>

        <aside className="el-sidebar d-none d-lg-flex">
          <div className="el-sidebar__top">
            <Link to="/dashboard" className="el-sidebar__brand">
              <BrandMark size={32} withWordmark={!collapsed} inverted />
            </Link>
            <button
              type="button"
              className="el-sidebar__collapse"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <LuPanelLeftOpen size={18} /> : <LuPanelLeftClose size={18} />}
            </button>
          </div>
          {!collapsed && <SidebarContext user={user} />}
          <SidebarNav role={user.role} collapsed={collapsed} layoutId="sidebar-active-desktop" />
          <SidebarAccount user={user} collapsed={collapsed} />
        </aside>

        <Offcanvas show={menuOpen} onHide={() => setMenuOpen(false)} className="el-drawer" aria-label="Navigation">
          <Offcanvas.Header closeButton closeLabel="Close navigation menu" closeVariant="white">
            <BrandMark size={32} withWordmark inverted />
          </Offcanvas.Header>
          <SidebarContext user={user} />
          <Offcanvas.Body className="pt-0">
            <SidebarNav role={user.role} layoutId="sidebar-active-drawer" onNavigate={() => setMenuOpen(false)} />
          </Offcanvas.Body>
        </Offcanvas>

        <div className="el-main">
          <Topbar onOpenMenu={() => setMenuOpen(true)} showMenu={!parent} />
          <DemoBanner />
          <SyncBar />
          <main id="main-content" className="el-content" tabIndex={-1}>
            {/*
              "popLayout": the new page mounts at once while the old one fades out on top of
              it. ("wait" made the new page wait for the old one's exit to report complete,
              and when framer-motion lost that report, navigation hung on an invisible page.)
            */}
            <AnimatePresence mode="popLayout" initial={false} custom={route.direction}>
              <motion.div key={key} custom={route.direction} {...transition}>
                {outlet}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
        {parent && <ParentTabBar />}
      </div>
    </UnreadProvider>
    </RealtimeProvider>
  );
};

export default AppShell;
