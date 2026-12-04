import { Server } from 'socket.io';
import pool from '../config/database.js';
import { AuthError, authenticate } from '../middleware/authMiddleware.js';
import Conversation from '../models/Conversation.js';

// Live updates for messaging (M2, docs/messaging.md). One socket.io server shares
// the API's HTTP server on path /api/socket.io. A connection signs in with the same
// token as the API (and the same checks); each person joins a private room
// (`user:<id>`), and events about a conversation go only to the people who can see it.
// The app still polls as a backup, so a dropped connection never loses anything.
//
// Server → app:
//   message:new      { conversation_id, message }   someone sent a message
//   message:updated  { conversation_id, message }   edited or deleted
//   receipts         { conversation_id }            ticks changed (delivered or seen)
//   typing           { conversation_id, user_id, name, typing }
//   announcement:new { announcement_id }
//   unread           {}                             counts changed (e.g. read on another device)
// App → server:
//   delivered        { conversation_id }            this app received a message
//   typing           { conversation_id, typing }    the person is (or stopped) typing

export const SOCKET_PATH = '/api/socket.io';
const ROLES = ['parent', 'teacher', 'school_admin'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPING_GAP_MS = 1000;

let io = null;

const room = (userId) => `user:${userId}`;
const log = (error) => console.error('Realtime:', error.message);

/** Whether live updates are running (they aren't in tests that use the app without a server). */
export const realtimeOn = () => io !== null;

/** Sends an event to some people, each once, on every device they have open. */
export const emitToUsers = (userIds, event, payload) => {
  const rooms = [...new Set(userIds)].map(room);
  if (io && rooms.length) io.to(rooms).emit(event, payload);
};

/** Runs a publish step without ever failing the request that caused it. */
export const publish = (work) => {
  if (!io) return;
  Promise.resolve()
    .then(work)
    .catch(log);
};

/** Tells everyone who can see a conversation about it (optionally not `except`). */
const toConversation = async (conversationId, event, payload, { except } = {}) => {
  const audience = await Conversation.audience(conversationId);
  emitToUsers(audience.filter((id) => id !== except), event, payload);
};

/** A new, edited or deleted message, to everyone in the conversation. */
export const publishMessage = (conversationId, messageId, event = 'message:new') =>
  publish(async () => {
    const message = await Conversation.findMessage(messageId);
    if (message) await toConversation(conversationId, event, { conversation_id: conversationId, message });
  });

/** Ticks changed in these conversations. */
export const publishReceipts = (conversationIds) =>
  publish(async () => {
    for (const id of conversationIds) await toConversation(id, 'receipts', { conversation_id: id });
  });

/** Someone's unread counts changed (e.g. they read a conversation on another device). */
export const publishUnread = (userIds) => publish(() => emitToUsers(userIds, 'unread', {}));

/** A new announcement, to the parents it was sent to. */
export const publishAnnouncement = (announcementId, userIds) =>
  publish(() => emitToUsers(userIds, 'announcement:new', { announcement_id: announcementId }));

/** Starts socket.io on the API's HTTP server. `origin` is the app's address (CORS). */
export const attachRealtime = (httpServer, { origin } = {}) => {
  io = new Server(httpServer, {
    path: SOCKET_PATH,
    serveClient: false,
    cors: origin ? { origin, credentials: true } : undefined,
  });

  // Sign in with the API token; staff and parents only.
  io.use(async (socket, next) => {
    try {
      const user = await authenticate(socket.handshake.auth?.token);
      if (!ROLES.includes(user.role)) return next(new Error('Not authorized'));
      const { rows } = await pool.query('SELECT first_name, last_name FROM users WHERE user_id = $1', [user.userId]);
      socket.data.user = user;
      socket.data.name = rows[0] ? `${rows[0].first_name} ${rows[0].last_name}` : '';
      next();
    } catch (error) {
      next(new Error(error instanceof AuthError ? error.message : 'Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join(room(user.userId));
    const lastTyping = new Map();

    // Coming online receives everything that was waiting.
    publish(async () => publishReceipts(await Conversation.markDelivered(user)));

    socket.on('delivered', (payload) => {
      const id = payload?.conversation_id;
      if (typeof id !== 'string' || !UUID.test(id)) return;
      publish(async () => publishReceipts(await Conversation.markDelivered(user, { conversationId: id })));
    });

    socket.on('typing', (payload) => {
      const id = payload?.conversation_id;
      if (typeof id !== 'string' || !UUID.test(id)) return;
      const typing = payload.typing !== false;
      const now = Date.now();
      // At most one "typing" a second per conversation; "stopped" always goes through.
      if (typing && now - (lastTyping.get(id) ?? 0) < TYPING_GAP_MS) return;
      lastTyping.set(id, typing ? now : 0);
      publish(async () => {
        if (!(await Conversation.find(user, id))) return; // only conversations they can see
        await toConversation(
          id,
          'typing',
          { conversation_id: id, user_id: user.userId, name: socket.data.name, role: user.role, typing },
          { except: user.userId }
        );
      });
    });
  });

  return io;
};

/** Stops live updates (server shutdown and tests). */
export const closeRealtime = async () => {
  if (!io) return;
  const server = io;
  io = null;
  await new Promise((resolve) => server.close(() => resolve()));
};
