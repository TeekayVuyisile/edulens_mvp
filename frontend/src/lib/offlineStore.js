// IndexedDB for the offline copy. Disabled under test and where the browser has no database.
import { patchCachedBody } from './offline';

const DB_NAME = 'edulens-offline';
const DB_VERSION = 1;

export const offlineEnabled = () => import.meta.env.MODE !== 'test' && typeof indexedDB !== 'undefined';

const notify = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('edulens-offline'));
};

const openDb = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache', { keyPath: 'key' });
    if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const requestToPromise = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const putCache = async (key, body) => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('cache', 'readwrite');
    tx.objectStore('cache').put({ key, body, storedAt: Date.now() });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
};

export const getCache = async (key) => {
  if (!offlineEnabled()) return null;
  const db = await openDb();
  const row = await new Promise((resolve, reject) => {
    const tx = db.transaction('cache', 'readonly');
    const request = tx.objectStore('cache').get(key);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return row;
};

export const getMeta = async (key) => {
  if (!offlineEnabled()) return null;
  const db = await openDb();
  const row = await requestToPromise(
    db.transaction('meta', 'readonly').objectStore('meta').get(key)
  );
  db.close();
  return row?.value ?? null;
};

export const setMeta = async (key, value) => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
};

export const listOutbox = async () => {
  if (!offlineEnabled()) return [];
  const db = await openDb();
  const rows = await requestToPromise(db.transaction('outbox', 'readonly').objectStore('outbox').getAll());
  db.close();
  return (rows ?? []).sort((a, b) => String(a.queuedAt).localeCompare(String(b.queuedAt)));
};

export const enqueue = async (item) => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  const cached = await requestToPromise(db.transaction('cache', 'readonly').objectStore('cache').getAll());
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['outbox', 'cache'], 'readwrite');
    tx.objectStore('outbox').put(item);
    const cacheStore = tx.objectStore('cache');
    for (const row of cached ?? []) {
      const next = patchCachedBody(row, item);
      if (next) cacheStore.put({ ...row, body: next });
    }
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notify();
};

export const saveOutboxItem = async (item) => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite');
    tx.objectStore('outbox').put(item);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notify();
};

export const removeOutboxItem = async (id) => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('outbox', 'readwrite');
    tx.objectStore('outbox').delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notify();
};

/** Removes the offline copy, including anything still waiting to sync. */
export const clearOffline = async () => {
  if (!offlineEnabled()) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['cache', 'outbox', 'meta'], 'readwrite');
    tx.objectStore('cache').clear();
    tx.objectStore('outbox').clear();
    tx.objectStore('meta').clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  notify();
};
