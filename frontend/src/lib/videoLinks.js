// Video links that play inside Edulens (R1). The server decides for saved resources
// (backend/src/services/videoLinks.js, returned as `video`); this copy only labels a
// link the teacher has just typed, before it's saved. Keep the two in step.

const YOUTUBE_ID = /^[\w-]{11}$/;

/** 'YouTube', 'Vimeo' or 'Google Drive' if Edulens can play this link, else null. */
export const videoProvider = (url) => {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = parts[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : null;
    return id && YOUTUBE_ID.test(id) ? 'YouTube' : null;
  }
  if (host === 'youtu.be') return YOUTUBE_ID.test(parts[0] ?? '') ? 'YouTube' : null;
  if (host === 'vimeo.com') return /^\d+$/.test(parts[0] ?? '') ? 'Vimeo' : null;
  if (host === 'drive.google.com') return parts[0] === 'file' && parts[1] === 'd' && /^[\w-]{10,}$/.test(parts[2] ?? '') ? 'Google Drive' : null;
  return null;
};
