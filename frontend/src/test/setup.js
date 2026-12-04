import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { restoreApi } from './utils';

// No real websocket in tests: the app's live connection is a fake that tests can drive
// (test/fakeSocket.js).
vi.mock('../lib/realtime', async () => {
  const { makeSocket } = await import('./fakeSocket');
  return { SOCKET_PATH: '/api/socket.io', createSocket: makeSocket };
});

// jsdom lacks matchMedia, which framer-motion uses for reduced-motion checks.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

// jsdom doesn't implement scrolling; the app scrolls to the top on every page change.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  restoreApi();
  localStorage.clear();
  vi.restoreAllMocks();
});

// Pages are lazy-loaded; the first import of a page can take several seconds when
// many test files run in parallel, so waits are generous (they only cost time when slow).
configure({ asyncUtilTimeout: 20000 });
