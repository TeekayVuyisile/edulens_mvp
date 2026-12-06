import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowLeft, LuEye, LuMessagesSquare, LuPencil, LuReply, LuSend, LuUserRound, LuX } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';
import { useRealtime, useRealtimeEvent } from '../../contexts/useRealtime';
import http, { errorMessage } from '../../lib/http';
import { formatDate, formatTime, initials } from '../../lib/format';
import { learnerRecordPath, MESSAGE_MAX, messagesPath, newDeviceId, VISIBILITY_NOTE } from '../../lib/messaging';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import InfoButton from '../../components/ui/InfoButton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import MessageThread from '../../components/messages/MessageThread';

// While the live connection is down, new replies are fetched this often.
const REFRESH_MS = 15000;
// "Typing" is sent at most this often, and shown this long after the last one.
const TYPING_EVERY_MS = 2500;
const TYPING_SHOWN_MS = 5000;
// How long a message flashes after jumping to it from a reply.
const HIGHLIGHT_MS = 1600;

/** Messages from both lists, each once, oldest first (the later list wins for the same id). */
const mergeMessages = (a, b) =>
  [...new Map([...a, ...b].map((m) => [m.message_id, m])).values()].sort(
    (x, y) => new Date(x.created_at) - new Date(y.created_at) || x.message_id.localeCompare(y.message_id)
  );

const nameOf = (m, me) => (m.sender_id === me ? 'yourself' : m.sender_first_name ? `${m.sender_first_name} ${m.sender_last_name}` : 'a former user');

/**
 * The reply box. `draft` turns it into a reply to a message ({ mode: 'reply', message })
 * or an edit of one of yours ({ mode: 'edit', message }); the bar above the box says
 * which, and Esc or the cross cancels it.
 */
const Composer = ({ conversationId, me, draft, onCancelDraft, onSent, onEdited, onTyping, plain = false }) => {
  const editing = draft?.mode === 'edit' ? draft.message : null;
  const replyTo = draft?.mode === 'reply' ? draft.message : null;
  const [body, setBody] = useState(editing?.body ?? '');
  const box = useRef(null);
  // Tell the others when typing starts (again every few seconds) and when it stops.
  const lastTyping = useRef(0);
  const typed = (text) => {
    setBody(text);
    if (editing) return; // editing isn't "typing" a new message
    const now = Date.now();
    if (text.trim() && now - lastTyping.current > TYPING_EVERY_MS) {
      lastTyping.current = now;
      onTyping?.(true);
    } else if (!text.trim() && lastTyping.current) {
      lastTyping.current = 0;
      onTyping?.(false);
    }
  };
  const stopTyping = () => {
    if (lastTyping.current) {
      lastTyping.current = 0;
      onTyping?.(false);
    }
  };
  // Kept until the message is stored, so a retry after a dropped connection isn't sent twice.
  const [deviceId, setDeviceId] = useState(newDeviceId);
  const send = useMutation();
  const remaining = MESSAGE_MAX - body.length;

  // Starting a reply or an edit puts the cursor in the box.
  useEffect(() => {
    if (draft) box.current?.focus();
  }, [draft]);

  const submit = async (e) => {
    e?.preventDefault();
    if (!body.trim() || send.pending) return;
    if (editing) {
      const result = await send.run('patch', `/api/messages/conversations/${conversationId}/messages/${editing.message_id}`, { body });
      if (result.ok) {
        onEdited(result.data.message);
        onCancelDraft();
      }
      return;
    }
    const result = await send.run('post', `/api/messages/conversations/${conversationId}/messages`, {
      id: deviceId,
      body,
      ...(replyTo && { reply_to_id: replyTo.message_id }),
    });
    if (result.ok) {
      setBody('');
      setDeviceId(newDeviceId());
      stopTyping();
      onCancelDraft();
      onSent();
    }
  };

  return (
    <Form onSubmit={submit} className="el-composer" noValidate>
      <FormAlert variant="danger">{send.fieldErrors.body ? null : send.error}</FormAlert>
      {draft && (
        <div className="el-composer__draft">
          {editing ? <LuPencil aria-hidden="true" /> : <LuReply aria-hidden="true" />}
          <div className="el-composer__draft-text">
            <strong>{editing ? 'Editing your message' : `Replying to ${nameOf(replyTo, me)}`}</strong>
            <span>{draft.message.body}</span>
          </div>
          <button type="button" className="el-icon-btn el-icon-btn--sm" onClick={onCancelDraft} aria-label={editing ? 'Cancel editing' : 'Cancel reply'}>
            <LuX aria-hidden="true" />
          </button>
        </div>
      )}
      <Form.Group controlId="message-body">
        <Form.Label className="visually-hidden">{editing ? 'Edit your message' : 'Write a message'}</Form.Label>
        <Form.Control
          ref={box}
          as="textarea"
          rows={3}
          value={body}
          maxLength={MESSAGE_MAX}
          placeholder={replyTo ? 'Write your reply…' : 'Write a message…'}
          onChange={(e) => typed(e.target.value)}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
            if (e.key === 'Escape' && draft) {
              e.preventDefault();
              onCancelDraft();
            }
          }}
          isInvalid={Boolean(send.fieldErrors.body)}
          aria-describedby="message-hint"
        />
        <Form.Control.Feedback type="invalid">{send.fieldErrors.body}</Form.Control.Feedback>
      </Form.Group>
      <div className="el-composer__actions">
        <span id="message-hint" className="small text-body-secondary">
          {remaining < 200
            ? `${remaining} characters left`
            : editing
              ? 'Everyone in the conversation sees it marked “Edited”.'
              : plain
                ? 'The teacher will see this message.'
                : 'Ctrl + Enter to send'}
        </span>
        <Button
          type="submit"
          disabled={!body.trim() || send.pending || (editing && body === editing.body)}
          className="d-inline-flex align-items-center gap-2"
        >
          {send.pending ? <Spinner size="sm" aria-hidden="true" /> : editing ? <LuPencil aria-hidden="true" /> : <LuSend aria-hidden="true" />}{' '}
          {editing ? 'Save' : 'Send'}
        </Button>
      </div>
    </Form>
  );
};

