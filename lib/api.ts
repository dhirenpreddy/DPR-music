import forge from 'node-forge';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { NormalizedSong, QualityStream, Playlist } from './types';

// Public CORS-enabled & same-origin JioSaavn REST APIs for web browsers (and fallback for native)
interface RestApiBackend {
  baseUrl: string;
  songByIdPath: (id: string) => string;
}

function isNativePlatform(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

function getWebApiBackends(): RestApiBackend[] {
  const backends: RestApiBackend[] = [];
  const isBrowser = typeof window !== 'undefined';
  const hostname = isBrowser ? window.location.hostname : '';
  const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
  const isHttpWebOrigin =
    isBrowser &&
    !isNativePlatform() &&
    (window.location.protocol === 'https:' || window.location.protocol === 'http:') &&
    !isLocalHost;

  // Same-origin Vercel rewrites first on deployed web (zero CORS, immune to 3rd-party blockers)
  if (isHttpWebOrigin) {
    backends.push(
      {
        baseUrl: '/saavn-api',
        songByIdPath: (id: string) => `/songs/${id}`,
      },
      {
        baseUrl: '/saavn-mirror',
        songByIdPath: (id: string) => `/songs?id=${encodeURIComponent(id)}`,
      }
    );
  }

  // Direct CORS-enabled REST backends (work from localhost, deployed web, and native fallback)
  backends.push(
    {
      baseUrl: 'https://saavn.sumit.co/api',
      songByIdPath: (id: string) => `/songs/${id}`,
    },
    {
      baseUrl: 'https://jiosaavn-api-privatecvc2.vercel.app',
      songByIdPath: (id: string) => `/songs?id=${encodeURIComponent(id)}`,
    }
  );

  // Optional custom backend (skip localhost when deployed on a public origin)
  const customBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (customBase && (isLocalHost || !customBase.includes('localhost'))) {
    backends.push({
      baseUrl: `${customBase.replace(/\/+$/, '')}/api`,
      songByIdPath: (id: string) => `/songs/${id}`,
    });
  }

  return backends;
}

async function fetchJsonFromRestBackends<T>(
  buildPath: (backend: RestApiBackend) => string,
  timeoutMs = 6000
): Promise<T | null> {
  const backends = getWebApiBackends();
  for (const backend of backends) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const url = `${backend.baseUrl}${buildPath(backend)}`;
      // Keep simple GET with no custom headers so cross-origin requests avoid CORS preflight
      const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.includes('json')) continue;
      const json = await res.json();
      if (json && (json.success || json.status === 'SUCCESS' || json.data)) {
        return json as T;
      }
    } catch {
      // Try next backend
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

export function sanitizeUrl(url?: string): string {
  if (!url) return '';
  return url.replace(/^http:\/\//i, 'https://');
}

// Decode HTML entities commonly present in JioSaavn metadata
export function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Clean movie/soundtrack prefixes
export function cleanTitle(title: string): string {
  const decoded = decodeHtmlEntities(title);
  return decoded
    .replace(/\(From\s+.*?\)/gi, '')
    .replace(/From\s+".*?"/gi, '')
    .replace(/\(Soundtrack.*?\)/gi, '')
    .replace(/\(Original.*?\)/gi, '')
    .trim();
}

/**
 * Decrypts JioSaavn DES-ECB encrypted media URL into direct 320kbps, 160kbps, 96kbps CDN streams
 */
export function decryptMediaUrl(encrypted?: string): QualityStream[] {
  if (!encrypted) return [];
  try {
    const key = '38346591';
    const iv = '00000000';
    const enc = forge.util.decode64(encrypted);
    const decipher = forge.cipher.createDecipher('DES-ECB', forge.util.createBuffer(key));
    decipher.start({ iv: forge.util.createBuffer(iv) });
    decipher.update(forge.util.createBuffer(enc));
    decipher.finish();
    const raw = decipher.output.getBytes();
    if (!raw || (!raw.includes('.mp4') && !raw.includes('.mp3') && !raw.includes('saavncdn'))) {
      return [];
    }

    const qualities = [
      { quality: '320kbps', id: '_320' },
      { quality: '160kbps', id: '_160' },
      { quality: '96kbps', id: '_96' },
      { quality: '48kbps', id: '_48' },
      { quality: '12kbps', id: '_12' }
    ];

    return qualities.map((q) => ({
      quality: q.quality,
      url: raw.replace('_96', q.id).replace(/^http:\/\//i, 'https://')
    }));
  } catch (err) {
    console.warn('Media URL decryption failed:', err);
    return [];
  }
}

// Normalize raw JioSaavn or API song object into strict NormalizedSong
export function normalizeSong(raw: any): NormalizedSong {
  const rawTitle = raw.name || raw.title || 'Unknown Title';
  const title = cleanTitle(rawTitle);

  // Extract artists list
  let primaryArtists: string[] = [];
  if (Array.isArray(raw.artists?.primary)) {
    primaryArtists = raw.artists.primary.map((a: any) => decodeHtmlEntities(a.name || ''));
  } else if (Array.isArray(raw.more_info?.artistMap?.primary_artists)) {
    primaryArtists = raw.more_info.artistMap.primary_artists.map((a: any) => decodeHtmlEntities(a.name || ''));
  }

  let allArtists: string[] = primaryArtists;
  if (Array.isArray(raw.artists?.all)) {
    allArtists = raw.artists.all.map((a: any) => decodeHtmlEntities(a.name || ''));
  } else if (Array.isArray(raw.more_info?.artistMap?.artists)) {
    allArtists = raw.more_info.artistMap.artists.map((a: any) => decodeHtmlEntities(a.name || ''));
  }

  let artistString = primaryArtists.length > 0 ? primaryArtists.join(', ') : '';
  if (!artistString) {
    artistString = raw.primaryArtists || raw.subtitle || raw.more_info?.music || 'Unknown Artist';
  }
  artistString = decodeHtmlEntities(artistString);

  // Extract HD album image (500x500)
  let image = '/placeholder.png';
  if (Array.isArray(raw.image) && raw.image.length > 0) {
    const highest = raw.image.find((img: any) => img.quality === '500x500') || raw.image[raw.image.length - 1];
    image = sanitizeUrl(highest?.url || highest?.link);
  } else if (typeof raw.image === 'string') {
    image = sanitizeUrl(raw.image.replace(/150x150|50x50/g, '500x500'));
  }

  // Audio streams: extract from backend downloadUrl or decrypt encrypted_media_url directly
  let streamUrls: QualityStream[] = [];
  if (Array.isArray(raw.downloadUrl) && raw.downloadUrl.length > 0) {
    raw.downloadUrl.forEach((item: any) => {
      const u = sanitizeUrl(item.url || item.link);
      if (u) {
        streamUrls.push({
          quality: item.quality || 'unknown',
          url: u,
        });
      }
    });
  } else if (raw.more_info?.encrypted_media_url) {
    streamUrls = decryptMediaUrl(raw.more_info.encrypted_media_url);
  }

  // Default playback stream: pick 320kbps -> 160kbps -> 96kbps -> first available
  const preferredQualities = ['320kbps', '160kbps', '96kbps', '48kbps', '12kbps'];
  let activeUrl = '';
  for (const q of preferredQualities) {
    const match = streamUrls.find((s) => s.quality === q);
    if (match) {
      activeUrl = match.url;
      break;
    }
  }
  if (!activeUrl && streamUrls.length > 0) {
    activeUrl = streamUrls[0].url;
  }

  const durationVal = typeof raw.duration === 'number'
    ? raw.duration
    : (parseInt(raw.duration || raw.more_info?.duration || '0', 10) || 0);

  return {
    id: String(raw.id),
    title,
    artist: artistString,
    artists: allArtists.length > 0 ? allArtists : [artistString],
    album: {
      id: raw.album?.id || raw.more_info?.album_id || null,
      name: raw.album?.name ? decodeHtmlEntities(raw.album.name) : (raw.more_info?.album ? decodeHtmlEntities(raw.more_info.album) : null),
      url: raw.album?.url || raw.more_info?.album_url || null,
    },
    image,
    duration: durationVal,
    streamUrls,
    url: activeUrl,
    hasLyrics: Boolean(raw.hasLyrics || raw.more_info?.has_lyrics === 'true'),
    lyricsId: raw.lyricsId ? String(raw.lyricsId) : (raw.more_info?.lyrics_id ? String(raw.more_info.lyrics_id) : null),
    language: raw.language || 'english',
    year: raw.year ? String(raw.year) : (raw.more_info?.release_date || null),
  };
}

/**
 * Universal JioSaavn fetcher:
 * 1. On Android Native (APK): Uses CapacitorHttp natively with ZERO CORS restrictions directly to JioSaavn
 * 2. On Web PC Browser: Tries local dev server (port 3001) first, then direct fetch / CORS proxy
 */
async function callJioSaavnApi(callName: string, params: Record<string, string>): Promise<any> {
  const queryParams: Record<string, string> = {
    __call: callName,
    _format: 'json',
    _marker: '0',
    api_version: '4',
    ctx: 'web6dot0',
    ...params,
  };

  const isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform();

  // 1. Android Native execution via CapacitorHttp (Pure Native Android Network Stack)
  if (isNative) {
    try {
      const res = await CapacitorHttp.get({
        url: 'https://www.jiosaavn.com/api.php',
        params: queryParams,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
          Accept: 'application/json, text/plain, */*',
        },
      });

      const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (data) return data;
    } catch (nativeErr) {
      console.warn('CapacitorHttp native call failed, falling back:', nativeErr);
    }
  }

  // 2. Web browser: check if local Node API server (jiosaavn-api) is reachable
  const sp = new URLSearchParams(queryParams);
  const directUrl = `https://www.jiosaavn.com/api.php?${sp.toString()}`;

  // Direct fetch (works on non-CORS environments or when CapacitorHttp auto-patches)
  try {
    const res = await fetch(directUrl, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const text = await res.text();
      return JSON.parse(text);
    }
  } catch {}

  // Web CORS fallback proxy
  try {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(directUrl)}`;
    const res = await fetch(proxyUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      return await res.json();
    }
  } catch {}

  throw new Error(`Failed to fetch JioSaavn API endpoint: ${callName}`);
}

// ---------------- PUBLIC API CLIENT ----------------

export async function searchSongs(query: string, page = 1, limit = 30): Promise<NormalizedSong[]> {
  if (!query || !query.trim()) return [];
  const trimmed = query.trim();
  const safePage = page <= 0 ? 1 : page;

  // On Android native APK, try direct JioSaavn API via CapacitorHttp first
  if (isNativePlatform()) {
    try {
      const data = await callJioSaavnApi('search.getResults', {
        q: trimmed,
        p: String(safePage),
        n: String(limit),
      });

      const rawList = data?.results || (Array.isArray(data) ? data : []);
      const normalized = rawList.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
      if (normalized.length > 0) return normalized;
    } catch (err) {
      console.warn('Direct searchSongs failed, trying REST fallback:', err);
    }
  }

  // Web browsers & fallback: query same-origin / CORS-enabled JioSaavn REST APIs
  const json = await fetchJsonFromRestBackends<any>(
    () => `/search/songs?query=${encodeURIComponent(trimmed)}&page=${safePage}&limit=${limit}`
  );
  const rawList = json?.data?.results || [];
  return rawList.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
}

export async function getSongById(id: string): Promise<NormalizedSong | null> {
  if (!id) return null;

  if (isNativePlatform()) {
    try {
      const data = await callJioSaavnApi('song.getDetails', { pids: id });
      const rawSong = Array.isArray(data?.songs) ? data.songs[0] : (data?.[id] || data);
      if (rawSong) return normalizeSong(rawSong);
    } catch (err) {
      console.warn(`getSongById direct failed (${id}):`, err);
    }
  }

  const json = await fetchJsonFromRestBackends<any>((b) => b.songByIdPath(id));
  const raw = Array.isArray(json?.data) ? json.data[0] : json?.data;
  if (raw) return normalizeSong(raw);

  return null;
}

export async function getSongSuggestions(songId: string, limit = 10): Promise<NormalizedSong[]> {
  if (!songId) return [];

  try {
    const song = await getSongById(songId);
    if (song) {
      // Find similar songs by artist or title
      const searchQuery = song.artists?.[0] || song.artist || song.title;
      const suggestions = await searchSongs(searchQuery, 0, limit + 2);
      return suggestions.filter((s) => s.id !== songId).slice(0, limit);
    }
  } catch (err) {
    console.warn(`getSongSuggestions failed (${songId}):`, err);
  }

  return [];
}

export async function searchPlaylists(query: string, page = 1, limit = 20): Promise<Playlist[]> {
  if (!query || !query.trim()) return [];
  const trimmed = query.trim();
  const safePage = page <= 0 ? 1 : page;

  if (isNativePlatform()) {
    try {
      const data = await callJioSaavnApi('search.getPlaylistResults', {
        q: trimmed,
        p: String(safePage),
        n: String(limit),
      });

      const rawList = data?.results || [];
      if (rawList.length > 0) {
        return rawList.map((item: any) => {
          let cover = '/placeholder.png';
          if (typeof item.image === 'string') {
            cover = sanitizeUrl(item.image.replace(/150x150|50x50/g, '500x500'));
          }

          return {
            id: String(item.id),
            name: decodeHtmlEntities(item.title || item.name || 'Untitled Playlist'),
            description: `${item.more_info?.song_count || item.numsongs || 0} Songs • ${
              item.more_info?.language ? item.more_info.language.toUpperCase() : 'Playlist'
            }`,
            coverImage: cover,
            createdAt: Date.now(),
            songIds: [],
            songs: [],
          };
        });
      }
    } catch (err) {
      console.warn('searchPlaylists direct failed:', err);
    }
  }

  const json = await fetchJsonFromRestBackends<any>(
    () => `/search/playlists?query=${encodeURIComponent(trimmed)}&page=${safePage}&limit=${limit}`
  );
  const rawList = json?.data?.results || [];
  return rawList.map((item: any) => {
    const img = Array.isArray(item.image)
      ? item.image[item.image.length - 1]?.url || item.image[item.image.length - 1]?.link
      : item.image;
    return {
      id: String(item.id),
      name: decodeHtmlEntities(item.name || item.title || 'Untitled Playlist'),
      description: `${item.songCount || 0} Songs • Playlist`,
      coverImage: sanitizeUrl(img || '/placeholder.png'),
      createdAt: Date.now(),
      songIds: [],
      songs: [],
    };
  });
}

export async function getOnlinePlaylistById(id: string, limit = 50): Promise<Playlist | null> {
  if (!id) return null;

  if (isNativePlatform()) {
    try {
      const data = await callJioSaavnApi('playlist.getDetails', {
        listid: id,
        n: String(limit),
        p: '1',
      });

      if (data) {
        const rawSongs = Array.isArray(data.list) ? data.list : (Array.isArray(data.songs) ? data.songs : []);
        const normalizedSongs = rawSongs.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);

        if (normalizedSongs.length > 0) {
          let cover = '/placeholder.png';
          if (typeof data.image === 'string') {
            cover = sanitizeUrl(data.image.replace(/150x150|50x50/g, '500x500'));
          } else if (normalizedSongs[0]?.image) {
            cover = normalizedSongs[0].image;
          }

          return {
            id: String(data.id),
            name: decodeHtmlEntities(data.title || data.name || 'Untitled Playlist'),
            description: decodeHtmlEntities(
              data.header_desc || data.description || `${normalizedSongs.length} Songs • Curated Playlist`
            ),
            coverImage: cover,
            createdAt: Date.now(),
            songIds: normalizedSongs.map((s: NormalizedSong) => s.id),
            songs: normalizedSongs,
          };
        }
      }
    } catch (err) {
      console.warn(`getOnlinePlaylistById direct failed (${id}):`, err);
    }
  }

  const json = await fetchJsonFromRestBackends<any>(
    () => `/playlists?id=${encodeURIComponent(id)}&limit=${limit}`
  );
  const data = json?.data;
  if (data) {
    const rawSongs = Array.isArray(data.songs) ? data.songs : [];
    const normalizedSongs = rawSongs.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
    const img = Array.isArray(data.image)
      ? data.image[data.image.length - 1]?.url || data.image[data.image.length - 1]?.link
      : data.image;
    return {
      id: String(data.id),
      name: decodeHtmlEntities(data.name || data.title || 'Untitled Playlist'),
      description: decodeHtmlEntities(data.description || `${normalizedSongs.length} Songs`),
      coverImage: sanitizeUrl(img) || normalizedSongs[0]?.image || '/placeholder.png',
      createdAt: Date.now(),
      songIds: normalizedSongs.map((s: NormalizedSong) => s.id),
      songs: normalizedSongs,
    };
  }

  return null;
}

// ---------------- SPOTIFY PLAYLIST IMPORTER ----------------

export interface SpotifyResolveResult {
  success: boolean;
  isPrivate?: boolean;
  message?: string;
  data?: {
    type: string;
    id: string;
    title: string;
    cover: string;
    trackCount: number;
    tracks: { title: string; artist: string; duration?: number }[];
  };
}

export function parseSpotifyUrl(
  url: string
): { type: 'playlist' | 'album' | 'track'; id: string } | null {
  const m = url
    .trim()
    .match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track)\/([A-Za-z0-9]+)/i);
  if (!m) return null;
  return { type: m[1].toLowerCase() as 'playlist' | 'album' | 'track', id: m[2] };
}

// Shape of the (undocumented) JSON Spotify embeds in its public embed pages. Everything is optional on purpose.
interface SpotifyEmbedEntity {
  title?: string;
  name?: string;
  duration?: number;
  artists?: { name?: string }[];
  coverArt?: { sources?: { url?: string }[] };
  visualIdentity?: { image?: { url?: string }[] };
  trackList?: { title?: string; subtitle?: string; duration?: number }[];
}

const BROWSER_UA =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

/** GET a page as text: native HTTP on the APK (no CORS), direct fetch then a CORS proxy on the web. */
async function fetchPageText(url: string): Promise<string> {
  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml' },
      responseType: 'text',
    });
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
  }

  try {
    const res = await fetch(url, { headers: { Accept: 'text/html' } });
    if (res.ok) return await res.text();
  } catch {}

  const proxied = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`);
  return await proxied.text();
}

const SPOTIFY_PRIVATE_MESSAGE =
  "Spotify didn't share any tracks for this link. The playlist is probably private or empty. " +
  'In Spotify tap "..." > "Make public" and try again, or use the Paste Tracks tab.';

/**
 * Resolves a public Spotify playlist/album/track link into a list of {title, artist, duration}.
 * Runs entirely on-device via Spotify's public embed page, so no backend server is needed.
 */
export async function resolveSpotifyLink(url: string): Promise<SpotifyResolveResult> {
  const parsed = parseSpotifyUrl(url);
  if (!parsed) {
    return { success: false, message: 'That does not look like a Spotify playlist, album or track link.' };
  }

  try {
    const html = await fetchPageText(`https://open.spotify.com/embed/${parsed.type}/${parsed.id}`);
    const nextData = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!nextData) {
      return { success: false, isPrivate: true, message: SPOTIFY_PRIVATE_MESSAGE };
    }

    const entity: SpotifyEmbedEntity | undefined = JSON.parse(nextData[1])?.props?.pageProps?.state?.data?.entity;
    if (!entity) {
      return { success: false, isPrivate: true, message: SPOTIFY_PRIVATE_MESSAGE };
    }

    let tracks: { title: string; artist: string; duration?: number }[] = [];
    if (Array.isArray(entity.trackList)) {
      tracks = entity.trackList
        .filter((t) => Boolean(t.title))
        .map((t) => ({
          title: decodeHtmlEntities(t.title || ''),
          artist: decodeHtmlEntities(t.subtitle || ''),
          duration: typeof t.duration === 'number' ? Math.round(t.duration / 1000) : undefined,
        }));
    } else if (parsed.type === 'track' && (entity.name || entity.title)) {
      tracks = [
        {
          title: decodeHtmlEntities(entity.name || entity.title || ''),
          artist: (entity.artists || []).map((a) => a.name || '').filter(Boolean).join(', '),
          duration: typeof entity.duration === 'number' ? Math.round(entity.duration / 1000) : undefined,
        },
      ];
    }

    if (tracks.length === 0) {
      return { success: false, isPrivate: true, message: SPOTIFY_PRIVATE_MESSAGE };
    }

    return {
      success: true,
      data: {
        type: parsed.type,
        id: parsed.id,
        title: decodeHtmlEntities(entity.title || entity.name || 'Imported Spotify Playlist'),
        cover: entity.coverArt?.sources?.[0]?.url || entity.visualIdentity?.image?.[0]?.url || '',
        trackCount: tracks.length,
        tracks,
      },
    };
  } catch (err: unknown) {
    console.warn('On-device Spotify resolve failed, trying local dev backend:', err);
  }

  // Last resort for browser development: a local resolver service if configured
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    try {
      const base = process.env.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, '');
      const res = await fetch(`${base}/api/spotify/resolve?url=${encodeURIComponent(url.trim())}`);
      return await res.json();
    } catch (err: unknown) {
      const error = err as Error;
      return {
        success: false,
        message: error.message || 'Could not reach Spotify. Check your connection and try again.',
      };
    }
  }
  return {
    success: false,
    message: 'Could not reach Spotify. Check your connection and try again.',
  };
}

function matchTokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ') // drop "(feat. X)", "[Remastered]" etc.
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Share of `needles` that also appear in `haystack` (0..1). */
function tokenOverlap(needles: string[], haystack: string[]): number {
  if (needles.length === 0) return 0;
  const set = new Set(haystack);
  return needles.filter((t) => set.has(t)).length / needles.length;
}

/** Picks the search result that best matches a Spotify track by title, artist and duration. */
export function pickBestMatch(
  track: { title: string; artist: string; duration?: number },
  candidates: NormalizedSong[]
): NormalizedSong | null {
  if (candidates.length === 0) return null;

  const titleTokens = matchTokens(track.title);
  const artistTokens = matchTokens(track.artist);

  let best = candidates[0];
  let bestScore = -Infinity;

  for (const c of candidates) {
    let score = 3 * tokenOverlap(titleTokens, matchTokens(c.title));
    score += 2 * tokenOverlap(artistTokens, matchTokens(`${c.artist} ${c.artists.join(' ')}`));

    if (track.duration && c.duration) {
      const diff = Math.abs(track.duration - c.duration);
      if (diff <= 5) score += 1;
      else if (diff > 25) score -= 1;
    }

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best;
}

/** Finds a playable match for one Spotify track, or null. */
export async function matchSpotifyTrack(track: {
  title: string;
  artist: string;
  duration?: number;
}): Promise<NormalizedSong | null> {
  try {
    let candidates = await searchSongs(`${track.title} ${track.artist}`.trim(), 0, 8);
    if (candidates.length === 0) {
      candidates = await searchSongs(track.title, 0, 8);
    }
    return pickBestMatch(track, candidates);
  } catch {
    return null;
  }
}

export async function importFromSpotifyTracks(
  tracks: { title: string; artist: string; duration?: number }[],
  onProgress?: (completed: number, total: number) => void
): Promise<NormalizedSong[]> {
  const matched: (NormalizedSong | null)[] = new Array(tracks.length).fill(null);
  let completed = 0;
  let cursor = 0;

  // A few lookups in flight at once keeps big playlists fast without hammering the API
  const worker = async () => {
    while (cursor < tracks.length) {
      const i = cursor++;
      matched[i] = await matchSpotifyTrack(tracks[i]);
      completed++;
      onProgress?.(completed, tracks.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, tracks.length) }, worker));

  // Keep Spotify's order, drop misses and duplicates
  const seenIds = new Set<string>();
  const results: NormalizedSong[] = [];
  for (const song of matched) {
    if (song && !seenIds.has(song.id)) {
      seenIds.add(song.id);
      results.push(song);
    }
  }
  return results;
}

