'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { NormalizedSong, PlaybackState, RepeatMode, ShuffleMode } from './types';
import { getOfflineAudioUrl } from './offlineStorage';
import { getSongSuggestions } from './api';

interface PlayerContextType {
  currentSong: NormalizedSong | null;
  playbackState: PlaybackState;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isOfflinePlayback: boolean;
  queue: NormalizedSong[];
  queueIndex: number;
  isShuffle: boolean;
  shuffleMode: ShuffleMode;
  repeatMode: RepeatMode;
  errorToast: string | null;
  isAutoDownload: boolean;
  recentlyPlayed: NormalizedSong[];

  // Actions
  playSong: (song: NormalizedSong, newQueue?: NormalizedSong[]) => void;
  togglePlay: () => void;
  pause: () => void;
  resume: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleAutoDownload: () => void;
  showToast: (msg: string) => void;
  addToQueue: (song: NormalizedSong) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  clearToast: () => void;
}


const PlayerContext = createContext<PlayerContextType | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [currentSong, setCurrentSong] = useState<NormalizedSong | null>(null);
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle');
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isOfflinePlayback, setIsOfflinePlayback] = useState(false);

  const [queue, setQueue] = useState<NormalizedSong[]>([]);
  const [originalQueue, setOriginalQueue] = useState<NormalizedSong[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>('off');
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isAutoDownload, setIsAutoDownload] = useState<boolean>(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState<NormalizedSong[]>([]);

  // Refs let long-lived audio listeners always see the latest values (no stale closures)
  const currentSongRef = useRef<NormalizedSong | null>(null);
  const isAutoDownloadRef = useRef(false);
  const nextRef = useRef<() => void>(() => {});
  const handleAudioErrorRef = useRef<() => void>(() => {});
  // True while the user wants audio playing; guards `canplay` auto-resume after an explicit pause
  const shouldPlayRef = useRef(false);
  // Incremented per load so a slow offline lookup can't overwrite a newer track
  const loadTokenRef = useRef(0);

  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  useEffect(() => {
    isAutoDownloadRef.current = isAutoDownload;
  }, [isAutoDownload]);

  // Restore persisted preferences (auto-download, volume, recently played)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('dpr_auto_download');
      if (stored !== null) {
        setIsAutoDownload(stored === 'true');
      }
    } catch {
      // Default false
    }
    try {
      const savedVolume = parseFloat(localStorage.getItem('dpr_volume') || '');
      if (!isNaN(savedVolume) && savedVolume >= 0 && savedVolume <= 1) {
        setVolumeState(savedVolume);
        if (audioRef.current) audioRef.current.volume = savedVolume;
      }
    } catch {}
    try {
      const rawRecent = localStorage.getItem('dpr_recent_songs');
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent);
        if (Array.isArray(parsed)) setRecentlyPlayed(parsed.slice(0, 20));
      }
    } catch {}
  }, []);

  const toggleAutoDownload = useCallback(() => {
    setIsAutoDownload((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('dpr_auto_download', String(next));
      }
      setErrorToast(
        next
          ? 'Auto-Download Enabled: Played songs will save offline'
          : 'Auto-Download Disabled: Songs only save when you click Download'
      );
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setErrorToast(msg);
  }, []);


  // Quality fallback tracker for current song
  const currentQualityAttemptRef = useRef<number>(0);
  const objectUrlRef = useRef<string | null>(null);

  // Initialize Singleton Audio element
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const audio = new Audio();
    audio.preload = 'auto';
    // Keep the element's volume in sync with the UI (which starts at 0.8 or the saved value)
    let initialVolume = 0.8;
    try {
      const savedVolume = parseFloat(localStorage.getItem('dpr_volume') || '');
      if (!isNaN(savedVolume) && savedVolume >= 0 && savedVolume <= 1) initialVolume = savedVolume;
    } catch {}
    audio.volume = initialVolume;
    audioRef.current = audio;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onPlaying = () => setPlaybackState('playing');
    const onPause = () => setPlaybackState('paused');
    const onWaiting = () => setPlaybackState('buffering');
    const onLoadStart = () => setPlaybackState('loading');
    const onCanPlay = () => {
      if (audio.paused && shouldPlayRef.current) {
        audio.play().catch(() => {});
      }
    };

    const onError = () => {
      handleAudioErrorRef.current();
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('loadstart', onLoadStart);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('loadstart', onLoadStart);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('error', onError);
      audio.pause();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  // Update volume
  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    try {
      localStorage.setItem('dpr_volume', String(clamped));
    } catch {}
  }, []);

  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.muted = false;
      setIsMuted(false);
    } else {
      audioRef.current.muted = true;
      setIsMuted(true);
    }
  }, [isMuted]);

  // Handle Play/Pause Toggle
  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (audio.paused) {
      shouldPlayRef.current = true;
      audio.play().catch((err) => console.warn('Play error:', err));
    } else {
      shouldPlayRef.current = false;
      audio.pause();
    }
  }, [currentSong]);

  const pause = useCallback(() => {
    shouldPlayRef.current = false;
    audioRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    shouldPlayRef.current = true;
    audioRef.current?.play().catch((err) => console.warn('Resume error:', err));
  }, []);

  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  }, []);

  // Load and play a specific song
  const loadAndPlayTrack = useCallback(async (song: NormalizedSong) => {
    const audio = audioRef.current;
    if (!audio) return;

    const token = ++loadTokenRef.current;
    currentQualityAttemptRef.current = 0;
    shouldPlayRef.current = true;
    setPlaybackState('loading');
    setProgress(0);
    setDuration(song.duration || 0);

    // Track recently played (most recent first, de-duplicated, capped at 20)
    setRecentlyPlayed((prev) => {
      const updated = [song, ...prev.filter((s) => s.id !== song.id)].slice(0, 20);
      try {
        localStorage.setItem('dpr_recent_songs', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Revoke previous object URL if any
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    // 1. Check if song exists in offline IndexedDB cache
    const offlineUrl = await getOfflineAudioUrl(song.id);

    // A newer track was requested while we awaited the lookup: drop this one
    if (token !== loadTokenRef.current) {
      if (offlineUrl) URL.revokeObjectURL(offlineUrl);
      return;
    }

    if (offlineUrl) {
      setIsOfflinePlayback(true);
      objectUrlRef.current = offlineUrl;
      audio.src = offlineUrl;
    } else {
      setIsOfflinePlayback(false);
      const streamUrl = song.url || song.streamUrls?.[0]?.url;
      if (!streamUrl) {
        setErrorToast(`No stream URL available for ${song.title}`);
        setPlaybackState('error');
        return;
      }
      audio.src = streamUrl;

      // Smart Background Auto-Caching (only if user opted into Auto-Download):
      if (isAutoDownloadRef.current) {
        import('./offlineStorage').then(({ downloadSong }) => {
          downloadSong(song).catch(() => {});
        });
      }
    }

    audio.load();
    audio
      .play()
      .then(() => setPlaybackState('playing'))
      .catch((err) => {
        console.warn('Playback initiation failed:', err);
      });

    // Update MediaSession
    if (typeof window !== 'undefined' && 'mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.artist,
        album: song.album?.name || 'DPR Music',
        artwork: [
          { src: song.image, sizes: '500x500', type: 'image/jpeg' },
          { src: song.image, sizes: '150x150', type: 'image/jpeg' },
        ],
      });
    }
  }, []);

  // Play next track in queue
  const next = useCallback(() => {
    if (queue.length === 0) return;

    let nextIdx = queueIndex + 1;
    if (nextIdx >= queue.length) {
      if (repeatMode === 'all') {
        nextIdx = 0;
      } else {
        pause();
        return;
      }
    }

    setQueueIndex(nextIdx);
    const nextSong = queue[nextIdx];
    setCurrentSong(nextSong);
    loadAndPlayTrack(nextSong);
  }, [queue, queueIndex, repeatMode, pause, loadAndPlayTrack]);

  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  // Play previous track in queue
  const previous = useCallback(() => {
    if (audioRef.current && audioRef.current.currentTime > 3) {
      seek(0);
      return;
    }

    if (queue.length === 0) return;
    const prevIdx = queueIndex - 1 >= 0 ? queueIndex - 1 : (repeatMode === 'all' ? queue.length - 1 : 0);
    setQueueIndex(prevIdx);
    const prevSong = queue[prevIdx];
    setCurrentSong(prevSong);
    loadAndPlayTrack(prevSong);
  }, [queue, queueIndex, repeatMode, seek, loadAndPlayTrack]);

  // Audio Error & Quality Degradation fallback
  // Read through refs so the single long-lived audio 'error' listener never sees stale state
  const handleAudioError = useCallback(() => {
    const audio = audioRef.current;
    const song = currentSongRef.current;
    if (!audio || !song) return;

    const availableStreams = song.streamUrls || [];
    currentQualityAttemptRef.current += 1;

    // Try lower quality stream if available
    if (currentQualityAttemptRef.current < availableStreams.length) {
      const fallbackStream = availableStreams[currentQualityAttemptRef.current];
      console.warn(`Downgrading quality to ${fallbackStream.quality} for ${song.title}`);
      audio.src = fallbackStream.url;
      audio.load();
      audio.play().catch(() => {});
    } else {
      // All quality streams failed, skip to next track with a toast
      setErrorToast(`Could not play "${song.title}". Skipping...`);
      setPlaybackState('error');
      setTimeout(() => {
        nextRef.current();
      }, 1500);
    }
  }, []);

  useEffect(() => {
    handleAudioErrorRef.current = handleAudioError;
  }, [handleAudioError]);

  // Handle Track Ended event
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        next();
      }
    };

    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [repeatMode, next]);

  // Preload next track (the hint is removed when the queue moves on, so <head> doesn't grow forever)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (queue.length === 0 || queueIndex + 1 >= queue.length) return;

    const nextTrack = queue[queueIndex + 1];
    const preloadUrl = nextTrack.url || nextTrack.streamUrls?.[0]?.url;
    if (!preloadUrl) return;

    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'fetch';
    link.href = preloadUrl;
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [queue, queueIndex]);

  // MediaSession action handlers
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

    navigator.mediaSession.setActionHandler('play', resume);
    navigator.mediaSession.setActionHandler('pause', pause);
    navigator.mediaSession.setActionHandler('previoustrack', previous);
    navigator.mediaSession.setActionHandler('nexttrack', next);
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) {
        seek(details.seekTime);
      }
    });

    return () => {
      navigator.mediaSession.setActionHandler('play', null);
      navigator.mediaSession.setActionHandler('pause', null);
      navigator.mediaSession.setActionHandler('previoustrack', null);
      navigator.mediaSession.setActionHandler('nexttrack', null);
      navigator.mediaSession.setActionHandler('seekto', null);
    };
  }, [resume, pause, previous, next, seek]);

  // Play a specific song and optionally replace the queue
  const playSong = useCallback(
    (song: NormalizedSong, newQueue?: NormalizedSong[]) => {
      setCurrentSong(song);
      if (newQueue && newQueue.length > 0) {
        setQueue(newQueue);
        setOriginalQueue(newQueue);
        const idx = newQueue.findIndex((s) => s.id === song.id);
        setQueueIndex(idx !== -1 ? idx : 0);
      } else if (!queue.some((s) => s.id === song.id)) {
        setQueue((prev) => [song, ...prev]);
        setQueueIndex(0);
      } else {
        const idx = queue.findIndex((s) => s.id === song.id);
        setQueueIndex(idx !== -1 ? idx : 0);
      }

      loadAndPlayTrack(song);
    },
    [queue, loadAndPlayTrack]
  );

  const toggleShuffle = useCallback(() => {
    const shuffleArray = (arr: NormalizedSong[]) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    if (shuffleMode === 'off') {
      const rest = shuffleArray(originalQueue.filter((s) => s.id !== currentSong?.id));
      setQueue(currentSong ? [currentSong, ...rest] : rest);
      setQueueIndex(0);
      setShuffleMode('shuffle');
      setErrorToast('Shuffle On');
    } else if (shuffleMode === 'shuffle') {
      setShuffleMode('smart');
      setErrorToast('Smart Shuffle On: Mixing in similar tracks');

      const baseRest = shuffleArray(originalQueue.filter((s) => s.id !== currentSong?.id));
      const seedSong = currentSong || originalQueue[0];
      if (seedSong) {
        getSongSuggestions(seedSong.id, 8)
          .then((suggestions) => {
            const existingIds = new Set(originalQueue.map((s) => s.id));
            const fresh = suggestions.filter((s) => !existingIds.has(s.id));
            if (fresh.length === 0) return;

            // Interleave 1 smart recommendation every 2 queue tracks
            const mixed: NormalizedSong[] = [];
            let fIdx = 0;
            for (let i = 0; i < baseRest.length; i++) {
              mixed.push(baseRest[i]);
              if ((i + 1) % 2 === 0 && fIdx < fresh.length) {
                mixed.push(fresh[fIdx++]);
              }
            }
            while (fIdx < fresh.length) {
              mixed.push(fresh[fIdx++]);
            }

            setQueue(currentSong ? [currentSong, ...mixed] : mixed);
            setQueueIndex(0);
          })
          .catch(() => {});
      }
    } else {
      setQueue(originalQueue);
      if (currentSong) {
        const idx = originalQueue.findIndex((s) => s.id === currentSong.id);
        setQueueIndex(idx !== -1 ? idx : 0);
      }
      setShuffleMode('off');
      setErrorToast('Shuffle Off');
    }
  }, [shuffleMode, currentSong, originalQueue]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback((song: NormalizedSong) => {
    setQueue((prev) => [...prev, song]);
    setOriginalQueue((prev) => [...prev, song]);
  }, []);

  const removeFromQueue = useCallback(
    (index: number) => {
      // Removing the track that's playing right now would desync the queue, so ignore it
      if (index === queueIndex || index < 0 || index >= queue.length) return;
      const removed = queue[index];
      setQueue((prev) => prev.filter((_, i) => i !== index));
      setOriginalQueue((prev) => prev.filter((s) => s.id !== removed.id));
      // Keep pointing at the same song when something before it is removed
      if (index < queueIndex) setQueueIndex((prev) => prev - 1);
    },
    [queue, queueIndex]
  );

  const clearQueue = useCallback(() => {
    setQueue([]);
    setOriginalQueue([]);
    setQueueIndex(0);
  }, []);

  const clearToast = useCallback(() => setErrorToast(null), []);

  return (
    <PlayerContext.Provider
      value={{
        currentSong,
        playbackState,
        isPlaying: playbackState === 'playing',
        progress,
        duration,
        volume,
        isMuted,
        isOfflinePlayback,
        queue,
        queueIndex,
        isShuffle: shuffleMode !== 'off',
        shuffleMode,
        repeatMode,
        errorToast,
        isAutoDownload,
        recentlyPlayed,
        playSong,
        togglePlay,
        pause,
        resume,
        next,
        previous,
        seek,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        toggleAutoDownload,
        showToast,
        addToQueue,
        removeFromQueue,
        clearQueue,
        clearToast,
      }}

    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return ctx;
}
