export interface QualityStream {
  quality: string; // e.g. '320kbps', '160kbps', '96kbps', '48kbps', '12kbps'
  url: string;
}

export interface NormalizedSong {
  id: string;
  title: string;
  artist: string;
  artists: string[];
  album: {
    id: string | null;
    name: string | null;
    url: string | null;
  };
  image: string; // Highest resolution URL (500x500)
  duration: number; // in seconds
  streamUrls: QualityStream[];
  url: string; // Active playback URL (highest quality by default)
  hasLyrics: boolean;
  lyricsId: string | null;
  language: string;
  year?: string | null;
  isOffline?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  coverImage?: string;
  createdAt: number;
  songIds: string[];
  songs: NormalizedSong[];
  isOffline?: boolean;
  /** Spotify playlist this one mirrors; enables "Sync from Spotify" */
  spotifyUrl?: string;
}

export type PlaybackState = 'idle' | 'loading' | 'buffering' | 'playing' | 'paused' | 'error';
export type RepeatMode = 'off' | 'all' | 'one';
export type ShuffleMode = 'off' | 'shuffle' | 'smart';
