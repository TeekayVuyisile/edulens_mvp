import axios from 'axios';
import { cacheKey, isCacheableGet, isCacheExpired, isQueueableWrite } from './offline';
import { enqueue, getCache, getMeta, putCache } from './offlineStore';
import { API_ORIGIN, whenServerReady } from './serverStatus';

// Pages call the shared axios instance directly (axios.get('/api/...')), so the
// session logic lives in interceptors on that instance rather than in each page.

const TOKEN_KEY = 'token';

export const tokenStore = {
  get() {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      return token && token !== 'undefined' && token !== 'null' ? token : null;
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Storage unavailable (private mode); the session lasts until reload.
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  },
};

axios.defaults.timeout = 15000;
// Pages use relative /api/... paths. In production the API is a separate service (the app is a
// static site), so VITE_API_URL points them at it; locally the Vite proxy handles /api.
if (API_ORIGIN) axios.defaults.baseURL = API_ORIGIN;

axios.interceptors.request.use(async (config) => {
  // Hold requests while a sleeping API wakes up, so the timeout only counts once it's awake.
  // An offline device must not wait out that wake: cached reads and the outbox take over.
  if (typeof navigator === 'undefined' || navigator.onLine !== false) await whenServerReady();
  const token = tokenStore.get();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Credential endpoints answer 401 for a wrong password; that is not an expired session.
const isCredentialRequest = (url = '') => /\/api\/auth\/(login|forgot-password|reset-password)/.test(url);

let onUnauthorized = null;

/** AuthProvider registers here to be told when the server rejects the session. */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

const readBody = (data) => {
  if (data == null || typeof data === 'object') return data ?? null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

const queuedResponse = (config, body) => {
  const data = { queued: true };
  if (body?.id && String(config.url).includes('/literacy/assessments')) {
    data.assessment = { literacy_assessment_id: body.id };
  }
  return {
    data: {
      status: 'success',
      message: 'Saved on this device. It will sync when you’re back online.',
      data,
    },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  };
};

axios.interceptors.response.use(
  async (response) => {
    const method = (response.config.method || 'get').toLowerCase();
    if (method === 'get' && isCacheableGet(response.config.url) && !response.config.offlineReplay) {
      await putCache(cacheKey(method, response.config.url, response.config.params), response.data).catch(() => {});
    }
    return response;
  },
  async (error) => {
    const config = error.config ?? {};
    const method = (config.method || 'get').toLowerCase();
    const url = config.url || '';
    if (!error.response && !config.offlineReplay && isQueueableWrite(method, url)) {
      const body = readBody(config.data);
      const id = globalThis.crypto?.randomUUID?.() ?? `queued-${Date.now()}`;
      await enqueue({
        id,
        method,
        url,
        params: config.params,
        body,
        queuedAt: new Date().toISOString(),
        status: 'pending',
      }).catch(() => {});
      return queuedResponse(config, body);
    }
    if (!error.response && method === 'get' && isCacheableGet(url)) {
      const cached = await getCache(cacheKey(method, url, config.params)).catch(() => null);
      const signedInAt = await getMeta('signedInAt').catch(() => null);
      if (cached && !isCacheExpired(signedInAt)) {
        return { data: cached.body, status: 200, statusText: 'OK', headers: {}, config };
      }
    }
    if (error.response?.status === 401 && !isCredentialRequest(url) && onUnauthorized) {
      onUnauthorized(error.response.data?.message);
    }
    return Promise.reject(error);
  }
);

/** The server's message for a failed request, or a fallback. */
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED' || error?.message === 'Network Error') {
    return 'Cannot reach the server. Check your connection and try again.';
  }
  return fallback;
};

export default axios;
