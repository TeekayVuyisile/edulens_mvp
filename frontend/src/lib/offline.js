// What a teacher's device may keep so classwork continues without a signal.
// Learner data stays in IndexedDB (cleared on sign-out), not in the service worker.

export const CACHE_MS = 14 * 24 * 60 * 60 * 1000;

const pathOf = (url = '') => {
  const path = url.split('?')[0];
  return path.startsWith('http') ? new URL(path).pathname : path;
};

/** GETs whose JSON can be shown again while offline. Messaging is never cached. */
export const isCacheableGet = (url) => {
  const path = pathOf(url);
  return (
    path === '/api/auth/profile'
    || path.startsWith('/api/teacher/classes')
    || path.startsWith('/api/teacher/learners')
    || path.startsWith('/api/teacher/literacy/')
    || path.startsWith('/api/teacher/activities')
    || path.startsWith('/api/teacher/assessments')
    || path.startsWith('/api/teacher/reading-groups')
    || path === '/api/teacher/phonics/pack'
    || path.startsWith('/api/parent/children')
    || path === '/api/parent/phonics/pack'
  );
};

/** Writes that are safe to send again later. */
export const isQueueableWrite = (method, url) => {
  const verb = (method || 'get').toLowerCase();
  const path = pathOf(url);
  if (verb === 'post' && path === '/api/teacher/literacy/assessments') return true;
  if (verb === 'put' && /^\/api\/teacher\/assessments\/[^/]+\/marks$/.test(path)) return true;
  if (verb === 'put' && /^\/api\/teacher\/pathways\/[^/]+\/steps\/[^/]+$/.test(path)) return true;
  if (verb === 'post' && /^\/api\/teacher\/reading-groups\/[^/]+\/activities\/[^/]+\/done$/.test(path)) return true;
  if (verb === 'post' && /^\/api\/teacher\/learners\/[^/]+\/phonics\/sessions$/.test(path)) return true;
  if (verb === 'post' && /^\/api\/parent\/children\/[^/]+\/phonics\/sessions$/.test(path)) return true;
  return false;
};

export const cacheKey = (method, url, params) => {
  const query = params && typeof params === 'object'
    ? new URLSearchParams(
      Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .sort(([a], [b]) => a.localeCompare(b))
    ).toString()
    : '';
  return `${(method || 'get').toLowerCase()} ${pathOf(url)}${query ? `?${query}` : ''}`;
};

export const isCacheExpired = (signedInAt, now = Date.now()) =>
  typeof signedInAt === 'number' && now - signedInAt > CACHE_MS;

const asObject = (body) => {
  if (body == null) return null;
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body;
};

/** A queued mark matches the one already stored, so a retry is not a real conflict. */
export const sameQueuedMark = (conflict) => {
  const saved = conflict.saved?.marks_obtained ?? null;
  const yours = conflict.yours?.marks_obtained ?? null;
  const savedNumber = saved == null ? null : Number(saved);
  const yoursNumber = yours == null ? null : Number(yours);
  const savedNote = conflict.saved?.teacher_feedback || null;
  const yoursNote = conflict.yours?.teacher_feedback || null;
  return savedNumber === yoursNumber && savedNote === yoursNote;
};

/**
 * Reflect a queued write in a cached GET so the screen matches what the teacher
 * just entered. `record` is `{ key, body }`. Returns the next body, or null.
 */
export const patchCachedBody = (record, { method, url, body }) => {
  const payload = asObject(body);
  const envelope = record?.body;
  if (!envelope?.data || !payload) return null;
  const verb = (method || '').toLowerCase();
  const path = pathOf(url);

  const marksUrl = path.match(/^\/api\/teacher\/assessments\/([^/]+)\/marks$/);
  if (verb === 'put' && marksUrl && record.key.includes(`/assessments/${marksUrl[1]}/marks`)) {
    const rows = envelope.data.marks;
    const total = Number(envelope.data.assessment?.total_marks);
    if (!Array.isArray(rows)) return null;
    for (const change of payload.marks ?? []) {
      const row = rows.find((item) => item.learner_id === change.learner_id);
      if (!row) continue;
      row.marks_obtained = change.marks_obtained;
      row.teacher_feedback = change.teacher_feedback;
      row.percentage = change.marks_obtained == null || !Number.isFinite(total) || total === 0
        ? null
        : Math.round((Number(change.marks_obtained) / total) * 1000) / 10;
    }
    return envelope;
  }

  const stepUrl = path.match(/^\/api\/teacher\/pathways\/([^/]+)\/steps\/([^/]+)$/);
  if (verb === 'put' && stepUrl) {
    const pathway = envelope.data.pathway;
    if (pathway?.pathway_id !== stepUrl[1]) return null;
    const step = pathway.steps?.find((item) => item.step_id === stepUrl[2]);
    if (!step) return null;
    if (payload.status) step.status = payload.status;
    if (payload.note !== undefined) step.note = payload.note;
    return envelope;
  }
  return null;
};

/** Drop the updated_at check so a teacher's chosen marks overwrite the stored ones. */
export const withoutMarkStamp = (body) => {
  const payload = asObject(body);
  if (!payload?.marks) return payload;
  return {
    ...payload,
    marks: payload.marks.map((mark) => {
      const next = { ...mark };
      delete next.updated_at;
      return next;
    }),
  };
};
