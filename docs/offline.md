# Offline classwork

A teacher can keep working when the school’s connection drops. The app shell is cached for production installs. Learner records stay in the browser’s own database (IndexedDB), never in the service worker, so signing out can delete them.

## What works offline

- Opening classes, learners, assessments, reading forms, activities, pathways and reading groups that were opened while online.
- Saving a reading assessment. The result stays on the review screen (“Saved on this device”) until it can be sent. The sitting’s own id means sending it again does not create a second result.
- Entering marks.
- Ticking a pathway step, including marking a group activity done.

Messages and announcements stay online. A parent’s phone keeps the phonics games and a short practice score for their own children, and deletes that copy on sign-out.

## Sync

Each saved change waits in a queue with the time it was made. When the device is online again, the queue is sent in order. The banner says how many changes are waiting, and **Sync now** sends them immediately.

Marks send the time they were last saved. If someone else changed the same mark, the teacher sees both versions and chooses. Choosing their own marks sends them again without that check. If the saved mark is already what they typed, the queue drops it (the first send had succeeded and the reply was lost).

Other writes are safe to send twice: a repeated reading assessment, pathway tick or group activity returns the record that was already stored.

## Shared devices

School devices are shared. Signing out deletes the offline copy, including changes that have not synced. If any are still waiting, the app asks first. A different person signing in on the same browser also starts from an empty copy.

The copy is removed 14 days after sign-in, even if nobody signs out. Opening the app after that asks for a new sign-in. The privacy notice says so.

## Where it lives

- `frontend/src/lib/offline.js` — which requests may be cached or queued, and how a queued mark is shown in the cached sheet.
- `frontend/src/lib/offlineStore.js` — the browser database.
- `frontend/src/lib/offlineSync.js` — sending the queue.
- `frontend/src/lib/http.js` — serves a cached page when a read fails, and queues a write that never reached the server.
- `frontend/src/components/offline/` — the banner, the mark choice, and the sign-out warning.
