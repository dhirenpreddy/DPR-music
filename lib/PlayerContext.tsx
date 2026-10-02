'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { NormalizedSong, PlaybackState, RepeatMode } from './types';
import { getOfflineAudioUrl } from './offlineStorage';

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
  repeatMode: RepeatMode;
  errorToast: string | null;
  isAutoDownload: boolean;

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
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isAutoDownload, setIsAutoDownload] = useState<boolean>(false);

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
    audioRef.current = audio;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onPlaying = () => setPlaybackState('playing');
    const onPause = () => setPlaybackState('paused');
    const onWaiting = () => setPlaybackState('buffering');
    const onLoadStart = () => setPlaybackState('loading');
    const onCanPlay = () => {
      if (audio.paused && playbackState === 'loading') {
        audio.play().catch(() => {});
      }
    };

    const onError = () => {
      handleAudioError();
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
      audio.play().catch((err) => console.warn('Play error:', err));
    } else {
      audio.pause();
    }
  }, [currentSong]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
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

    currentQualityAttemptRef.current = 0;
    setPlaybackState('loading');
    setProgress(0);
    setDuration(song.duration || 0);

    // Revoke previous object URL if any
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    // 1. Check if song exists in offline IndexedDB cache
    const offlineUrl = await getOfflineAudioUrl(song.id);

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
      if (isAutoDownload) {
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
  const handleAudioError = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    const availableStreams = currentSong.streamUrls || [];
    currentQualityAttemptRef.current += 1;

    // Try lower quality stream if available
    if (currentQualityAttemptRef.current < availableStreams.length) {
      const fallbackStream = availableStreams[currentQualityAttemptRef.current];
      console.warn(`Downgrading quality to ${fallbackStream.quality} for ${currentSong.title}`);
      audio.src = fallbackStream.url;
      audio.load();
      audio.play().catch(() => {});
    } else {
      // All quality streams failed, skip to next track with a toast
      setErrorToast(`Could not play "${currentSong.title}". Skipping...`);
      setPlaybackState('error');
      setTimeout(() => {
        next();
      }, 1500);
    }
  }, [currentSong, next]);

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

  // Preload next track
  useEffect(() => {
    if (queue.length > 0 && queueIndex + 1 < queue.length) {
      const nextTrack = queue[queueIndex + 1];
      const preloadUrl = nextTrack.url || nextTrack.streamUrls?.[0]?.url;
      if (preloadUrl && typeof document !== 'undefined') {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.as = 'fetch';
        link.href = preloadUrl;
        document.head.appendChild(link);
      }
    }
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
    setIsShuffle((prev) => {
      const nextState = !prev;
      if (nextState) {
        // Shuffle queue keeping current song at top
        const rest = queue.filter((s) => s.id !== currentSong?.id);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        setQueue(currentSong ? [currentSong, ...rest] : rest);
        setQueueIndex(0);
      } else {
        // Restore original queue order
        setQueue(originalQueue);
        if (currentSong) {
          const idx = originalQueue.findIndex((s) => s.id === currentSong.id);
          setQueueIndex(idx !== -1 ? idx : 0);
        }
      }
      return nextState;
    });
  }, [queue, currentSong, originalQueue]);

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

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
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
        isShuffle,
        repeatMode,
        errorToast,
        isAutoDownload,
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
