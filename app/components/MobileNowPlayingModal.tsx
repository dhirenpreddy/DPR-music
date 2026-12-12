'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  Menu,
  Heart,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Download,
  ListMusic,
  FileText,
  Loader2,
  CheckCircle2,
  Share2,
  Radio,
  ListPlus,
  Shuffle,
  Repeat,
  Repeat1,
  X,
  Sparkles,
} from 'lucide-react';
import { usePlayer } from '../../lib/PlayerContext';
import { downloadSong, isSongDownloaded } from '../../lib/offlineStorage';
import { getSongSuggestions } from '../../lib/api';

interface MobileNowPlayingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLiked: boolean;
  onToggleLike: () => void;
  onOpenAddToPlaylist?: () => void;
}

export default function MobileNowPlayingModal({
  isOpen,
  onClose,
  isLiked,
  onToggleLike,
  onOpenAddToPlaylist,
}: MobileNowPlayingModalProps) {
  const {
    currentSong,
    playbackState,
    isPlaying,
    progress,
    duration,
    isShuffle,
    shuffleMode,
    repeatMode,
    togglePlay,
    next,
    previous,
    seek,
    toggleShuffle,
    cycleRepeat,
    queue,
    queueIndex,
    playSong,
    showToast,
  } = usePlayer();

  const [activeTab, setActiveTab] = useState<'player' | 'lyrics' | 'queue'>('player');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  React.useEffect(() => {
    if (!currentSong) return;
    isSongDownloaded(currentSong.id).then(setIsDownloaded);
  }, [currentSong]);

  const handleDownload = async () => {
    if (!currentSong || isDownloading || isDownloaded) return;
    setIsDownloading(true);
    await downloadSong(currentSong);
    setIsDownloaded(true);
    setIsDownloading(false);
    showToast(`Saved "${currentSong.title}" for offline playback!`);
  };

  const handleShare = async () => {
    if (!currentSong) return;
    const text = `${currentSong.title} — ${currentSong.artist}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: currentSong.title, text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        showToast('Copied song info to clipboard');
      }
    } catch {
      // User cancelled share
    }
    setIsMenuOpen(false);
  };

  const handleArtistRadio = async () => {
    if (!currentSong) return;
    setIsMenuOpen(false);
    const suggestions = await getSongSuggestions(currentSong.id, 15);
    if (suggestions.length > 0) {
      playSong(suggestions[0], [currentSong, ...suggestions]);
      showToast(`Playing ${currentSong.artist} radio`);
    } else {
      showToast('No radio tracks found right now');
    }
  };

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  if (!isOpen || !currentSong) return null;

  const progressPct = Math.min(100, Math.max(0, (progress / (duration || 1)) * 100));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-2xl animate-in fade-in duration-200"
    >
      {/* Ambient Bokeh Backdrop from Album Art */}
      <div
        className="absolute inset-0 opacity-35 bg-cover bg-center blur-3xl scale-110 pointer-events-none"
        style={{ backgroundImage: `url(${currentSong.image})` }}
      />

      {/* Floating Glass Card (Image 2 style) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[360px] rounded-[28px] overflow-hidden glass-window shadow-[0_32px_90px_rgba(0,0,0,0.75)] flex flex-col"
      >
        {activeTab === 'player' ? (
          <>
            {/* Top Artwork Half */}
            <div className="relative w-full aspect-[4/3] overflow-hidden bg-zinc-900">
              <img
                src={currentSong.image}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/70" />

              {/* Top Controls: Close + Hamburger Menu */}
              <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between">
                <button
                  onClick={onClose}
                  className="p-2 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-md text-white/90 transition"
                  title="Close"
                >
                  <ChevronDown size={20} />
                </button>

                <button
                  onClick={() => setIsMenuOpen((prev) => !prev)}
                  className="p-2 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-md text-white transition"
                  title="Options"
                >
                  <Menu size={20} />
                </button>
              </div>
            </div>

            {/* Frosted Glass Context Menu (Image 2 right card) */}
            {isMenuOpen && (
              <div className="absolute top-14 right-3 w-52 rounded-2xl glass-menu p-2 z-30 text-xs text-white animate-in fade-in zoom-in-95 duration-150">
                <button
                  onClick={handleShare}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 transition text-left"
                >
                  <Share2 size={14} className="text-white/80" />
                  Share
                </button>
                <button
                  onClick={handleArtistRadio}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 transition text-left"
                >
                  <Radio size={14} className="text-white/80" />
                  Go to the artist&apos;s radio
                </button>
                <button
                  onClick={() => {
                    onToggleLike();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 transition text-left"
                >
                  <Heart size={14} className={isLiked ? 'text-[#1ed760]' : 'text-white/80'} fill={isLiked ? 'currentColor' : 'none'} />
                  {isLiked ? 'Unlike song' : 'Like song'}
                </button>
                {onOpenAddToPlaylist && (
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenAddToPlaylist();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 transition text-left"
                  >
                    <ListPlus size={14} className="text-white/80" />
                    Add to playlist
                  </button>
                )}
                <button
                  onClick={() => {
                    handleDownload();
                    setIsMenuOpen(false);
                  }}
                  disabled={isDownloading || isDownloaded}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 transition text-left disabled:opacity-60"
                >
                  {isDownloaded ? (
                    <CheckCircle2 size={14} className="text-[#1ed760]" />
                  ) : (
                    <Download size={14} className="text-white/80" />
                  )}
                  {isDownloaded ? 'Saved offline' : isDownloading ? 'Saving...' : 'Save for offline'}
                </button>
                <div className="my-1 border-t border-white/15" />
                <button
                  onClick={() => {
                    setActiveTab('queue');
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/15 transition text-left"
                >
                  <ListMusic size={14} className="text-white/80" />
                  Up Next Queue ({queue.length})
                </button>
                <button
                  onClick={() => {
                    setActiveTab('lyrics');
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/15 transition text-left"
                >
                  <FileText size={14} className="text-white/80" />
                  Lyrics & Details
                </button>
              </div>
            )}

            {/* Lower Blurred Glass Controls */}
            <div className="relative px-6 pt-5 pb-6 flex flex-col items-center text-center bg-gradient-to-b from-white/[0.08] to-black/30 backdrop-blur-2xl">
              <p className="text-xs font-medium text-white/75 truncate max-w-full">
                {currentSong.artist}
              </p>
              <h2 className="text-lg font-extrabold text-white truncate max-w-full mt-0.5">
                {currentSong.title}
              </h2>

              {/* Main Transport Controls */}
              <div className="flex items-center justify-center gap-7 my-5">
                <button
                  onClick={toggleShuffle}
                  className={`relative p-1.5 rounded-full transition ${
                    isShuffle ? 'text-[#1ed760]' : 'text-white/55 hover:text-white'
                  }`}
                  title={
                    shuffleMode === 'smart'
                      ? 'Smart Shuffle On'
                      : shuffleMode === 'shuffle'
                      ? 'Shuffle On (tap for Smart Shuffle)'
                      : 'Shuffle Off'
                  }
                >
                  <Shuffle size={15} />
                  {shuffleMode === 'smart' && (
                    <Sparkles size={9} className="absolute top-0 right-0 text-[#1ed760]" />
                  )}
                </button>

                <button
                  onClick={previous}
                  className="text-white/90 hover:text-white active:scale-90 transition"
                  title="Previous"
                >
                  <SkipBack size={26} fill="currentColor" />
                </button>

                <button
                  onClick={togglePlay}
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:scale-105 active:scale-95 transition"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {playbackState === 'buffering' || playbackState === 'loading' ? (
                    <Loader2 size={26} className="animate-spin" />
                  ) : isPlaying ? (
                    <Pause size={28} fill="white" />
                  ) : (
                    <Play size={28} fill="white" className="ml-0.5" />
                  )}
                </button>

                <button
                  onClick={next}
                  className="text-white/90 hover:text-white active:scale-90 transition"
                  title="Next"
                >
                  <SkipForward size={26} fill="currentColor" />
                </button>

                <button
                  onClick={cycleRepeat}
                  className={`p-1.5 rounded-full transition ${
                    repeatMode !== 'off' ? 'text-[#1ed760]' : 'text-white/55 hover:text-white'
                  }`}
                  title={`Repeat: ${repeatMode}`}
                >
                  {repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
                </button>
              </div>

              {/* Glowing White Progress Bar */}
              <div className="w-full space-y-2">
                <div className="relative w-full h-4 flex items-center">
                  <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                    <div
                      style={{ width: `${progressPct}%` }}
                      className="h-full bg-white rounded-full shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                    />
                  </div>
                  <div
                    style={{ left: `calc(${progressPct}% - 7px)` }}
                    className="w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.95)] absolute pointer-events-none"
                  />
                  <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={progress}
                    onChange={(e) => seek(parseFloat(e.target.value))}
                    className="glass-slider absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    aria-label="Seek"
                  />
                </div>

                <div className="flex justify-between text-[11px] text-white/75 font-mono">
                  <span>{formatTime(progress)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Queue or Lyrics Subview inside the Card */
          <div className="p-5 flex flex-col h-[460px]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('player')}
                  className="px-3 py-1 rounded-full text-xs font-semibold glass-chip text-white/80 hover:text-white"
                >
                  Player
                </button>
                <button
                  onClick={() => setActiveTab('queue')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    activeTab === 'queue' ? 'glass-chip-active text-white' : 'glass-chip text-white/70'
                  }`}
                >
                  Queue ({queue.length})
                </button>
                <button
                  onClick={() => setActiveTab('lyrics')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    activeTab === 'lyrics' ? 'glass-chip-active text-white' : 'glass-chip text-white/70'
                  }`}
                >
                  Lyrics
                </button>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/80"
              >
                <X size={18} />
              </button>
            </div>

            {activeTab === 'queue' ? (
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {queue.map((item, idx) => {
                  const isCurrent = idx === queueIndex;
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      onClick={() => playSong(item, queue)}
                      className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition ${
                        isCurrent ? 'bg-white/15 border border-white/20' : 'hover:bg-white/10'
                      }`}
                    >
                      <img src={item.image} alt={item.title} className="w-10 h-10 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1ed760]' : 'text-white'}`}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-white/60 truncate">{item.artist}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center text-center px-4 text-white/70 space-y-2">
                <FileText size={32} className="text-white/50" />
                <p className="text-sm font-bold text-white">{currentSong.title}</p>
                <p className="text-xs text-white/60">{currentSong.artist}</p>
                <p className="text-xs text-white/50 pt-2">
                  {currentSong.album?.name ? `Album: ${currentSong.album.name}` : 'Single'}
                  {currentSong.year ? ` • ${currentSong.year}` : ''}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