export async function importFromSpotifyText(
  rawText: string,
  onProgress?: (completed: number, total: number) => void
): Promise<NormalizedSong[]> {
  if (!rawText || !rawText.trim()) return [];

  const htmlNextData = rawText.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (htmlNextData) {
    try {
      const data = JSON.parse(htmlNextData[1]);
      const entity = data.props?.pageProps?.state?.data?.entity;
      if (Array.isArray(entity?.trackList)) {
        const tracks = entity.trackList
          .map((t: any) => ({
            title: t.title || '',
            artist: t.subtitle || '',
          }))
          .filter((t: any) => Boolean(t.title));

        if (tracks.length > 0) {
          return importFromSpotifyTracks(tracks, onProgress);
        }
      }
    } catch {}
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('<!DOCTYPE'));

  const parsedQueries: string[] = [];

  for (const line of lines) {
    if (line.includes('\t')) {
      const parts = line.split('\t').map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        parsedQueries.push(`${parts[0]} ${parts[1]}`);
        continue;
      }
    }

    let clean = line.replace(/^\d+[\.\-\s]+/, '').trim();
    clean = clean.replace(/\b\d+:\d+\b/, '').trim();
    clean = clean.replace(/\bE\b$/, '').trim();

    if (clean.length > 2) {
      parsedQueries.push(clean);
    }
  }

  const results: NormalizedSong[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < parsedQueries.length; i++) {
    const q = parsedQueries[i];
    try {
      const matches = await searchSongs(q, 0, 3);
      if (matches.length > 0) {
        const best = matches[0];
        if (!seenIds.has(best.id)) {
          seenIds.add(best.id);
          results.push(best);
        }
      }
    } catch {}

    onProgress?.(i + 1, parsedQueries.length);
  }

  return results;
}