'use client';

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Heart,
  Download,
  CheckCircle2,
  WifiOff,
  AlertCircle,
  Loader2,
  ListMusic,
  MoreHorizontal,
  Maximize2,
  ListPlus,
  MonitorSpeaker,
  Sparkles,
} from 'lucide-react';
import { usePlayer } from '../../lib/PlayerContext';
import { downloadSong, isSongDownloaded } from '../../lib/offlineStorage';
import MobileNowPlayingModal from './MobileNowPlayingModal';

interface PlayerProps {
  isLiked?: boolean;
  onLike?: () => void;
  onOpenAddToPlaylist?: () => void;
  onToggleQueue?: () => void;
}

export default function Player({
  isLiked = false,
  onLike,
  onOpenAddToPlaylist,
  onToggleQueue,
}: PlayerProps) {
  const {
    currentSong,
    playbackState,
    isPlaying,
    progress,
    duration,
    volume,
    isMuted,
    isOfflinePlayback,
    isShuffle,
    shuffleMode,
    repeatMode,
    errorToast,
    togglePlay,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    clearToast,
    showToast,
  } = usePlayer();

  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCardOpen, setIsCardOpen] = useState(false);
  const [isLeftMenuOpen, setIsLeftMenuOpen] = useState(false);

  useEffect(() => {
    if (!currentSong) return;
    let isMounted = true;
    isSongDownloaded(currentSong.id).then((saved) => {
      if (isMounted) setIsDownloaded(saved);
    });
    return () => {
      isMounted = false;
    };
  }, [currentSong]);

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleDownload = async () => {
    if (!currentSong || isDownloading || isDownloaded) return;
    setIsDownloading(true);
    await downloadSong(currentSong);
    setIsDownloaded(true);
    setIsDownloading(false);
    showToast(`Saved "${currentSong.title}" for offline playback!`);
  };

  if (!currentSong) return null;

  const progressPct = Math.min(100, Math.max(0, (progress / (duration || 1)) * 100));

  return (
    <>
      {/* Toast Notification Banner */}
      {errorToast && (
        <div
          className={`fixed bottom-28 md:bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 text-xs px-4 py-2 rounded-full shadow-2xl glass-pill ${
            errorToast.startsWith('Saved') ||
            errorToast.includes('Enabled') ||
            errorToast.includes('Disabled') ||
            errorToast.includes('Added') ||
            errorToast.includes('Shuffle')
              ? 'border-[#1ed760]/40 text-white'
              : 'border-red-400/40 text-red-200'
          }`}
        >
          {errorToast.startsWith('Saved') ||
          errorToast.includes('Enabled') ||
          errorToast.includes('Added') ||
          errorToast.includes('Shuffle') ? (
            <CheckCircle2 size={15} className="shrink-0 text-[#1ed760]" />
          ) : (
            <AlertCircle size={15} className="shrink-0 text-red-400" />
          )}
          <span>{errorToast}</span>
          <button onClick={clearToast} className="ml-2 opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* MOBILE FLOATING MINI PLAYER */}
      <div className="md:hidden fixed bottom-18 left-3 right-3 z-40">
        <div
          onClick={() => setIsCardOpen(true)}
          className="p-2.5 rounded-full glass-pill flex items-center justify-between cursor-pointer active:scale-[0.99] transition relative overflow-hidden"
        >
          <div className="absolute bottom-0 left-5 right-5 h-[2px] bg-white/15 rounded-full overflow-hidden">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"
            />
          </div>

          <div className="flex items-center gap-3 min-w-0 pr-2 pl-1">
            <img
              src={currentSong.image}
              alt={currentSong.title}
              className="w-10 h-10 rounded-full object-cover shadow"
            />
            <div className="overflow-hidden min-w-0">
              <p className={`text-xs font-bold truncate ${isPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                {currentSong.title}
              </p>
              <p className="text-white/60 text-[11px] truncate">{currentSong.artist}</p>
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-lg shrink-0 mr-0.5"
          >
            {playbackState === 'buffering' || playbackState === 'loading' ? (
              <Loader2 size={16} className="animate-spin" />
            ) : isPlaying ? (
              <Pause size={16} fill="black" />
            ) : (
              <Play size={16} fill="black" className="ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* DESKTOP FLOATING 3-PILL SPATIAL PLAYER DOCK */}
      <div className="hidden md:flex items-center justify-center gap-3 w-full max-w-5xl mx-auto px-4 pb-4 pt-1 shrink-0 z-40">
        {/* PILL 1: Track Info */}
        <div className="relative glass-pill rounded-full px-3 py-2 flex items-center gap-3 w-[250px] shrink-0">
          <button
            onClick={() => setIsCardOpen(true)}
            className="relative shrink-0 w-10 h-10 rounded-xl overflow-hidden bg-white/10 border border-white/15 shadow-md hover:scale-105 transition"
            title="Open Now Playing Card"
          >
            <img
              src={currentSong.image}
              alt={currentSong.title}
              className="w-full h-full object-cover"
            />
            {isOfflinePlayback && (
              <div
                className="absolute bottom-0.5 right-0.5 p-0.5 rounded-full bg-[#1ed760] text-black shadow"
                title="Offline Playback"
              >
                <WifiOff size={9} strokeWidth={3} />
              </div>
            )}
          </button>

          <div
            onClick={() => setIsCardOpen(true)}
            className="overflow-hidden min-w-0 flex-1 cursor-pointer"
          >
            <p className={`text-xs font-bold truncate ${isPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
              {currentSong.title}
            </p>
            <p className="text-white/65 text-[11px] truncate">{currentSong.artist}</p>
          </div>

          <button
            onClick={() => setIsLeftMenuOpen((prev) => !prev)}
            className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition shrink-0"
            title="Track options"
          >
            <MoreHorizontal size={16} />
          </button>

          {isLeftMenuOpen && (
            <div
              onMouseLeave={() => setIsLeftMenuOpen(false)}
              className="absolute bottom-14 left-0 w-52 rounded-2xl glass-menu p-1.5 z-50 text-xs"
            >
              {onLike && (
                <button
                  onClick={() => {
                    onLike();
                    setIsLeftMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/15 text-white transition text-left"
                >
                  <Heart size={14} className={isLiked ? 'text-[#1ed760]' : ''} fill={isLiked ? 'currentColor' : 'none'} />
                  {isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                </button>
              )}
              {onOpenAddToPlaylist && (
                <button
                  onClick={() => {
                    onOpenAddToPlaylist();
                    setIsLeftMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/15 text-white transition text-left"
                >
                  <ListPlus size={14} />
                  Add to playlist
                </button>
              )}
              <button
                onClick={() => {
                  handleDownload();
                  setIsLeftMenuOpen(false);
                }}
                disabled={isDownloading || isDownloaded}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/15 text-white transition text-left disabled:opacity-60"
              >
                {isDownloaded ? <CheckCircle2 size={14} className="text-[#1ed760]" /> : <Download size={14} />}
                {isDownloaded ? 'Downloaded offline' : isDownloading ? 'Downloading...' : 'Save for offline'}
              </button>
            </div>
          )}
        </div>

        {/* PILL 2: Playback Controls + Glowing Progress */}
        <div className="glass-pill rounded-full px-6 py-2 flex flex-col items-center justify-center flex-1 max-w-lg min-w-[300px]">
          <div className="flex items-center gap-5 mb-1">
            <button
              onClick={toggleShuffle}
              className={`relative p-1 rounded-full transition ${
                isShuffle ? 'text-[#1ed760]' : 'text-white/65 hover:text-white'
              }`}
              title={
                shuffleMode === 'smart'
                  ? 'Smart Shuffle On (click to turn off)'
                  : shuffleMode === 'shuffle'
                  ? 'Shuffle On (click for Smart Shuffle)'
                  : 'Shuffle Off (click to enable)'
              }
            >
              <Shuffle size={15} />
              {shuffleMode === 'smart' && (
                <Sparkles size={9} className="absolute -top-0.5 -right-1 text-[#1ed760]" />
              )}
            </button>

            <button
              onClick={previous}
              className="text-white/85 hover:text-white transition active:scale-90 p-0.5"
              title="Previous Track"
            >
              <SkipBack size={18} fill="currentColor" />
            </button>

            <button
              onClick={togglePlay}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white hover:scale-110 active:scale-95 transition"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {playbackState === 'buffering' || playbackState === 'loading' ? (
                <Loader2 size={18} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={19} fill="white" />
              ) : (
                <Play size={19} fill="white" className="ml-0.5" />
              )}
            </button>

            <button
              onClick={next}
              className="text-white/85 hover:text-white transition active:scale-90 p-0.5"
              title="Next Track"
            >
              <SkipForward size={18} fill="currentColor" />
            </button>

            <button
              onClick={cycleRepeat}
              className={`p-1 rounded-full transition ${
                repeatMode !== 'off' ? 'text-[#1ed760]' : 'text-white/65 hover:text-white'
              }`}
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full">
            <span className="text-[10px] text-white/65 font-mono w-8 text-right shrink-0">
              {formatTime(progress)}
            </span>

            <div className="relative flex-1 h-3 flex items-center group">
              <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                />
              </div>
              <input
                type="range"
                min="0"
                max={duration || 0}
                value={progress}
                onChange={(e) => seek(parseFloat(e.target.value))}
                className="glass-slider absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Seek"
              />
            </div>

            <span className="text-[10px] text-white/65 font-mono w-8 shrink-0">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* PILL 3: Queue, Volume & Expand Card */}
        <div className="glass-pill rounded-full px-4 py-3 flex items-center gap-3 shrink-0">
          <button
            onClick={() => setIsCardOpen(true)}
            className="text-white/70 hover:text-white transition"
            title="Now Playing Card"
          >
            <MonitorSpeaker size={16} />
          </button>

          {onToggleQueue && (
            <button
              onClick={onToggleQueue}
              className="text-white/70 hover:text-white transition"
              title="Queue & Lyrics"
            >
              <ListMusic size={16} />
            </button>
          )}

          <div className="flex items-center gap-1.5 group">
            <button
              onClick={toggleMute}
              className="text-white/70 hover:text-white transition"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-16 h-1 bg-white/25 rounded-full appearance-none cursor-pointer accent-white focus:outline-none"
              aria-label="Volume"
            />
          </div>

          <button
            onClick={() => setIsCardOpen(true)}
            className="text-white/70 hover:text-white transition"
            title="Expand Now Playing"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      {/* Floating Glass Now Playing Card (Image 2 style, works on Desktop & Mobile) */}
      <MobileNowPlayingModal
        isOpen={isCardOpen}
        onClose={() => setIsCardOpen(false)}
        isLiked={isLiked}
        onToggleLike={onLike || (() => {})}
        onOpenAddToPlaylist={onOpenAddToPlaylist}
      />
    </>
  );
}