/** A message's earlier wordings, for school admins (the school's safeguarding record). */
const HistoryModal = ({ history, onClose }) => (
  <Modal show={Boolean(history)} onHide={onClose} centered scrollable aria-labelledby="history-title">
    <Modal.Header closeButton>
      <Modal.Title id="history-title" as="h2" className="h5 mb-0">
        Earlier versions
      </Modal.Title>
    </Modal.Header>
    <Modal.Body>
      <p className="small text-body-secondary">Only school admins can see these. Newest last.</p>
      {history?.loading ? (
        <p className="mb-0 d-flex align-items-center gap-2">
          <Spinner size="sm" aria-hidden="true" /> Loading…
        </p>
      ) : history?.error ? (
        <Alert variant="danger" className="mb-0">
          {history.error}
        </Alert>
      ) : (
        <ol className="el-versions">
          {history?.versions.map((v, i) => (
            <li key={i}>
              <span className="el-versions__when">Until {formatDate(v.replaced_at)}, {formatTime(v.replaced_at)}</span>
              <span className="el-versions__text">{v.body}</span>
            </li>
          ))}
          {history?.message && (
            <li className="is-current">
              <span className="el-versions__when">Now (edited {formatDate(history.message.edited_at)}, {formatTime(history.message.edited_at)})</span>
              <span className="el-versions__text">{history.message.body}</span>
            </li>
          )}
        </ol>
      )}
    </Modal.Body>
  </Modal>
);

