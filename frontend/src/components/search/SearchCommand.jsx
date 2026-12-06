import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import {
  LuArrowRight,
  LuBuilding2,
  LuClipboardList,
  LuCornerDownLeft,
  LuHeart,
  LuSchool,
  LuSearch,
  LuUser,
  LuUserRound,
  LuUserRoundCog,
} from 'react-icons/lu';
import { navigationFor } from '../../config/navigation';
import { useApi, useDebouncedValue } from '../../hooks/useApi';
import { MIN_QUERY, PLACEHOLDERS } from '../../lib/search';

const GROUP_ICONS = {
  learners: LuUserRound,
  children: LuHeart,
  classes: LuSchool,
  assessments: LuClipboardList,
  teachers: LuUserRoundCog,
  schools: LuBuilding2,
  users: LuUserRoundCog,
};

/** The role's own pages, so "rep" → Reports and "year" → Year end work without the mouse. */
const pagesFor = (role) => [
  ...navigationFor(role).flatMap((section) => section.items.map(({ to, label, icon }) => ({ to, label, icon }))),
  { to: '/profile', label: 'My profile', icon: LuUser },
];

/**
 * The Ctrl K search: one box for learners, classes, assessments, teachers or schools
 * (whatever the role may open; GET /api/search) and the role's pages. Arrow keys move,
 * Enter opens, Escape closes.
 */
const SearchCommand = ({ role, show, onHide }) => {
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef(null);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const q = useDebouncedValue(text.trim(), 200);
  const searching = q.length >= MIN_QUERY;
  const { data, loading, error } = useApi(show && searching ? '/api/search' : null, { q });

  // Opening again starts fresh.
  const [wasShown, setWasShown] = useState(show);
  if (wasShown !== show) {
    setWasShown(show);
    if (show) {
      setText('');
      setActive(0);
    }
  }

  const groups = useMemo(() => {
    const term = text.trim().toLowerCase();
    const pages = pagesFor(role).filter((p) => !term || p.label.toLowerCase().includes(term));
    const found = searching && data?.q === q ? data.groups : [];
    const pageGroup = pages.length
      ? [{ type: 'pages', label: term ? 'Pages' : 'Go to', items: pages.map((p) => ({ id: p.to, title: p.label, link: p.to, icon: p.icon })) }]
      : [];
    return [...found, ...pageGroup];
  }, [role, text, searching, data, q]);

  const options = groups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.type })));
  const current = Math.min(active, Math.max(options.length - 1, 0));
  const optionId = (index) => `${listId}-option-${index}`;

  const open = (option) => {
    if (!option) return;
    onHide();
    navigate(option.link);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!options.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + options.length) % options.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      open(options[current]);
    }
  };

  // Keep the highlighted result in view while moving with the keyboard.
  useEffect(() => {
    document.getElementById(optionId(current))?.scrollIntoView?.({ block: 'nearest' });
  });

  const typing = text.trim().length > 0 && text.trim().length < MIN_QUERY;
  const waiting = searching && (loading || data?.q !== q || text.trim() !== q);
  let status = '';
  if (typing) status = `Type at least ${MIN_QUERY} letters to search.`;
  else if (error) status = error;
  else if (waiting) status = 'Searching…';
  else if (searching) status = options.length ? `${options.length} ${options.length === 1 ? 'result' : 'results'}` : `No matches for “${q}”.`;

  let index = -1;
  return (
    <Modal
      show={show}
      onHide={onHide}
      onEntered={() => inputRef.current?.focus()}
      className="el-cmdk"
      dialogClassName="el-cmdk__dialog"
      aria-label="Search"
    >
      <div className="el-cmdk__field">
        <LuSearch className="el-cmdk__field-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          autoFocus
          type="text"
          className="el-cmdk__input"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={PLACEHOLDERS[role] ?? 'Search…'}
          role="combobox"
          aria-label="Search"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={options.length ? optionId(current) : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
        />
        <kbd className="el-kbd d-none d-sm-inline-flex">Esc</kbd>
      </div>

      <div className="el-cmdk__body">
        <div id={listId} role="listbox" aria-label="Search results" className="el-cmdk__list">
          {groups.map((group) => {
            const headingId = `${listId}-${group.type}`;
            const GroupIcon = GROUP_ICONS[group.type];
            return (
              <div key={group.type} role="group" aria-labelledby={headingId} className="el-cmdk__group">
                <div id={headingId} className="el-cmdk__heading" role="presentation">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  index += 1;
                  const i = index;
                  const Icon = item.icon ?? GroupIcon ?? LuArrowRight;
                  const selected = i === current;
                  return (
                    <div
                      key={`${group.type}-${item.id}`}
                      id={optionId(i)}
                      role="option"
                      aria-selected={selected}
                      className={`el-cmdk__option${selected ? ' is-active' : ''}`}
                      onMouseMove={() => !selected && setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => open(item)}
                    >
                      <span className="el-cmdk__option-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="el-cmdk__option-text">
                        <span className="el-cmdk__option-title">{item.title}</span>
                        {item.subtitle && <span className="el-cmdk__option-subtitle">{item.subtitle}</span>}
                      </span>
                      {selected && <LuCornerDownLeft className="el-cmdk__option-enter" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className={`el-cmdk__status${(status && !options.length) || typing || error ? ' is-shown' : ''}`} role="status" aria-live="polite">
          {status}
        </p>
      </div>

      <div className="el-cmdk__footer" aria-hidden="true">
        <span>
          <kbd className="el-kbd">↑</kbd>
          <kbd className="el-kbd">↓</kbd> to move
        </span>
        <span>
          <kbd className="el-kbd">Enter</kbd> to open
        </span>
        <span>
          <kbd className="el-kbd">Esc</kbd> to close
        </span>
      </div>
    </Modal>
  );
};

export default SearchCommand;
