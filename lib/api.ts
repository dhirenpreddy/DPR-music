import forge from 'node-forge';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { NormalizedSong, QualityStream, Playlist } from './types';

// Fallback hosts to try if running on PC dev server
const DEFAULT_PRIMARY = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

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

export async function searchSongs(query: string, page = 0, limit = 30): Promise<NormalizedSong[]> {
  if (!query || !query.trim()) return [];

  // Try direct JioSaavn API first (works natively on APK & web)
  try {
    const data = await callJioSaavnApi('search.getResults', {
      q: query.trim(),
      p: String(page),
      n: String(limit),
    });

    const rawList = data?.results || (Array.isArray(data) ? data : []);
    const normalized = rawList.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
    if (normalized.length > 0) return normalized;
  } catch (err) {
    console.warn('Direct searchSongs failed, trying local fallback:', err);
  }

  // Local PC dev backend fallback (for browser development)
  try {
    const res = await fetch(
      `${DEFAULT_PRIMARY}/api/search/songs?query=${encodeURIComponent(query.trim())}&page=${page}&limit=${limit}`,
      { headers: { Accept: 'application/json' }, cache: 'no-store' }
    );
    if (res.ok) {
      const json = await res.json();
      const rawList = json.data?.results || [];
      return rawList.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
    }
  } catch {}

  return [];
}

export async function getSongById(id: string): Promise<NormalizedSong | null> {
  if (!id) return null;

  try {
    const data = await callJioSaavnApi('song.getDetails', { pids: id });
    const rawSong = Array.isArray(data?.songs) ? data.songs[0] : (data?.[id] || data);
    if (rawSong) return normalizeSong(rawSong);
  } catch (err) {
    console.warn(`getSongById direct failed (${id}):`, err);
  }

  // Fallback to local dev server
  try {
    const res = await fetch(`${DEFAULT_PRIMARY}/api/songs/${id}`);
    if (res.ok) {
      const json = await res.json();
      const raw = Array.isArray(json.data) ? json.data[0] : json.data;
      if (raw) return normalizeSong(raw);
    }
  } catch {}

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

export async function searchPlaylists(query: string, page = 0, limit = 20): Promise<Playlist[]> {
  if (!query || !query.trim()) return [];

  try {
    const data = await callJioSaavnApi('search.getPlaylistResults', {
      q: query.trim(),
      p: String(page),
      n: String(limit),
    });

    const rawList = data?.results || [];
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
  } catch (err) {
    console.warn('searchPlaylists direct failed:', err);
  }

  // Fallback to local backend
  try {
    const res = await fetch(
      `${DEFAULT_PRIMARY}/api/search/playlists?query=${encodeURIComponent(query.trim())}&page=${page}&limit=${limit}`
    );
    if (res.ok) {
      const json = await res.json();
      const rawList = json.data?.results || [];
      return rawList.map((item: any) => ({
        id: String(item.id),
        name: decodeHtmlEntities(item.name || item.title || 'Untitled Playlist'),
        description: `${item.songCount || 0} Songs • Playlist`,
        coverImage: sanitizeUrl(item.image?.[item.image.length - 1]?.url || '/placeholder.png'),
        createdAt: Date.now(),
        songIds: [],
        songs: [],
      }));
    }
  } catch {}

  return [];
}

export async function getOnlinePlaylistById(id: string, limit = 50): Promise<Playlist | null> {
  if (!id) return null;

  try {
    const data = await callJioSaavnApi('playlist.getDetails', {
      listid: id,
      n: String(limit),
      p: '1',
    });

    if (data) {
      const rawSongs = Array.isArray(data.list) ? data.list : (Array.isArray(data.songs) ? data.songs : []);
      const normalizedSongs = rawSongs.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);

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
  } catch (err) {
    console.warn(`getOnlinePlaylistById direct failed (${id}):`, err);
  }

  // Fallback to local backend
  try {
    const res = await fetch(`${DEFAULT_PRIMARY}/api/playlists?id=${id}&limit=${limit}`);
    if (res.ok) {
      const json = await res.json();
      const data = json.data;
      if (data) {
        const rawSongs = Array.isArray(data.songs) ? data.songs : [];
        const normalizedSongs = rawSongs.map(normalizeSong).filter((s: NormalizedSong) => !!s.url);
        return {
          id: String(data.id),
          name: decodeHtmlEntities(data.name || 'Untitled Playlist'),
          description: decodeHtmlEntities(data.description || `${normalizedSongs.length} Songs`),
          coverImage: data.image?.[data.image.length - 1]?.url || normalizedSongs[0]?.image || '/placeholder.png',
          createdAt: Date.now(),
          songIds: normalizedSongs.map((s: NormalizedSong) => s.id),
          songs: normalizedSongs,
        };
      }
    }
  } catch {}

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

export async function resolveSpotifyLink(url: string): Promise<SpotifyResolveResult> {
  try {
    const res = await fetch(`${DEFAULT_PRIMARY}/api/spotify/resolve?url=${encodeURIComponent(url.trim())}`);
    const data = await res.json();
    return data;
  } catch (err: unknown) {
    const error = err as Error;
    return {
      success: false,
      message: error.message || 'Failed to connect to playlist resolver service',
    };
  }
}

export async function importFromSpotifyTracks(
  tracks: { title: string; artist: string }[],
  onProgress?: (completed: number, total: number) => void
): Promise<NormalizedSong[]> {
  const results: NormalizedSong[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    const query = `${t.title} ${t.artist}`.trim();
    try {
      const matches = await searchSongs(query, 0, 3);
      if (matches.length > 0) {
        const best = matches[0];
        if (!seenIds.has(best.id)) {
          seenIds.add(best.id);
          results.push(best);
        }
      }
    } catch {}

    onProgress?.(i + 1, tracks.length);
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