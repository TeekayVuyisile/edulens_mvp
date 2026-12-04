// Video links on assessment resources (R1): YouTube, Vimeo and Google Drive links play
// inside Edulens instead of sending a teacher off to another site. Only links are
// supported; videos aren't uploaded, so they cost no storage and stream from the provider.
//
// Players use the providers' privacy-friendly addresses: youtube-nocookie.com (no
// cookies until play) and Vimeo with dnt=1 (do not track). These hosts are allowed in
// the API's content security policy (frame-src in app.js) and nothing else is.
// Keep frontend/src/lib/videoLinks.js in step.

export const VIDEO_PROVIDERS = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  drive: 'Google Drive',
};

/** Frame hosts the player may load (content security policy). */
export const VIDEO_FRAME_HOSTS = ['https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://drive.google.com'];

const YOUTUBE_ID = /^[\w-]{11}$/;

const parse = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * { provider, provider_name, embed_url } for a link to a video Edulens can play, or null.
 *   youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, youtube.com/embed/ID
 *   vimeo.com/123 (and vimeo.com/123/HASH for unlisted videos)
 *   drive.google.com/file/d/ID/view (shared "anyone with the link")
 */
export const videoFromUrl = (url) => {
  const u = parse(url);
  if (!u) return null;
  const host = u.hostname.replace(/^(www|m)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);

  let id = null;
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1];
  } else if (host === 'youtu.be') {
    id = parts[0];
  }
  if (id && YOUTUBE_ID.test(id)) {
    const start = Number.parseInt(u.searchParams.get('t') ?? u.searchParams.get('start') ?? '', 10);
    const query = Number.isFinite(start) && start > 0 ? `?start=${start}` : '';
    return { provider: 'youtube', provider_name: VIDEO_PROVIDERS.youtube, embed_url: `https://www.youtube-nocookie.com/embed/${id}${query}` };
  }

  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) {
    const hash = parts[1] && /^[\da-f]+$/i.test(parts[1]) ? `&h=${parts[1]}` : '';
    return { provider: 'vimeo', provider_name: VIDEO_PROVIDERS.vimeo, embed_url: `https://player.vimeo.com/video/${parts[0]}?dnt=1${hash}` };
  }

  if (host === 'drive.google.com' && parts[0] === 'file' && parts[1] === 'd' && /^[\w-]{10,}$/.test(parts[2] ?? '')) {
    return { provider: 'drive', provider_name: VIDEO_PROVIDERS.drive, embed_url: `https://drive.google.com/file/d/${parts[2]}/preview` };
  }
  return null;
};

/** A resource row with `video` filled in for playable links (null otherwise). */
export const withVideo = (resource) =>
  resource && { ...resource, video: resource.resource_url ? videoFromUrl(resource.resource_url) : null };
