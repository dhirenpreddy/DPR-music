import { NormalizedSong, Playlist } from './types';
import minePlaylistSeed from './minePlaylistSeed.json';

const DB_NAME = 'dpr_music_db';
const DB_VERSION = 1;

interface StoredSong {
  id: string;
  metadata: NormalizedSong;
  audioBlob: Blob;
  downloadedAt: number;
  sizeBytes: number;
}

let dbInstance: IDBDatabase | null = null;

// Initialize IndexedDB
export function initDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in browser'));
  }

  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Store for offline audio blobs & metadata
      if (!db.objectStoreNames.contains('songs')) {
        db.createObjectStore('songs', { keyPath: 'id' });
      }

      // Store for user playlists
      if (!db.objectStoreNames.contains('playlists')) {
        db.createObjectStore('playlists', { keyPath: 'id' });
      }

      // Store for liked songs IDs
      if (!db.objectStoreNames.contains('likes')) {
        db.createObjectStore('likes', { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };
  });
}

// Download a song and store its audio blob locally in IndexedDB
export async function downloadSong(
  song: NormalizedSong,
  onProgress?: (progressPercent: number) => void
): Promise<boolean> {
  try {
    // 1. Prevent duplicate downloads: check if already downloaded
    const alreadyDownloaded = await isSongDownloaded(song.id);
    if (alreadyDownloaded) {
      onProgress?.(100);
      return true;
    }

    const streamUrl = song.url || song.streamUrls?.[0]?.url;
    if (!streamUrl) {
      throw new Error('No stream URL available for download');
    }

    onProgress?.(10);

    const response = await fetch(streamUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch audio stream: ${response.statusText}`);
    }

    const contentLength = response.headers.get('content-length');
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

    let blob: Blob;
    if (response.body && totalBytes > 0) {
      const reader = response.body.getReader();
      const chunks: BlobPart[] = [];
      let receivedBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          receivedBytes += value.length;
          const pct = Math.min(95, Math.round((receivedBytes / totalBytes) * 85) + 10);
          onProgress?.(pct);
        }
      }

      blob = new Blob(chunks, { type: 'audio/mp4' });
    } else {
      blob = await response.blob();
    }

    onProgress?.(95);

    const db = await initDB();
    const storedSong: StoredSong = {
      id: song.id,
      metadata: { ...song, isOffline: true },
      audioBlob: blob,
      downloadedAt: Date.now(),
      sizeBytes: blob.size,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('songs', 'readwrite');
      const store = tx.objectStore('songs');
      const putRequest = store.put(storedSong);

      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => reject(putRequest.error);
    });

    onProgress?.(100);
    return true;
  } catch (err) {
    console.error(`Error downloading song ${song.title}:`, err);
    return false;
  }
}

// Check if a song is downloaded locally
export async function isSongDownloaded(songId: string): Promise<boolean> {
  try {
    const db = await initDB();
    return new Promise((resolve) => {
      const tx = db.transaction('songs', 'readonly');
      const store = tx.objectStore('songs');
      const req = store.get(songId);

      req.onsuccess = () => resolve(!!req.result);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

// Get the local Object URL for an offline song
export async function getOfflineAudioUrl(songId: string): Promise<string | null> {
  try {
    const db = await initDB();
    return new Promise((resolve) => {
      const tx = db.transaction('songs', 'readonly');
      const store = tx.objectStore('songs');
      const req = store.get(songId);

      req.onsuccess = () => {
        const record = req.result as StoredSong | undefined;
        if (record && record.audioBlob) {
          const objectUrl = URL.createObjectURL(record.audioBlob);
          resolve(objectUrl);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

// Remove an offline song from IndexedDB
export async function removeOfflineSong(songId: string): Promise<boolean> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('songs', 'readwrite');
      const store = tx.objectStore('songs');
      const req = store.delete(songId);

      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

// Get all offline songs
export async function getAllOfflineSongs(): Promise<NormalizedSong[]> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('songs', 'readonly');
      const store = tx.objectStore('songs');
      const req = store.getAll();

      req.onsuccess = () => {
        const records = (req.result || []) as StoredSong[];
        const songs = records.map((r) => ({
          ...r.metadata,
          isOffline: true,
        }));
        resolve(songs);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

// ---------------- PLAYLIST MANAGEMENT ----------------

export async function getPlaylists(): Promise<Playlist[]> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('playlists', 'readonly');
      const store = tx.objectStore('playlists');
      const req = store.getAll();

      req.onsuccess = () => resolve((req.result || []) as Playlist[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('playlists', 'readwrite');
    const store = tx.objectStore('playlists');
    const req = store.put(playlist);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deletePlaylist(playlistId: string): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('playlists', 'readwrite');
    const store = tx.objectStore('playlists');
    const req = store.delete(playlistId);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function addSongToPlaylist(playlistId: string, song: NormalizedSong): Promise<Playlist | null> {
  const playlists = await getPlaylists();
  const playlist = playlists.find((p) => p.id === playlistId);
  if (!playlist) return null;

  if (!playlist.songIds.includes(song.id)) {
    playlist.songIds.push(song.id);
    playlist.songs.push(song);
    if (!playlist.coverImage && song.image) {
      playlist.coverImage = song.image;
    }
    await savePlaylist(playlist);
  }

  return playlist;
}

/** Add many songs in one read/write. Skips songs already present; returns how many were new. */
export async function addSongsToPlaylist(
  playlistId: string,
  songs: NormalizedSong[]
): Promise<{ playlist: Playlist | null; added: number }> {
  const playlists = await getPlaylists();
  const playlist = playlists.find((p) => p.id === playlistId);
  if (!playlist) return { playlist: null, added: 0 };

  let added = 0;
  for (const song of songs) {
    if (playlist.songIds.includes(song.id)) continue;
    playlist.songIds.push(song.id);
    playlist.songs.push(song);
    added++;
  }

  if (added > 0) {
    if (!playlist.coverImage) {
      const withArt = playlist.songs.find((s) => s.image && s.image !== '/placeholder.png');
      if (withArt) playlist.coverImage = withArt.image;
    }
    await savePlaylist(playlist);
  }

  return { playlist, added };
}

// ---------------- SEEDED PLAYLISTS ----------------

export const MY_SPOTIFY_PLAYLIST_ID = 'playlist_spotify_3VcKEMO4Znh9yIKyef9DwR';
export const MY_SPOTIFY_PLAYLIST_URL = 'https://open.spotify.com/playlist/3VcKEMO4Znh9yIKyef9DwR';
const SEED_FLAG_KEY = 'dpr_seeded_my_playlist_v1';

export const MINE_PLAYLIST_ID = 'playlist_mine';
const SEED_MINE_FLAG_KEY = 'dpr_seeded_mine_playlist_v1';

/**
 * Creates the user's seeded playlists ("My playlist" and "Mine") once.
 * Flags remember that they were seeded, so deleting them later is respected.
 */
export async function ensureSeedPlaylists(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const existing = await getPlaylists();

    if (localStorage.getItem(SEED_FLAG_KEY) !== 'true') {
      if (!existing.some((p) => p.id === MY_SPOTIFY_PLAYLIST_ID)) {
        await savePlaylist({
          id: MY_SPOTIFY_PLAYLIST_ID,
          name: 'My playlist',
          description: 'Mirrors your Spotify playlist. Add songs anytime or tap Sync.',
          createdAt: Date.now(),
          songIds: [],
          songs: [],
          spotifyUrl: MY_SPOTIFY_PLAYLIST_URL,
        });
      }
      localStorage.setItem(SEED_FLAG_KEY, 'true');
    }

    if (localStorage.getItem(SEED_MINE_FLAG_KEY) !== 'true') {
      if (!existing.some((p) => p.id === MINE_PLAYLIST_ID)) {
        const seedSongs = minePlaylistSeed as NormalizedSong[];
        const firstArt = seedSongs.find((s) => s.image && s.image !== '/placeholder.png')?.image;
        await savePlaylist({
          id: MINE_PLAYLIST_ID,
          name: 'Mine',
          description: 'Imported from your Spotify tracks.',
          createdAt: Date.now(),
          songIds: seedSongs.map((s) => s.id),
          songs: seedSongs,
          coverImage: firstArt,
        });
      }
      localStorage.setItem(SEED_MINE_FLAG_KEY, 'true');
    }
  } catch (err) {
    console.warn('Seeding default playlists failed:', err);
  }
}

export async function removeSongFromPlaylist(playlistId: string, songId: string): Promise<Playlist | null> {
  const playlists = await getPlaylists();
  const playlist = playlists.find((p) => p.id === playlistId);
  if (!playlist) return null;

  playlist.songIds = playlist.songIds.filter((id) => id !== songId);
  playlist.songs = playlist.songs.filter((s) => s.id !== songId);
  await savePlaylist(playlist);
  return playlist;
}
