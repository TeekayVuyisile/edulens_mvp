import { Fragment, useEffect, useRef, useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { LuCheck, LuCheckCheck, LuCopy, LuHand, LuHistory, LuPencil, LuReply, LuTrash2 } from 'react-icons/lu';
import { formatDay, formatTime } from '../../lib/format';
import { SENDER_ROLES } from '../../lib/messaging';
import RowActions from '../ui/RowActions';

// A conversation's messages, newest at the bottom (M3, docs/messaging.md): ticks on your
// own messages, "Edited", reply quotes that jump to the original, and Reply / Copy /
// Edit / Delete (and, for school admins, earlier versions). On a phone the actions open
// from a long press as a sheet, a swipe to the right replies, and a one-time tip says so;
// elsewhere they're in the "⋯" button beside each message.

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 10;
const SWIPE_REPLY_PX = 56;
const SWIPE_MAX_PX = 72;

const TICKS = {
  sent: { icon: LuCheck, label: 'Sent' },
  delivered: { icon: LuCheckCheck, label: 'Delivered' },
  seen: { icon: LuCheckCheck, label: 'Seen' },
};

/** ✓ sent, ✓✓ delivered, blue ✓✓ seen, with the word for screen readers and on hover. */
const Ticks = ({ status, audience }) => {
  const tick = TICKS[status] ?? TICKS.sent;
  const title = status === 'seen' ? `Seen by ${audience}` : status === 'delivered' ? `Delivered to ${audience}` : 'Sent';
  return (
    <span className={`el-ticks is-${status}`} title={title}>
      <tick.icon aria-hidden="true" />
      <span className="visually-hidden">{title}</span>
    </span>
  );
};

const senderName = (m) => (m.sender_first_name ? `${m.sender_first_name} ${m.sender_last_name}` : 'Former user');

/** The message a reply answers: who wrote it and its first words; tap to see it in the thread. */
const ReplyQuote = ({ quote, me, onJump }) => (
  <button type="button" className="el-reply-quote" onClick={() => onJump(quote.message_id)}>
    <span className="el-reply-quote__who">{quote.sender_id === me ? 'You' : `${quote.sender_first_name} ${quote.sender_last_name}`}</span>
    <span className="el-reply-quote__text">{quote.deleted ? <em>This message was deleted</em> : quote.body}</span>
    <span className="visually-hidden"> (go to this message)</span>
  </button>
);

/**
 * The actions for one message, as a list both the menu and the sheet use.
 * `can`: { reply, edit, history } for this conversation; handlers: onReply, onEdit, onDelete, onHistory, onCopy.
 */
const actionsFor = (m, { me, can, handlers }) => {
  if (m.deleted) return [];
  const mine = m.sender_id === me;
  const items = [];
  if (can.reply) items.push({ key: 'reply', label: 'Reply', icon: LuReply, onClick: () => handlers.onReply(m) });
  items.push({ key: 'copy', label: 'Copy text', icon: LuCopy, onClick: () => handlers.onCopy(m) });
  if (mine && can.reply) items.push({ key: 'edit', label: 'Edit', icon: LuPencil, onClick: () => handlers.onEdit(m) });
  if (can.history && m.edited_at) items.push({ key: 'history', label: 'Earlier versions', icon: LuHistory, onClick: () => handlers.onHistory(m) });
  if (mine) {
    const seen = m.status === 'seen';
    items.push({
      key: 'delete',
      label: seen ? 'Delete (already seen)' : 'Delete',
      icon: LuTrash2,
      danger: true,
      disabled: seen,
      onClick: () => handlers.onDelete(m),
    });
  }
  return items;
};

/**
 * Lifting the finger after a long press makes the phone "click" whatever is under it,
 * which by then is the sheet that just opened. Swallow that one click.
 */
const swallowNextClick = () => {
  const block = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  document.addEventListener('click', block, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', block, { capture: true }), 700);
};

/**
 * Finger gestures on a message (not a mouse), like a phone app:
 *   a steady press opens `onLongPress`;
 *   dragging right (more sideways than up or down) pulls the bubble along, and letting go
 *   past SWIPE_REPLY_PX calls `onSwipe` (reply). Up-and-down movement is left to scrolling
 *   (`touch-action: pan-y` on the bubble).
 * Returns the pointer handlers and `offset` (how far the bubble is pulled, in px).
 */
const useTouchGestures = ({ onLongPress, onSwipe }) => {
  const timer = useRef(null);
  const start = useRef(null);
  const swiping = useRef(false);
  const [offset, setOffset] = useState(0);
  const cancelPress = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  const reset = () => {
    cancelPress();
    start.current = null;
    swiping.current = false;
    setOffset(0);
  };
  useEffect(() => cancelPress, []);
  return {
    offset,
    handlers: {
      onPointerDown: (e) => {
        if (e.pointerType === 'mouse') return;
        start.current = { x: e.clientX, y: e.clientY, armed: false };
        swiping.current = false;
        cancelPress();
        timer.current = setTimeout(() => {
          timer.current = null;
          navigator.vibrate?.(10);
          swallowNextClick();
          onLongPress();
        }, LONG_PRESS_MS);
      },
      onPointerMove: (e) => {
        if (!start.current) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) cancelPress();
        if (!swiping.current) {
          if (!onSwipe || dx <= MOVE_TOLERANCE_PX || dx < Math.abs(dy) * 1.5) return;
          swiping.current = true;
        }
        // Follows the finger, then resists past the reply point.
        const pulled = Math.max(0, dx);
        const next = pulled <= SWIPE_REPLY_PX ? pulled : SWIPE_REPLY_PX + (pulled - SWIPE_REPLY_PX) * 0.25;
        const armed = next >= SWIPE_REPLY_PX;
        if (armed && !start.current.armed) navigator.vibrate?.(10);
        start.current.armed = armed;
        setOffset(Math.min(next, SWIPE_MAX_PX));
      },
      onPointerUp: () => {
        const replied = swiping.current && start.current?.armed;
        reset();
        // No click follows a finger that moved, so (unlike a long press) nothing to swallow.
        if (replied) onSwipe();
      },
      onPointerCancel: reset,
      // The phone's own long-press menu (copy, share…) would cover ours.
      onContextMenu: (e) => {
        if (e.nativeEvent?.pointerType !== 'mouse') e.preventDefault();
      },
    },
  };
};

const TIP_KEY = 'edulens:message-tip-seen';
const isTouchScreen = () => window.matchMedia?.('(hover: none)').matches ?? false;
const tipSeen = () => {
  try {
    return localStorage.getItem(TIP_KEY) === '1';
  } catch {
    return true;
  }
};
const rememberTip = () => {
  try {
    localStorage.setItem(TIP_KEY, '1');
  } catch {
    // Private browsing: the tip may come back next time, which is harmless.
  }
};

/** Shown once per device on touch screens, where the actions have no visible button. */
const GestureTip = ({ canReply, onDismiss }) => (
  <div className="el-gesture-tip" role="note">
    <LuHand aria-hidden="true" className="el-gesture-tip__icon" />
    <p className="mb-0">
      <strong>Tip:</strong>{' '}
      {canReply ? 'Press and hold a message to reply, copy, edit or delete it. Or swipe a message right to reply.' : 'Press and hold a message to copy it.'}
    </p>
    <button type="button" className="btn btn-outline-primary btn-sm" onClick={onDismiss}>
      Got it
    </button>
  </div>
);

const Message = ({ m, prev, me, audience, can, handlers, highlighted, onOpenSheet, menuOpen, onMenuToggle, onGesture }) => {
  const mine = m.sender_id === me;
  const day = formatDay(m.created_at);
  const newDay = !prev || formatDay(prev.created_at) !== day;
  const sameSender = !newDay && prev.sender_id === m.sender_id;
  const actions = actionsFor(m, { me, can, handlers });
  const canSwipe = can.reply && !m.deleted;
  const gesture = useTouchGestures({
    onLongPress: () => {
      if (!actions.length) return;
      onGesture();
      onOpenSheet(m);
    },
    onSwipe: canSwipe
      ? () => {
          onGesture();
          handlers.onReply(m);
        }
      : null,
  });
  const pulled = gesture.offset;

  return (
    <Fragment>
      {newDay && (
        <li className="el-thread__day" aria-hidden="true">
          <span>{day}</span>
        </li>
      )}
      <li
        id={`message-${m.message_id}`}
        className={`el-thread__message ${mine ? 'is-mine' : ''} ${sameSender ? 'is-continued' : ''} ${highlighted ? 'is-highlighted' : ''} ${menuOpen ? 'is-menu-open' : ''}`}
      >
        {!mine && !sameSender && (
          <span className="el-thread__sender">
            {senderName(m)}
            {m.sender_role && <span className="el-thread__role"> · {SENDER_ROLES[m.sender_role]}</span>}
          </span>
        )}
        <div className="el-thread__row">
          {canSwipe && (
            <span
              className={`el-swipe-reply${pulled >= SWIPE_REPLY_PX ? ' is-armed' : ''}`}
              style={{ opacity: Math.min(1, pulled / SWIPE_REPLY_PX) }}
              aria-hidden="true"
            >
              <LuReply />
            </span>
          )}
          <div
            className={`el-thread__bubble${m.deleted ? ' is-deleted' : ''}${pulled ? ' is-swiping' : ''}`}
            style={pulled ? { transform: `translateX(${pulled}px)` } : undefined}
            {...gesture.handlers}
          >
            <span className="visually-hidden">{mine ? 'You' : m.sender_first_name} wrote: </span>
            {m.reply_to && <ReplyQuote quote={m.reply_to} me={me} onJump={handlers.onJump} />}
            {m.deleted ? <em>This message was deleted</em> : m.body}
          </div>
          {actions.length > 0 && (
            <div className="el-thread__menu">
              <RowActions label={`Actions for ${mine ? 'your' : `${m.sender_first_name}’s`} message`} items={actions} onToggle={(open) => onMenuToggle(open ? m.message_id : null)} />
            </div>
          )}
        </div>
        <span className="el-thread__meta">
          <time dateTime={m.created_at}>
            <span className="visually-hidden">{day}, </span>
            {formatTime(m.created_at)}
          </time>
          {m.edited_at && !m.deleted && <span className="el-thread__edited">Edited</span>}
          {mine && !m.deleted && <Ticks status={m.status} audience={audience} />}
        </span>
      </li>
    </Fragment>
  );
};

/** A bottom sheet with a message's actions, for a long press on a phone. */
const ActionSheet = ({ message, actions, onClose }) => (
  <Offcanvas show={Boolean(message)} onHide={onClose} placement="bottom" className="el-action-sheet" aria-labelledby="message-sheet-title">
    <Offcanvas.Header closeButton closeLabel="Close">
      <Offcanvas.Title id="message-sheet-title" as="h2" className="el-action-sheet__title">
        {message?.deleted ? 'Message' : <span className="el-action-sheet__preview">{message?.body}</span>}
      </Offcanvas.Title>
    </Offcanvas.Header>
    <Offcanvas.Body className="el-action-sheet__body">
      {actions.map((a) => (
        <button
          key={a.key}
          type="button"
          className={`el-action-sheet__item${a.danger ? ' is-danger' : ''}`}
          disabled={a.disabled}
          onClick={() => {
            onClose();
            a.onClick();
          }}
        >
          <a.icon aria-hidden="true" /> {a.label}
        </button>
      ))}
    </Offcanvas.Body>
  </Offcanvas>
);

/**
 * messages: oldest first. me: the user's id. audience: who "seen" refers to ("the school"
 * or "the parent"). can: { reply, history }. handlers: onReply, onEdit, onDelete, onHistory, onCopy, onJump.
 * highlighted: the id of a message to flash (after jumping to it).
 */
const MessageThread = ({ messages, me, audience, can, handlers, highlighted }) => {
  const [sheetFor, setSheetFor] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [showTip, setShowTip] = useState(() => isTouchScreen() && !tipSeen());
  const dismissTip = () => {
    if (!showTip) return;
    rememberTip();
    setShowTip(false);
  };
  const current = sheetFor && messages.find((m) => m.message_id === sheetFor.message_id);
  const anyActions = messages.some((m) => !m.deleted);
  return (
    <>
      <ol className="el-thread list-unstyled m-0">
        {messages.map((m, i) => (
          <Message
            key={m.message_id}
            m={m}
            prev={messages[i - 1]}
            me={me}
            audience={audience}
            can={can}
            handlers={handlers}
            highlighted={highlighted === m.message_id}
            onOpenSheet={setSheetFor}
            menuOpen={menuFor === m.message_id}
            onMenuToggle={setMenuFor}
            onGesture={dismissTip}
          />
        ))}
      </ol>
      {/* Once someone has used a gesture they know it, so the tip goes too. */}
      {showTip && anyActions && <GestureTip canReply={Boolean(can.reply)} onDismiss={dismissTip} />}
      <ActionSheet
        message={current}
        actions={current ? actionsFor(current, { me, can, handlers }) : []}
        onClose={() => setSheetFor(null)}
      />
    </>
  );
};

export default MessageThread;
