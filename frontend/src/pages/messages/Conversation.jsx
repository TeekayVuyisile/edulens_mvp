import { Fragment, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { LuEye, LuMessagesSquare, LuSend, LuUserRound } from 'react-icons/lu';
import { useApi, useDocumentTitle } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/useAuth';
import { useUnread } from '../../contexts/useUnread';
import http, { errorMessage } from '../../lib/http';
import { formatDay, formatTime } from '../../lib/format';
import {
  learnerRecordPath,
  MESSAGE_MAX,
  messagesPath,
  newDeviceId,
  SENDER_ROLES,
  VISIBILITY_NOTE,
} from '../../lib/messaging';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FormAlert from '../../components/ui/FormAlert';
import InfoButton from '../../components/ui/InfoButton';
import FullPageLoader from '../../components/ui/FullPageLoader';

// While a conversation is open, new replies are fetched this often.
const REFRESH_MS = 15000;

/** Messages from both lists, each once, oldest first. */
const mergeMessages = (a, b) =>
  [...new Map([...a, ...b].map((m) => [m.message_id, m])).values()].sort(
    (x, y) => new Date(x.created_at) - new Date(y.created_at) || x.message_id.localeCompare(y.message_id)
  );

const Thread = ({ messages, me }) => (
  <ol className="el-thread list-unstyled m-0">
    {messages.map((m, i) => {
      const mine = m.sender_id === me;
      const day = formatDay(m.created_at);
      const newDay = i === 0 || formatDay(messages[i - 1].created_at) !== day;
      const sameSender = !newDay && messages[i - 1].sender_id === m.sender_id;
      return (
        <Fragment key={m.message_id}>
          {newDay && (
            <li className="el-thread__day" aria-hidden="true">
              <span>{day}</span>
            </li>
          )}
          <li className={`el-thread__message ${mine ? 'is-mine' : ''} ${sameSender ? 'is-continued' : ''}`}>
            {!mine && !sameSender && (
              <span className="el-thread__sender">
                {m.sender_first_name ? `${m.sender_first_name} ${m.sender_last_name}` : 'Former user'}
                {m.sender_role && <span className="el-thread__role"> · {SENDER_ROLES[m.sender_role]}</span>}
              </span>
            )}
            <span className="el-thread__bubble">
              <span className="visually-hidden">{mine ? 'You' : m.sender_first_name} wrote: </span>
              {m.deleted ? <em>This message was deleted</em> : m.body}
            </span>
            <time className="el-thread__time" dateTime={m.created_at}>
              <span className="visually-hidden">{day}, </span>
              {formatTime(m.created_at)}
            </time>
          </li>
        </Fragment>
      );
    })}
  </ol>
);

const Composer = ({ conversationId, onSent, plain = false }) => {
  const [body, setBody] = useState('');
  // Kept until the message is stored, so a retry after a dropped connection isn't sent twice.
  const [deviceId, setDeviceId] = useState(newDeviceId);
  const send = useMutation();
  const remaining = MESSAGE_MAX - body.length;

  const submit = async (e) => {
    e?.preventDefault();
    if (!body.trim() || send.pending) return;
    const result = await send.run('post', `/api/messages/conversations/${conversationId}/messages`, { id: deviceId, body });
    if (result.ok) {
      setBody('');
      setDeviceId(newDeviceId());
      onSent();
    }
  };

  return (
    <Form onSubmit={submit} className="el-composer" noValidate>
      <FormAlert variant="danger">{send.fieldErrors.body ? null : send.error}</FormAlert>
      <Form.Group controlId="message-body">
        <Form.Label className="visually-hidden">Write a message</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          value={body}
          maxLength={MESSAGE_MAX}
          placeholder="Write a message…"
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
          }}
          isInvalid={Boolean(send.fieldErrors.body)}
          aria-describedby="message-hint"
        />
        <Form.Control.Feedback type="invalid">{send.fieldErrors.body}</Form.Control.Feedback>
      </Form.Group>
      <div className="el-composer__actions">
        <span id="message-hint" className="small text-body-secondary">
          {remaining < 200 ? `${remaining} characters left` : plain ? 'The teacher will see this message.' : 'Ctrl + Enter to send'}
        </span>
        <Button type="submit" disabled={!body.trim() || send.pending} className="d-inline-flex align-items-center gap-2">
          {send.pending ? <Spinner size="sm" aria-hidden="true" /> : <LuSend aria-hidden="true" />} Send
        </Button>
      </div>
    </Form>
  );
};

/** One conversation: the messages (newest at the bottom), who can read it, and a reply box. */
const Conversation = () => {
  const { conversationId } = useParams();
  const { user } = useAuth();
  const { refresh } = useUnread();
  const { data, loading, error, reload } = useApi(`/api/messages/conversations/${conversationId}`);
  const [older, setOlder] = useState({ messages: [], hasMore: null, loading: false, error: null });
  const endRef = useRef(null);
  // Every message seen since the page opened: each refresh returns only the latest
  // ones, and nothing should disappear once it has been shown.
  const [seen, setSeen] = useState({ source: null, messages: [] });
  if (data && seen.source !== data) setSeen({ source: data, messages: mergeMessages(seen.messages, data.messages) });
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
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [latestId]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') reload();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  if (loading && !data) return <FullPageLoader label="Loading conversation…" />;
  if (error && !data) {
    return (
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

  const c = conversation;
  const learnerName = `${c.learner_first_name} ${c.learner_last_name}`;

  const conversationPage = (
    <>
      <PageHeader
        back={{ to: messagesPath(user.role), label: 'Messages' }}
        eyebrow={isParent ? [c.class_name, c.school_name].filter(Boolean).join(' · ') : `About ${learnerName}${c.class_name ? ` · ${c.class_name}` : ''}`}
        title={isParent ? `About ${c.learner_first_name}` : `${c.guardian_first_name} ${c.guardian_last_name}`}
        description={isParent ? undefined : 'Parent'}
        info={
          isParent && (
            <InfoButton label="Who can read this" title="Who can read this">
              <p className="mb-0">{VISIBILITY_NOTE.parent}</p>
            </InfoButton>
          )
        }
        actions={
          <Link
            to={isParent ? `/parent/children/${c.learner_id}` : learnerRecordPath(user.role, c.learner_id)}
            className="btn btn-light d-inline-flex align-items-center gap-2"
          >
            <LuUserRound aria-hidden="true" /> {isParent ? `${c.learner_first_name}’s progress` : 'Learner record'}
          </Link>
        }
      />

      <section className="el-panel el-conversation" aria-label="Conversation">
        {!isParent && (
          <p className="el-conversation__note">
            <LuEye aria-hidden="true" /> {VISIBILITY_NOTE[user.role]}
          </p>
        )}

        <div className="el-conversation__body" role="log" aria-live="polite" aria-label="Messages">
          {hasMore && (
            <div className="text-center mb-3">
              <Button variant="light" size="sm" onClick={loadEarlier} disabled={older.loading}>
                {older.loading && <Spinner size="sm" className="me-2" aria-hidden="true" />}
                Load earlier messages
              </Button>
              {older.error && <div className="small text-danger mt-2">{older.error}</div>}
            </div>
          )}
          <Thread messages={messages} me={user.user_id} />
          <div ref={endRef} />
        </div>

        {data.can_reply ? (
          <Composer conversationId={conversationId} onSent={reload} plain={isParent} />
        ) : (
          <Alert variant="secondary" className="m-3 mb-3">
            {data.closed_reason}
          </Alert>
        )}
      </section>
    </>
  );

  return isParent ? <div className="el-parent">{conversationPage}</div> : conversationPage;
};

export default Conversation;
