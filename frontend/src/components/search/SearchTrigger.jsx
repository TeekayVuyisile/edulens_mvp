import { useEffect, useState } from 'react';
import { LuSearch } from 'react-icons/lu';
import { PLACEHOLDERS } from '../../lib/search';
import SearchCommand from './SearchCommand';

const isMac = () => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

/**
 * The search box in the top bar (an icon on phones). It opens the Ctrl K search, which
 * Ctrl K (⌘K on a Mac) also opens from anywhere in the app.
 */
const SearchTrigger = ({ role }) => {
  const [show, setShow] = useState(false);
  const shortcut = isMac() ? '⌘K' : 'Ctrl K';

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShow((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        className="el-search-trigger d-none d-md-flex"
        onClick={() => setShow(true)}
        aria-label="Search"
        aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}
        aria-haspopup="dialog"
      >
        <LuSearch size={17} aria-hidden="true" />
        <span className="el-search-trigger__text">{PLACEHOLDERS[role] ?? 'Search…'}</span>
        <kbd className="el-kbd">{shortcut}</kbd>
      </button>
      <button
        type="button"
        className="el-icon-btn d-md-none"
        onClick={() => setShow(true)}
        aria-label="Search"
        aria-haspopup="dialog"
      >
        <LuSearch size={21} aria-hidden="true" />
      </button>
      <SearchCommand role={role} show={show} onHide={() => setShow(false)} />
    </>
  );
};

export default SearchTrigger;
