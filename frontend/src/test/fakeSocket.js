// A stand-in for the socket.io connection in tests: setup.js mocks lib/realtime so
// createSocket returns one of these. Tests drive it through currentSocket():
//   currentSocket().serverConnect()              the connection comes up
//   currentSocket().receive('message:new', data) the server sends an event
//   currentSocket().sent                         what the app emitted ({ event, payload })

let current = null;

export const makeSocket = (token) => {
  const handlers = new Map();
  const anyHandlers = new Set();
  const socket = {
    auth: { token },
    connected: false,
    sent: [],
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
      return socket;
    },
    off(event, handler) {
      handlers.get(event)?.delete(handler);
      return socket;
    },
    onAny(handler) {
      anyHandlers.add(handler);
      return socket;
    },
    offAny(handler) {
      anyHandlers.delete(handler);
      return socket;
    },
    emit(event, payload) {
      socket.sent.push({ event, payload });
      return socket;
    },
    disconnect() {
      socket.connected = false;
      for (const handler of handlers.get('disconnect') ?? []) handler();
      return socket;
    },
    serverConnect() {
      socket.connected = true;
      for (const handler of handlers.get('connect') ?? []) handler();
    },
    receive(event, payload) {
      for (const handler of [...anyHandlers]) handler(event, payload);
    },
  };
  current = socket;
  return socket;
};

/** The connection the app opened most recently (null before any). */
export const currentSocket = () => current;
