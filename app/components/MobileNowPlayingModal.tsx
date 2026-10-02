'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  MoreVertical,
  Heart,
  Shuffle,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  Repeat1,
  Download,
  ListMusic,
  FileText,
  Sparkles,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { usePlayer } from '../../lib/PlayerContext';
import { downloadSong, isSongDownloaded } from '../../lib/offlineStorage';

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

  const formatTime = (time: number) => {
    if (!time || isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  if (!isOpen || !currentSong) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0b1c] text-white flex flex-col justify-between p-6 animate-in slide-in-from-bottom duration-300 overflow-y-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-white/10 text-zinc-300 transition"
        >
          <ChevronDown size={24} />
        </button>

        <p className="text-[11px] font-bold tracking-widest uppercase text-zinc-400">
          Now Playing
        </p>

        <div className="relative group">
          <button
            onClick={onOpenAddToPlaylist}
            className="p-2 rounded-full hover:bg-white/10 text-zinc-300 transition"
          >
            <MoreVertical size={20} />
          </button>
        </div>
      </div>

      {/* Main View Area: Album Art / Lyrics / Queue */}
      <div className="my-auto py-4">
        {activeTab === 'player' && (
          <div className="flex flex-col items-center">
            {/* Huge Artwork */}
            <div className="w-full max-w-[320px] aspect-square rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] border border-white/10 relative bg-[#161630]">
              <img
                src={currentSong.image}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Song Meta & Like Button */}
            <div className="w-full max-w-[320px] mt-6 flex items-center justify-between">
              <div className="min-w-0 flex-1 pr-4">
                <h2 className="text-xl font-extrabold text-white truncate">
                  {currentSong.title}
                </h2>
                <p className="text-sm text-zinc-400 truncate mt-0.5">
                  {currentSong.artist}
                </p>
              </div>

              <button
                onClick={onToggleLike}
                className={`p-2 rounded-full transition active:scale-90 ${
                  isLiked ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Heart size={24} fill={isLiked ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
        )}

        {/* Lyrics Tab */}
        {activeTab === 'lyrics' && (
          <div className="max-w-md mx-auto h-[340px] overflow-y-auto p-4 rounded-3xl bg-[#14142a] border border-white/5 space-y-4 text-center">
            <h3 className="text-sm font-bold text-[#4ce3e5] uppercase tracking-wider">Lyrics</h3>
            <p className="text-zinc-400 text-xs italic">
              Lyrics preview for &ldquo;{currentSong.title}&rdquo;
            </p>
            <div className="text-sm text-zinc-300 leading-relaxed space-y-3 font-medium">
              <p>Listen closely to the beat</p>
              <p className="text-white text-base font-bold text-[#4ce3e5]">
                {currentSong.title}
              </p>
              <p>Melody echoing through the night</p>
              <p className="text-zinc-400">Streamed in Studio 320 kbps Master Audio</p>
            </div>
          </div>
        )}

        {/* Queue Tab */}
        {activeTab === 'queue' && (
          <div className="max-w-md mx-auto h-[340px] overflow-y-auto p-3 rounded-3xl bg-[#14142a] border border-white/5 space-y-2">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-2 mb-2">
              Up Next in Queue ({queue.length})
            </h3>
            {queue.map((song, idx) => (
              <div
                key={`${song.id}-${idx}`}
                onClick={() => playSong(song, queue)}
                className={`p-2.5 rounded-2xl flex items-center gap-3 transition cursor-pointer ${
                  song.id === currentSong.id
                    ? 'bg-[#4ce3e5]/15 border border-[#4ce3e5]/40 text-[#4ce3e5]'
                    : 'bg-[#1b1b36] hover:bg-[#232345] text-white'
                }`}
              >
                <img
                  src={song.image}
                  alt={song.title}
                  className="w-10 h-10 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">{song.title}</p>
                  <p className="text-[11px] text-zinc-400 truncate">{song.artist}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Controls & Scrubber Section */}
      <div className="w-full max-w-[340px] mx-auto space-y-4">
        {/* Scrubber Bar */}
        <div>
          <input
            type="range"
            min="0"
            max={duration || 0}
            value={progress}
            onChange={(e) => seek(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-[#252545] rounded-full appearance-none cursor-pointer accent-[#4ce3e5] hover:h-2 transition-all focus:outline-none"
          />
          <div className="flex justify-between text-[11px] text-zinc-400 font-mono mt-1">
            <span>{formatTime(progress)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between px-2">
          {/* Shuffle */}
          <button
            onClick={toggleShuffle}
            className={`p-2 rounded-full transition ${
              isShuffle ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle size={20} />
          </button>

          {/* Previous */}
          <button
            onClick={previous}
            className="p-2 text-white hover:text-[#4ce3e5] transition active:scale-90"
          >
            <SkipBack size={24} fill="currentColor" />
          </button>

          {/* Big Cyan Play/Pause Button */}
          <button
            onClick={togglePlay}
            className="w-16 h-16 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black flex items-center justify-center shadow-xl shadow-cyan-400/40 hover:scale-105 active:scale-95 transition"
          >
            {playbackState === 'buffering' || playbackState === 'loading' ? (
              <Loader2 size={26} className="animate-spin" />
            ) : isPlaying ? (
              <Pause size={26} fill="black" />
            ) : (
              <Play size={26} fill="black" className="ml-1" />
            )}
          </button>

          {/* Next */}
          <button
            onClick={next}
            className="p-2 text-white hover:text-[#4ce3e5] transition active:scale-90"
          >
            <SkipForward size={24} fill="currentColor" />
          </button>

          {/* Repeat */}
          <button
            onClick={cycleRepeat}
            className={`p-2 rounded-full transition ${
              repeatMode !== 'off' ? 'text-[#4ce3e5]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
          </button>
        </div>

        {/* Bottom Three Pills: Lyrics, Queue, 320 kbps (Exact Image 3 match!) */}
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setActiveTab((prev) => (prev === 'lyrics' ? 'player' : 'lyrics'))}
            className={`px-5 py-2 rounded-full text-xs font-semibold border transition ${
              activeTab === 'lyrics'
                ? 'bg-[#4ce3e5] text-black border-[#4ce3e5] font-bold shadow-md shadow-cyan-400/30'
                : 'bg-[#1b1b36] text-zinc-300 border-white/10 hover:bg-[#252548]'
            }`}
          >
            Lyrics
          </button>

          <button
            onClick={() => setActiveTab((prev) => (prev === 'queue' ? 'player' : 'queue'))}
            className={`px-5 py-2 rounded-full text-xs font-semibold border transition ${
              activeTab === 'queue'
                ? 'bg-[#4ce3e5] text-black border-[#4ce3e5] font-bold shadow-md shadow-cyan-400/30'
                : 'bg-[#1b1b36] text-zinc-300 border-white/10 hover:bg-[#252548]'
            }`}
          >
            Queue
          </button>

          <button
            onClick={handleDownload}
            className="px-5 py-2 rounded-full text-xs font-bold bg-[#1b1b36] text-[#4ce3e5] border border-[#4ce3e5]/30 hover:bg-[#252548] flex items-center gap-1.5 transition active:scale-95"
            title="Studio Quality Audio"
          >
            {isDownloaded ? <CheckCircle2 size={13} /> : <Sparkles size={13} />}
            320 kbps
          </button>
        </div>
      </div>
    </div>
  );
}
