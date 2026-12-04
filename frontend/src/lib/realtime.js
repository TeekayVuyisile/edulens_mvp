import { io } from 'socket.io-client';
import { API_ORIGIN } from './serverStatus';

// Live messaging (M2): one socket.io connection to the API for the signed-in parent,
// teacher or school admin. Locally the Vite proxy forwards /api (websockets included);
// in production it connects to VITE_API_URL. Events are listed in the backend's
// services/realtime.js and docs/messaging.md.

export const SOCKET_PATH = '/api/socket.io';

/** A connection that signs in with the API token and keeps reconnecting (the free API sleeps). */
export const createSocket = (token) =>
  io(API_ORIGIN || undefined, {
    path: SOCKET_PATH,
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
  });
