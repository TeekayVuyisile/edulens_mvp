// Sends queued classwork once the network is back, and remembers who is signed in.
import http from './http';
import { isCacheExpired, sameQueuedMark, withoutMarkStamp } from './offline';
import {
  clearOffline, getMeta, listOutbox, removeOutboxItem, saveOutboxItem, setMeta,
} from './offlineStore';

let running = false;

const bodyOf = (item) => (typeof item.body === 'string' ? JSON.parse(item.body) : item.body);

/** Remember this sign-in. A different person on a shared device starts from an empty cache. */
export const rememberSession = async (userId) => {
  const previous = await getMeta('userId');
  if (previous && previous !== userId) await clearOffline();
  const signedInAt = await getMeta('signedInAt');
  await setMeta('userId', userId);
  if (!signedInAt || previous !== userId) await setMeta('signedInAt', Date.now());
};

/** True when the cached learner data is older than the allowed time without a new sign-in. */
export const sessionCacheExpired = async (now = Date.now()) => isCacheExpired(await getMeta('signedInAt'), now);

const send = (item, body) => http.request({
  method: item.method,
  url: item.url,
  params: item.params,
  data: body,
  offlineReplay: true,
});

/** Replay the queue. Stops at the first network failure and leaves real conflicts for the teacher. */
export const replayOutbox = async () => {
  if (running || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  running = true;
  try {
    const items = await listOutbox();
    for (const item of items) {
      if (item.status === 'conflict') continue;
      try {
        await send(item, bodyOf(item));
        await removeOutboxItem(item.id);
      } catch (error) {
        if (!error.response) break;
        const conflicts = error.response.status === 409 ? error.response.data?.conflicts : null;
        if (conflicts?.length && conflicts.every(sameQueuedMark)) {
          await removeOutboxItem(item.id);
          continue;
        }
        await saveOutboxItem({
          ...item,
          status: error.response.status === 409 ? 'conflict' : 'failed',
          error: error.response.data?.message || 'Couldn’t sync this change',
          conflict: conflicts ? error.response.data : null,
        });
      }
    }
  } finally {
    running = false;
  }
};

/** The teacher chose to keep their marks, or to drop them and keep the saved ones. */
export const resolveConflict = async (item, choice) => {
  if (choice === 'saved') {
    await removeOutboxItem(item.id);
    return;
  }
  try {
    await send(item, withoutMarkStamp(bodyOf(item)));
    await removeOutboxItem(item.id);
  } catch (error) {
    await saveOutboxItem({
      ...item,
      status: 'failed',
      error: error.response?.data?.message || 'Couldn’t sync this change',
      conflict: null,
    });
  }
};
