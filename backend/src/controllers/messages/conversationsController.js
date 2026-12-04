import pool from '../../config/database.js';
import Announcement from '../../models/Announcement.js';
import Consent from '../../models/Consent.js';
import Conversation, { isCurrentLearner } from '../../models/Conversation.js';
import Guardian from '../../models/Guardian.js';
import Notification from '../../models/Notification.js';
import { withTransaction } from '../../db/transaction.js';
import { teacherTeachesLearner } from '../../services/access.js';
import { appPath, notify } from '../../services/notifications.js';
import { publishMessage, publishReceipts, publishUnread } from '../../services/realtime.js';
import { HttpError, badRequest, conflict, notFound } from '../../utils/httpError.js';
import { created, ok, pageParams } from '../../utils/respond.js';

// /api/messages: conversations between parents and the school. Shared by
// parents, teachers and school admins; the models scope every query by role.
// Senders may edit their messages (school admins can read earlier wordings), delete
// them while the other side hasn't seen them, and reply to a particular message.

export const MESSAGES_PER_HOUR = 30;

const pagination = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

/** The learner, if `user` may write about them; otherwise "not found". */
const reachableLearner = async (user, learnerId) => {
  const { rows } = await pool.query(
    `SELECT l.learner_id, l.school_id, l.first_name, l.last_name, l.academic_status
     FROM learners l JOIN schools s ON s.school_id = l.school_id AND s.is_active
     WHERE l.learner_id = $1`,
    [learnerId]
  );
  const learner = rows[0];
  const allowed =
    learner &&
    ((user.role === 'parent' && (await Guardian.isLinked(user.userId, learnerId))) ||
      (user.role === 'teacher' && learner.school_id === user.schoolId && (await teacherTeachesLearner(user.userId, learnerId))) ||
      (user.role === 'school_admin' && learner.school_id === user.schoolId));
  if (!allowed) throw notFound('Learner not found');
  return learner;
};

const findOr404 = async (user, conversationId) => {
  const conversation = await Conversation.find(user, conversationId);
  if (!conversation) throw notFound('Conversation not found');
  return conversation;
};

/** Why nobody can write in this conversation any more, or null. */
const closedReason = (conversation) => {
  if (!isCurrentLearner(conversation.learner_status)) {
    return `${conversation.learner_first_name} has left the school, so this conversation is closed`;
  }
  if (conversation.messaging_declined) {
    return `${conversation.guardian_first_name} ${conversation.guardian_last_name} has turned off messages about ${conversation.learner_first_name}. They can turn them back on under Privacy.`;
  }
  if (!conversation.guardian_active) {
    return `${conversation.guardian_first_name} ${conversation.guardian_last_name} can no longer sign in, so this conversation is closed`;
  }
  return null;
};

const checkSendingLimit = async (userId) => {
  if ((await Conversation.sentInLastHour(userId)) >= MESSAGES_PER_HOUR) {
    throw new HttpError(429, 'You’ve sent a lot of messages in the last hour. Please wait a little before sending more.');
  }
};

/** A resent message (same device-chosen id) is answered with the stored one. */
const storedMessage = async (user, messageId, matches) => {
  if (!messageId) return null;
  const existing = await Conversation.findMessage(messageId);
  if (!existing) return null;
  if (existing.sender_id !== user.userId || !(await matches(existing))) throw notFound('Message not found');
  return existing;
};

/**
 * Marks a conversation (and its notifications) read. If that read something new, the
 * senders' ticks turn to "seen" live, and this person's other devices update their badges.
 */
const readConversation = async (conversation, user) => {
  const fresh = await Conversation.markRead(conversation.conversation_id, user.userId);
  await Notification.markSourceRead(user.userId, conversation.conversation_id);
  if (fresh) {
    publishReceipts([conversation.conversation_id]);
    publishUnread([user.userId]);
  }
};

const tellOthers = async (conversation, message) => {
  const recipients = await Conversation.recipients(conversation, message.sender_id);
  const sender = `${message.sender_first_name} ${message.sender_last_name}`;
  await notify(recipients, {
    kind: 'message',
    sourceId: conversation.conversation_id,
    emailOnce: true,
    title: (r) =>
      r.role === 'parent'
        ? `${sender} sent you a message about ${conversation.learner_first_name}`
        : `${sender} sent a message about ${conversation.learner_first_name} ${conversation.learner_last_name}`,
    link: (r) => appPath(r.role, `messages/${conversation.conversation_id}`),
  });
};

