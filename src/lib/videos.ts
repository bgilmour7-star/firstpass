// Video links on drills (decision 0069). A coach opens a video in a new tab; Firstpass never
// embeds a player. Only YouTube gets a thumbnail (served through next/image, so a coach's browser
// never talks to Google until they tap play); any other https link gets a plain play tile.

export const MAX_VIDEOS = 5;
export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export type VideoProvider = 'youtube' | 'other';
export type ParsedVideo = { url: string; provider: VideoProvider; videoId?: string; host: string };

const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com']);

/** "54", "54s", "1m30s" or "1h2m3s" as seconds. Anything else is no start time. */
function seconds(v: string | null): number | null {
  if (!v) return null;
  if (/^\d+$/.test(v)) return Number(v);
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!m || !(m[1] || m[2] || m[3])) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/**
 * Reads a pasted link. Returns null unless it is a full https link. YouTube links in any common form
 * (watch, youtu.be, shorts, embed, live) are rewritten to one canonical watch URL, keeping a start time.
 */
export function parseVideoUrl(raw: string): ParsedVideo | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');

  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (YOUTUBE_HOSTS.has(host)) {
    const [, kind, rest] = u.pathname.split('/');
    id = kind === 'watch' ? u.searchParams.get('v') : kind && ['shorts', 'embed', 'live', 'v'].includes(kind) ? (rest ?? null) : null;
  }
  if (id && VIDEO_ID.test(id)) {
    const t = seconds(u.searchParams.get('t') ?? u.searchParams.get('start'));
    return { url: `https://www.youtube.com/watch?v=${id}${t ? `&t=${t}s` : ''}`, provider: 'youtube', videoId: id, host: 'youtube.com' };
  }
  if (host === 'youtu.be' || YOUTUBE_HOSTS.has(host)) return null; // a YouTube page that isn't a video
  return { url: u.toString().slice(0, 500), provider: 'other', host };
}

/** The thumbnail address for a YouTube id. The 4:3 image has black bars; the tile crops them. */
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export type LinkKind = 'video' | 'page';
export type ClassifiedLink = { url: string; kind: LinkKind; provider: VideoProvider; videoId?: string };

/** A link on a drill request: a video (YouTube or Vimeo) or a page (web page or PDF). Null unless full https. */
export function classifyLink(raw: string): ClassifiedLink | null {
  const p = parseVideoUrl(raw);
  if (!p) return null;
  const video = p.provider === 'youtube' || p.host === 'vimeo.com' || p.host === 'player.vimeo.com';
  return { url: p.url, kind: video ? 'video' : 'page', provider: p.provider, ...(p.videoId ? { videoId: p.videoId } : {}) };
}