/** The open conversation's pane: who it's with, the messages (newest at the bottom), a reply box. */
const Conversation = () => {
  const { conversationId } = useParams();
  const { reloadList, listSearch = '' } = useOutletContext() ?? {};
  const { user } = useAuth();
  const { refresh } = useUnread();
  const { connected, emit } = useRealtime();
  const { data, loading, error, reload } = useApi(`/api/messages/conversations/${conversationId}`);
  const [older, setOlder] = useState({ messages: [], hasMore: null, loading: false, error: null });
  // Reply to / edit a message, confirm a delete, show earlier versions, flash a message.
  const [draft, setDraft] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [history, setHistory] = useState(null);
  const [highlighted, setHighlighted] = useState(null);
  const highlightTimer = useRef(null);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);
  const remove = useMutation();
  const bodyRef = useRef(null);
  // Every message seen since the page opened: each refresh returns only the latest
  // ones, and nothing should disappear once it has been shown.
  const [seen, setSeen] = useState({ source: null, messages: [] });
  if (data && seen.source !== data) setSeen({ source: data, messages: mergeMessages(seen.messages, data.messages) });

  // Live updates: a new message appears at once (and counts as read while the page is
  // open), an edit or deletion replaces it, and new ticks fetch the latest statuses.
  const showLive = (message) => {
    setSeen((s) => ({ ...s, messages: mergeMessages(s.messages, [message]) }));
    // Older messages loaded with "Load earlier" are updated too.
    setOlder((o) => (o.messages.some((m) => m.message_id === message.message_id) ? { ...o, messages: mergeMessages(o.messages, [message]) } : o));
    // A message being replied to or edited that was just deleted can't be any more.
    if (message.deleted) setDraft((d) => (d?.message.message_id === message.message_id ? null : d));
  };
  const [typist, setTypist] = useState(null);
  const typistTimer = useRef(null);
  useEffect(() => () => clearTimeout(typistTimer.current), []);
  useRealtimeEvent('message:new', ({ conversation_id: id, message }) => {
    if (id !== conversationId) return;
    showLive(message);
    if (message.sender_id !== user.user_id) {
      setTypist((t) => (t?.userId === message.sender_id ? null : t));
      if (document.visibilityState !== 'hidden') {
        http.post(`/api/messages/conversations/${conversationId}/read`).then(refresh, () => {});
      }
    }
  });
  useRealtimeEvent('message:updated', ({ conversation_id: id, message }) => {
    if (id === conversationId) showLive(message);
  });
  useRealtimeEvent('receipts', ({ conversation_id: id }) => {
    if (id === conversationId) reload();
  });
  useRealtimeEvent('typing', ({ conversation_id: id, user_id: userId, name, typing }) => {
    if (id !== conversationId || userId === user.user_id) return;
    clearTimeout(typistTimer.current);
    if (!typing) {
      setTypist(null);
      return;
    }
    setTypist({ userId, name });
    typistTimer.current = setTimeout(() => setTypist(null), TYPING_SHOWN_MS);
  });
  // Coming back online: fetch anything missed while the connection was down.
  const [wasConnected, setWasConnected] = useState(connected);
  if (wasConnected !== connected) {
    setWasConnected(connected);
    if (connected) reload();
  }
  const conversation = data?.conversation;
  const isParent = user.role === 'parent';
  useDocumentTitle(
    conversation
      ? isParent
        ? `About ${conversation.learner_first_name}`
        : `${conversation.guardian_first_name} ${conversation.guardian_last_name}`
      : 'Conversation'
  );

  // Opening the conversation marked it read on the server; update the badges.
  const latestId = data?.messages.at(-1)?.message_id;
  useEffect(() => {
    if (latestId) refresh();
  }, [latestId, refresh]);

  // Keep the newest message in view, and look for replies while the page is open.
  useEffect(() => {
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [latestId]);
  useEffect(() => {
    if (connected) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') reload();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload, connected]);

  if (loading && !data) {
    return (
      <section className="el-panel el-conversation" aria-busy="true" aria-label="Loading conversation">
        <div className="el-inbox__loading">
          {[0, 1, 2].map((i) => (
            <span key={i} className="el-skeleton" aria-hidden="true" />
          ))}
        </div>
      </section>
    );
  }
  if (error && !data) {
    return (
      <section className="el-panel">
      <EmptyState
        icon={LuMessagesSquare}
        title="Couldn’t open this conversation"
        action={
          <Link to={messagesPath(user.role)} className="btn btn-primary">
            Back to messages
          </Link>
        }
      >
        {error}
      </EmptyState>
      </section>
    );
  }

  const messages = mergeMessages(older.messages, seen.source ? seen.messages : data.messages);
  const hasMore = older.hasMore ?? data.has_more;

  const loadEarlier = async () => {
    setOlder((o) => ({ ...o, loading: true, error: null }));
    try {
      const res = await http.get(`/api/messages/conversations/${conversationId}`, {
        params: { before: messages[0].created_at },
      });
      setOlder((o) => ({
        messages: [...res.data.data.messages, ...o.messages],
        hasMore: res.data.data.has_more,
        loading: false,
        error: null,
      }));
    } catch (err) {
      setOlder((o) => ({ ...o, loading: false, error: errorMessage(err) }));
    }
  };

  const handlers = {
    onReply: (m) => setDraft({ mode: 'reply', message: m }),
    onEdit: (m) => setDraft({ mode: 'edit', message: m }),
    onDelete: (m) => setDeleting(m),
    onCopy: (m) => {
      navigator.clipboard?.writeText(m.body).then(
        () => toast.success('Copied'),
        () => toast.error('Couldn’t copy the text')
      );
    },
    onHistory: async (m) => {
      setHistory({ loading: true, versions: [] });
      try {
        const res = await http.get(`/api/messages/conversations/${conversationId}/messages/${m.message_id}/history`);
        setHistory({ loading: false, versions: res.data.data.versions, message: res.data.data.message });
      } catch (err) {
        setHistory({ loading: false, versions: [], error: errorMessage(err) });
      }
    },
    onJump: (id) => {
      const target = document.getElementById(`message-${id}`);
      if (!target) {
        toast('That message is further up. Use “Load earlier messages” to see it.');
        return;
      }
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      clearTimeout(highlightTimer.current);
      setHighlighted(id);
      highlightTimer.current = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    },
  };

  const deleteMessage = async () => {
    const result = await remove.run('delete', `/api/messages/conversations/${conversationId}/messages/${deleting.message_id}`);
    if (result.ok) {
      showLive(result.data.message);
      toast.success('Message deleted');
    }
    return result;
  };

  const c = conversation;
  const learnerName = `${c.learner_first_name} ${c.learner_last_name}`;

  const title = isParent ? `About ${c.learner_first_name}` : `${c.guardian_first_name} ${c.guardian_last_name}`;
  const subtitle = isParent
    ? [c.class_name, c.school_name].filter(Boolean).join(' · ')
    : `Parent · about ${learnerName}${c.class_name ? ` · ${c.class_name}` : ''}`;

  return (
    <>
      <section className="el-panel el-conversation" aria-labelledby="conversation-title">
        <header className="el-pane-head">
          <Link to={`${messagesPath(user.role)}${listSearch}`} className="el-icon-btn el-pane-head__back" aria-label="Back to messages">
            <LuArrowLeft aria-hidden="true" />
          </Link>
          <span className="el-avatar el-avatar--soft" aria-hidden="true">
            {isParent ? initials(c.learner_first_name, c.learner_last_name) : initials(c.guardian_first_name, c.guardian_last_name)}
          </span>
          <div className="el-pane-head__text">
            <h2 id="conversation-title" className="el-pane-head__title">
              {title}
            </h2>
            <p className="el-pane-head__subtitle">{subtitle}</p>
          </div>
          {isParent && (
            <InfoButton label="Who can read this" title="Who can read this">
              <p className="mb-0">{VISIBILITY_NOTE.parent}</p>
            </InfoButton>
          )}
          <Link
            to={isParent ? `/parent/children/${c.learner_id}` : learnerRecordPath(user.role, c.learner_id)}
            className="btn btn-light btn-sm d-inline-flex align-items-center gap-2 flex-shrink-0"
            aria-label={isParent ? `${c.learner_first_name}’s progress` : `Learner record for ${learnerName}`}
          >
            <LuUserRound aria-hidden="true" />
            <span className="d-none d-sm-inline">{isParent ? `${c.learner_first_name}’s progress` : 'Learner record'}</span>
          </Link>
        </header>
        {!isParent && (
          <p className="el-conversation__note">
            <LuEye aria-hidden="true" /> {VISIBILITY_NOTE[user.role]}
          </p>
        )}

        <div className="el-conversation__body" role="log" aria-live="polite" aria-label="Messages" ref={bodyRef}>
          {hasMore && (
            <div className="text-center mb-3">
              <Button variant="light" size="sm" onClick={loadEarlier} disabled={older.loading}>
                {older.loading && <Spinner size="sm" className="me-2" aria-hidden="true" />}
                Load earlier messages
              </Button>
              {older.error && <div className="small text-danger mt-2">{older.error}</div>}
            </div>
          )}
          <MessageThread
            messages={messages}
            me={user.user_id}
            audience={isParent ? 'the school' : 'the parent'}
            can={{ reply: data.can_reply, history: user.role === 'school_admin' }}
            handlers={handlers}
            highlighted={highlighted}
          />
        </div>

        <p className="el-typing" aria-live="polite">
          {typist && (
            <>
              <span className="el-typing__dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {typist.name} is typing…
            </>
          )}
        </p>

        {data.can_reply ? (
          <Composer
            key={draft?.mode === 'edit' ? `edit-${draft.message.message_id}` : 'new'}
            conversationId={conversationId}
            me={user.user_id}
            draft={draft}
            onCancelDraft={() => setDraft(null)}
            onSent={() => {
              reload();
              reloadList?.();
            }}
            onEdited={(message) => {
              showLive(message);
              toast.success('Message edited');
            }}
            onTyping={(typing) => emit('typing', { conversation_id: conversationId, typing })}
            plain={isParent}
          />
        ) : (
          <Alert variant="secondary" className="m-3 mb-3">
            {data.closed_reason}
          </Alert>
        )}
      </section>

      <ConfirmDialog
        show={Boolean(deleting)}
        title="Delete this message?"
        confirmLabel="Delete"
        onConfirm={deleteMessage}
        onClose={() => setDeleting(null)}
      >
        It’s removed for everyone in the conversation, who will see “This message was deleted”. You can only delete a
        message until {isParent ? 'the school has' : 'the parent has'} seen it.
      </ConfirmDialog>
      <HistoryModal history={history} onClose={() => setHistory(null)} />
    </>
  );
};

export default Conversation;