// GET /api/messages/unread
// The app asks for this regularly, so it also records that new messages reached this person.
export const unreadSummary = async (req, res) => {
  publishReceipts(await Conversation.markDelivered(req.user));
  const [conversations, announcements, notifications] = await Promise.all([
    Conversation.unreadCount(req.user),
    Announcement.unreadCount(req.user),
    Notification.list(req.user.userId, { limit: 1 }),
  ]);
  ok(res, { conversations, announcements, notifications: notifications.unreadCount });
};

// GET /api/messages/conversations?learner_id=&unread=true&page=
export const listConversations = async (req, res) => {
  publishReceipts(await Conversation.markDelivered(req.user));
  const { page, limit } = pageParams(req.query);
  const { conversations, total } = await Conversation.list(req.user, {
    learnerId: req.query.learner_id,
    unread: req.query.unread === 'true',
    page,
    limit,
  });
  ok(res, { conversations, pagination: pagination(page, limit, total) });
};

// POST /api/messages/conversations { learner_id, guardian_id (staff), body, message_id? }
// Opens the conversation with this parent about this learner (or reuses it) and sends the first message.
export const startConversation = async (req, res) => {
  const { user } = req;
  const learner = await reachableLearner(user, req.body.learner_id);
  const guardianId = user.role === 'parent' ? user.userId : req.body.guardian_id;

  const replay = await storedMessage(user, req.body.message_id, async (m) => {
    const conversation = await Conversation.find(user, m.conversation_id);
    return conversation?.learner_id === learner.learner_id && conversation.guardian_id === guardianId;
  });
  if (replay) {
    return ok(res, { conversation: await findOr404(user, replay.conversation_id), message: replay });
  }

  if (!isCurrentLearner(learner.academic_status)) {
    throw badRequest(`${learner.first_name} has left the school, so new conversations can’t be started`);
  }
  if (user.role === 'parent' && (await Consent.messagingDeclined(learner.learner_id, user.userId))) {
    throw badRequest(`You’ve turned off messages about ${learner.first_name}. Turn them back on under Privacy to write to the school.`);
  }
  if (user.role !== 'parent') {
    if (!guardianId) {
      throw badRequest('Choose a parent to write to', { errors: [{ path: 'guardian_id', msg: 'Choose a parent' }] });
    }
    const guardians = await Conversation.guardiansOf(learner.learner_id);
    const guardian = guardians.find((g) => g.user_id === guardianId);
    if (!guardian) {
      throw badRequest(`This parent isn’t linked to ${learner.first_name} or can no longer sign in`, {
        errors: [{ path: 'guardian_id', msg: 'Choose one of the learner’s parents' }],
      });
    }
    if (guardian.messaging_declined) {
      throw badRequest(`${guardian.first_name} ${guardian.last_name} has turned off messages about ${learner.first_name}`, {
        errors: [{ path: 'guardian_id', msg: 'This parent has turned off messages' }],
      });
    }
  }
  await checkSendingLimit(user.userId);

  const { conversationId, messageId } = await withTransaction(async (client) => {
    const id = await Conversation.open(
      { schoolId: learner.school_id, learnerId: learner.learner_id, guardianId, startedBy: user.userId },
      client
    );
    const sent = await Conversation.addMessage(
      { id: req.body.message_id, conversationId: id, senderId: user.userId, body: req.body.body },
      client
    );
    return { conversationId: id, messageId: sent.messageId };
  });

  const conversation = await findOr404(user, conversationId);
  const message = await Conversation.findMessage(messageId);
  await tellOthers(conversation, message);
  publishMessage(conversationId, messageId);
  created(res, { conversation, message }, 'Message sent');
};

// GET /api/messages/conversations/:conversationId?before=
// The latest messages (older ones with `before`). Opening it marks it read.
export const getConversation = async (req, res) => {
  const { user } = req;
  const conversation = await findOr404(user, req.params.conversationId);
  const { messages, hasMore } = await Conversation.messages(conversation.conversation_id, { before: req.query.before });
  if (!req.query.before) {
    await readConversation(conversation, user);
    conversation.unread_count = 0;
  }
  const closed = closedReason(conversation);
  ok(res, { conversation, messages, has_more: hasMore, can_reply: !closed, closed_reason: closed });
};

