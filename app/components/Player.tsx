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
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);

  // Check if current track is saved offline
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

  return (
    <>
      {/* Toast Notification Banner */}
      {errorToast && (
        <div
          className={`fixed bottom-28 md:bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 text-xs px-4 py-2 rounded-full shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-2 ${
            errorToast.startsWith('Saved') ||
            errorToast.includes('Enabled') ||
            errorToast.includes('Disabled')
              ? 'bg-[#152a38]/95 border border-cyan-400/40 text-cyan-200'
              : 'bg-red-950/90 border border-red-800/80 text-red-200'
          }`}
        >
          {errorToast.startsWith('Saved') || errorToast.includes('Enabled') ? (
            <CheckCircle2 size={15} className="shrink-0 text-[#4ce3e5]" />
          ) : (
            <AlertCircle size={15} className="shrink-0 text-red-400" />
          )}
          <span>{errorToast}</span>
          <button onClick={clearToast} className="ml-2 opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}

      {/* MOBILE FLOATING MINI PLAYER (Image 2) */}
      <div className="md:hidden fixed bottom-18 left-3 right-3 z-40">
        <div
          onClick={() => setIsMobileModalOpen(true)}
          className="p-2.5 rounded-3xl bg-[#14142d]/95 backdrop-blur-2xl border border-white/10 shadow-[0_10px_35px_rgba(0,0,0,0.8)] flex items-center justify-between cursor-pointer active:scale-[0.99] transition relative overflow-hidden"
        >
          {/* Progress bar line along bottom */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
            <div
              style={{ width: `${(progress / (duration || 1)) * 100}%` }}
              className="h-full bg-[#4ce3e5]"
            />
          </div>

          <div className="flex items-center gap-3 min-w-0 pr-2">
            <img
              src={currentSong.image}
              alt={currentSong.title}
              className="w-11 h-11 rounded-2xl object-cover shadow"
            />
            <div className="overflow-hidden min-w-0">
              <p className="text-white text-xs font-extrabold truncate">
                {currentSong.title}
              </p>
              <p className="text-zinc-400 text-[11px] truncate">
                {currentSong.artist}
              </p>
            </div>
          </div>

          {/* Cyan Play/Pause Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            className="w-10 h-10 rounded-full bg-[#4ce3e5] text-black flex items-center justify-center shadow-lg shadow-cyan-400/30 shrink-0"
          >
            {playbackState === 'buffering' || playbackState === 'loading' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : isPlaying ? (
              <Pause size={18} fill="black" />
            ) : (
              <Play size={18} fill="black" className="ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* DESKTOP PLAYER BAR (Image 5 & Image 1) */}
      <div className="hidden md:block relative w-full shrink-0 z-40 bg-[#0d0d21]/95 backdrop-blur-2xl border-t border-white/5 px-6 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.8)]">
        {/* Scrubber Line (Electric Cyan Accent) */}
        <div className="absolute top-0 left-0 right-0 -translate-y-1/2 group px-2">
          <input
            type="range"
            min="0"
            max={duration || 0}
            value={progress}
            onChange={(e) => seek(parseFloat(e.target.value))}
            className="w-full h-1 bg-[#252545] rounded-full appearance-none cursor-pointer accent-[#4ce3e5] hover:h-1.5 transition-all focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between w-full max-w-7xl mx-auto gap-4">
          {/* Left: Track Info & Artwork */}
          <div className="flex items-center gap-3 w-1/4 min-w-0">
            <div className="relative group shrink-0 w-12 h-12 rounded-2xl overflow-hidden bg-zinc-800 border border-white/5 shadow-md">
              <img
                src={currentSong.image}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
              {isOfflinePlayback && (
                <div
                  className="absolute bottom-0.5 right-0.5 p-0.5 rounded-full bg-[#4ce3e5] text-black shadow"
                  title="Offline Playback"
                >
                  <WifiOff size={10} strokeWidth={3} />
                </div>
              )}
            </div>

            <div className="overflow-hidden min-w-0">
              <p className="text-white text-xs font-bold truncate">
                {currentSong.title}
              </p>
              <p className="text-zinc-400 text-[11px] truncate">
                {currentSong.artist}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0 ml-1">
              {onLike && (
                <button
                  onClick={onLike}
                  className={`p-1.5 rounded-full transition ${
                    isLiked
                      ? 'text-[#4ce3e5]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  title={isLiked ? 'Unlike' : 'Like'}
                >
                  <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
              )}

              <button
                onClick={handleDownload}
                disabled={isDownloading || isDownloaded}
                className={`p-1.5 rounded-full transition ${
                  isDownloaded ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
                }`}
                title={isDownloaded ? 'Downloaded' : 'Download for offline playback'}
              >
                {isDownloading ? (
                  <Loader2 size={16} className="animate-spin text-[#4ce3e5]" />
                ) : isDownloaded ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <Download size={16} />
                )}
              </button>
            </div>
          </div>

          {/* Center: Controls & Scrubber Timestamps */}
          <div className="flex flex-col items-center gap-1 flex-1 max-w-lg">
            <div className="flex items-center gap-5">
              {/* Shuffle */}
              <button
                onClick={toggleShuffle}
                className={`p-1.5 rounded-full transition ${
                  isShuffle ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
                }`}
                title="Shuffle"
              >
                <Shuffle size={16} />
              </button>

              {/* Previous */}
              <button
                onClick={previous}
                className="text-zinc-300 hover:text-white transition active:scale-90 p-1"
                title="Previous Track"
              >
                <SkipBack size={19} fill="currentColor" />
              </button>

              {/* Cyan Play/Pause Button */}
              <button
                onClick={togglePlay}
                className="w-10 h-10 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black flex items-center justify-center shadow-lg shadow-cyan-400/30 hover:scale-105 active:scale-95 transition"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {playbackState === 'buffering' || playbackState === 'loading' ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={18} fill="black" />
                ) : (
                  <Play size={18} fill="black" className="ml-0.5" />
                )}
              </button>

              {/* Next */}
              <button
                onClick={next}
                className="text-zinc-300 hover:text-white transition active:scale-90 p-1"
                title="Next Track"
              >
                <SkipForward size={19} fill="currentColor" />
              </button>

              {/* Repeat */}
              <button
                onClick={cycleRepeat}
                className={`p-1.5 rounded-full transition ${
                  repeatMode !== 'off' ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
                }`}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
              </button>
            </div>

            {/* Time Indicators */}
            <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono">
              <span>{formatTime(progress)}</span>
              <span>/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right: 320 kbps Badge, Volume & Queue */}
          <div className="w-1/4 flex justify-end items-center gap-3 text-zinc-400">
            {/* 320 kbps Audio Quality Badge (Image 5 & Image 3) */}
            <span className="px-2.5 py-1 rounded-full bg-[#1b1b36] border border-[#4ce3e5]/30 text-[10px] font-bold text-[#4ce3e5] tracking-wide select-none flex items-center gap-1">
              <Sparkles size={11} />
              320 kbps
            </span>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5">
              <button onClick={toggleMute} className="hover:text-white transition p-1">
                {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-16 lg:w-20 h-1 bg-[#252545] rounded-full appearance-none cursor-pointer accent-[#4ce3e5] hover:h-1.5 transition-all"
              />
            </div>

            {/* Queue Toggle Button */}
            {onToggleQueue && (
              <button
                onClick={onToggleQueue}
                className="p-1.5 rounded-xl hover:bg-white/5 hover:text-white transition"
                title="Toggle Queue"
              >
                <ListMusic size={18} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Mobile Modal (Image 3) */}
      <MobileNowPlayingModal
        isOpen={isMobileModalOpen}
        onClose={() => setIsMobileModalOpen(false)}
        isLiked={isLiked}
        onToggleLike={onLike || (() => {})}
        onOpenAddToPlaylist={onOpenAddToPlaylist}
      />
    </>
  );
}