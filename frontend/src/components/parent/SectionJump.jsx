import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const SPRING = { type: 'spring', stiffness: 500, damping: 40 };

/**
 * A sticky row of chips for a long page: tap one to glide to that section; the chip
 * of the section being read is highlighted as you scroll. `items` are
 * { id, label }, where id is the section heading's id. Sections that aren't on the
 * page (no data yet, or none to show) get no chip.
 */
const SectionJump = ({ items, label = 'Jump to' }) => {
  const [present, setPresent] = useState([]);
  const [active, setActive] = useState(null);
  const barRef = useRef(null);

  // Which sections exist; panels load their own data, so look again when the page changes.
  useEffect(() => {
    const main = document.getElementById('main-content') ?? document.body;
    let frame = 0;
    const collect = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const ids = items.map((i) => i.id).filter((id) => document.getElementById(id));
        setPresent((prev) => (prev.join() === ids.join() ? prev : ids));
      });
    };
    collect();
    const observer = new MutationObserver(collect);
    observer.observe(main, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items]);

  // The section being read: the last one whose top has passed a line a third of the way down.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = window.innerHeight / 3;
        let current = present[0] ?? null;
        for (const id of present) {
          const section = document.getElementById(id)?.closest('section');
          if (section && section.getBoundingClientRect().top <= line) current = id;
        }
        setActive(current);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [present]);

  // Keep the active chip in view inside the bar (sideways only, never moving the page).
  useEffect(() => {
    const bar = barRef.current;
    const chip = bar?.querySelector(`[data-target="${active}"]`);
    if (!bar || !chip) return;
    const left = chip.offsetLeft - (bar.clientWidth - chip.offsetWidth) / 2;
    bar.scrollTo?.({ left, behavior: 'smooth' });
  }, [active]);

  const visible = items.filter((i) => present.includes(i.id));
  if (visible.length < 2) return null;

  const go = (id) => {
    const target = document.getElementById(id)?.closest('section') ?? document.getElementById(id);
    if (!target) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setActive(id);
    // Move keyboard and screen-reader focus to the section's heading.
    const heading = document.getElementById(id);
    if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading?.focus?.({ preventScroll: true });
  };

  return (
    <nav className="el-jump" aria-label={label}>
      <div className="el-jump__track" ref={barRef}>
        {visible.map((item) => {
          const on = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              data-target={item.id}
              className={`el-jump__chip${on ? ' is-active' : ''}`}
              aria-current={on ? 'true' : undefined}
              onClick={() => go(item.id)}
            >
              {on && <motion.span layoutId="el-jump-pill" className="el-jump__pill" transition={SPRING} />}
              <span className="el-jump__label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default SectionJump;
