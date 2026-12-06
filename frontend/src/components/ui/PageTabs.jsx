import { useEffect, useId, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';

/**
 * Underline tabs where every tab is its own page (its own address), so the back button,
 * dashboard links and notifications open exactly that part. Use it to split a long page
 * into sections: tabs = [{ to, label, count?, end? }]. `end` matches the path exactly
 * (for the first tab when it is the parent route).
 */
const PageTabs = ({ tabs, label }) => {
  const layoutId = useId();
  const ref = useRef(null);
  const { pathname } = useLocation();
  // On a phone the row scrolls sideways: keep the open tab in view.
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);
  return (
    <nav className="el-page-tabs" aria-label={label} ref={ref}>
      <ul className="el-page-tabs__list">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink to={tab.to} end={tab.end} replace={tab.replace} className={({ isActive }) => `el-page-tabs__tab${isActive ? ' is-active' : ''}`}>
              {({ isActive }) => (
                <>
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="el-page-tabs__count tabular-nums">
                      <span className="visually-hidden">, </span>
                      {tab.count}
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId={layoutId}
                      className="el-page-tabs__line"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                    />
                  )}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default PageTabs;