// POST /api/messages/conversations/:conversationId/messages { body, id?, reply_to_id? }
export const sendMessage = async (req, res) => {
  const { user } = req;
  const replay = await storedMessage(user, req.body.id, (m) => m.conversation_id === req.params.conversationId);
  if (replay) return ok(res, { message: replay });

  const conversation = await findOr404(user, req.params.conversationId);
  const closed = closedReason(conversation);
  if (closed) throw badRequest(closed);
  const replyToId = req.body.reply_to_id || null;
  if (replyToId) {
    const original = await Conversation.findMessage(replyToId);
    if (!original || original.conversation_id !== conversation.conversation_id) {
      throw badRequest('You can only reply to a message in this conversation', {
        errors: [{ path: 'reply_to_id', msg: 'Choose a message in this conversation' }],
      });
    }
    if (original.deleted) throw badRequest('That message was deleted, so you can’t reply to it');
  }
  await checkSendingLimit(user.userId);

  const { messageId } = await withTransaction((client) =>
    Conversation.addMessage(
      { id: req.body.id, conversationId: conversation.conversation_id, senderId: user.userId, body: req.body.body, replyToId },
      client
    )
  );
  const message = await Conversation.findMessage(messageId);
  await tellOthers(conversation, message);
  publishMessage(conversation.conversation_id, messageId);
  created(res, { message }, 'Message sent');
};

/**
 * A message of the caller's own in a conversation they can see, locked for a change.
 * Someone else's message is refused; one from another conversation is "not found".
 */
const ownMessageForUpdate = async (user, conversation, messageId, client) => {
  const message = await Conversation.lockMessage(messageId, client);
  if (!message || message.conversation_id !== conversation.conversation_id) throw notFound('Message not found');
  if (message.sender_id !== user.userId) throw new HttpError(403, 'You can only change your own messages');
  return message;
};

// PATCH /api/messages/conversations/:conversationId/messages/:messageId { body }
// The sender may edit at any time while the conversation is open. It shows as edited;
// school admins can read the earlier wording.
export const editMessage = async (req, res) => {
  const { user } = req;
  const conversation = await findOr404(user, req.params.conversationId);
  const closed = closedReason(conversation);
  if (closed) throw badRequest(closed);

  const changed = await withTransaction(async (client) => {
    const message = await ownMessageForUpdate(user, conversation, req.params.messageId, client);
    if (message.deleted_at) throw badRequest('This message was deleted, so it can’t be edited');
    if (message.body === req.body.body) return false;
    await Conversation.editMessage(message.message_id, req.body.body, client);
    return true;
  });
  if (changed) publishMessage(conversation.conversation_id, req.params.messageId, 'message:updated');
  ok(res, { message: await Conversation.findMessage(req.params.messageId) }, changed ? 'Message edited' : 'No changes');
};

// DELETE /api/messages/conversations/:conversationId/messages/:messageId
// Only until the other side has seen it. The text is erased; a placeholder remains.
export const deleteMessage = async (req, res) => {
  const { user } = req;
  const conversation = await findOr404(user, req.params.conversationId);

  const deleted = await withTransaction(async (client) => {
    const message = await ownMessageForUpdate(user, conversation, req.params.messageId, client);
    if (message.deleted_at) return false;
    const { status } = await Conversation.findMessage(message.message_id, client);
    if (status === 'seen') {
      throw conflict(
        user.role === 'parent'
          ? 'The school has already seen this message, so it can’t be deleted. You can edit it instead.'
          : 'The parent has already seen this message, so it can’t be deleted. You can edit it instead.'
      );
    }
    await Conversation.deleteMessage(message.message_id, client);
    return true;
  });
  if (deleted) publishMessage(conversation.conversation_id, req.params.messageId, 'message:updated');
  ok(res, { message: await Conversation.findMessage(req.params.messageId) }, deleted ? 'Message deleted' : 'Already deleted');
};

// GET /api/messages/conversations/:conversationId/messages/:messageId/history (school admins)
// Every earlier wording of an edited message, for the school's safeguarding record.
export const messageHistory = async (req, res) => {
  const conversation = await findOr404(req.user, req.params.conversationId);
  const message = await Conversation.findMessage(req.params.messageId);
  if (!message || message.conversation_id !== conversation.conversation_id) throw notFound('Message not found');
  ok(res, { message, versions: await Conversation.history(message.message_id) });
};

// POST /api/messages/conversations/:conversationId/read
export const markConversationRead = async (req, res) => {
  const conversation = await findOr404(req.user, req.params.conversationId);
  await readConversation(conversation, req.user);
  ok(res, undefined, 'Marked as read');
};

// GET /api/messages/learners?search= (staff): learners they can write about
export const searchLearners = async (req, res) => {
  ok(res, { learners: await Conversation.reachableLearners(req.user, { search: req.query.search?.trim() }) });
};

// GET /api/messages/learners/:learnerId/guardians (staff): who can be written to about this learner
export const learnerGuardians = async (req, res) => {
  const learner = await reachableLearner(req.user, req.params.learnerId);
  ok(res, {
    learner: { learner_id: learner.learner_id, first_name: learner.first_name, last_name: learner.last_name },
    guardians: await Conversation.guardiansOf(learner.learner_id),
  });
};
