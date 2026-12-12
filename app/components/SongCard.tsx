'use client';

import React, { useState, useEffect } from 'react';
import { Play, Pause, Heart, Download, CheckCircle2, Plus, Loader2 } from 'lucide-react';
import { NormalizedSong } from '../../lib/types';
import { usePlayer } from '../../lib/PlayerContext';
import { downloadSong, isSongDownloaded } from '../../lib/offlineStorage';

interface SongCardProps {
  track: NormalizedSong;
  isLiked?: boolean;
  onLike?: () => void;
  onAddToPlaylist?: () => void;
  allTracks?: NormalizedSong[];
}

export default function SongCard({
  track,
  isLiked = false,
  onLike,
  onAddToPlaylist,
  allTracks,
}: SongCardProps) {
  const { currentSong, isPlaying, playSong, togglePlay, showToast } = usePlayer();
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    isSongDownloaded(track.id).then((saved) => {
      if (active) setIsDownloaded(saved);
    });
    return () => {
      active = false;
    };
  }, [track.id]);

  const isCurrentPlaying = currentSong?.id === track.id;

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrentPlaying) {
      togglePlay();
    } else {
      playSong(track, allTracks);
    }
  };

  const handleDownloadClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading || isDownloaded) return;
    setIsDownloading(true);
    await downloadSong(track);
    setIsDownloaded(true);
    setIsDownloading(false);
    showToast(`Saved "${track.title}" to offline downloads!`);
  };

  return (
    <div
      onClick={handlePlayClick}
      className={`group relative flex flex-col p-3 rounded-3xl transition-all duration-300 cursor-pointer shadow-lg active:scale-[0.98] backdrop-blur-xl ${
        isCurrentPlaying
          ? 'bg-white/20 border border-[#1ed760]/70 shadow-[0_0_24px_rgba(30,215,96,0.22)]'
          : 'bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 hover:border-white/25'
      }`}
    >
      {/* Artwork Container */}
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-zinc-800 shadow-md">
        <img
          src={track.image || '/placeholder.png'}
          alt={track.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Overlay gradient on hover with Electric Cyan Play button */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <button
            onClick={handlePlayClick}
            className="w-12 h-12 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black flex items-center justify-center shadow-xl shadow-cyan-400/40 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300"
          >
            {isCurrentPlaying && isPlaying ? (
              <Pause size={22} fill="black" />
            ) : (
              <Play size={22} fill="black" className="ml-0.5" />
            )}
          </button>
        </div>

        {/* Offline Badge */}
        {isDownloaded && (
          <div
            className="absolute top-2 left-2 p-1 rounded-full bg-[#4ce3e5] text-black shadow"
            title="Downloaded for Offline"
          >
            <CheckCircle2 size={12} strokeWidth={3} />
          </div>
        )}

        {/* Playing Soundwave Equalizer Overlay */}
        {isCurrentPlaying && isPlaying && (
          <div className="absolute bottom-2 right-2 flex items-end gap-0.5 bg-black/60 backdrop-blur-md px-2 py-1 rounded-full">
            <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-1" />
            <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-2" />
            <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-3" />
          </div>
        )}

        {/* Quick Actions (Like & Add to Playlist) */}
        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onAddToPlaylist && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddToPlaylist();
              }}
              className="p-1.5 rounded-full bg-black/60 hover:bg-[#4ce3e5] hover:text-black text-white backdrop-blur-md transition shadow"
              title="Add to Playlist"
            >
              <Plus size={14} />
            </button>
          )}

          {onLike && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onLike();
              }}
              className={`p-1.5 rounded-full bg-black/60 backdrop-blur-md transition shadow ${
                isLiked ? 'text-[#4ce3e5]' : 'text-white hover:text-[#4ce3e5]'
              }`}
              title={isLiked ? 'Unlike' : 'Like'}
            >
              <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      {/* Info & Bottom Bar */}
      <div className="mt-2.5 flex items-start justify-between gap-1">
        <div className="overflow-hidden min-w-0 flex-1">
          <p
            className={`font-bold text-xs md:text-sm truncate transition-colors ${
              isCurrentPlaying ? 'text-[#4ce3e5]' : 'text-white group-hover:text-[#4ce3e5]'
            }`}
          >
            {track.title}
          </p>
          <p className="text-zinc-400 text-[11px] truncate mt-0.5">{track.artist}</p>
        </div>

        {/* Download action button */}
        <button
          onClick={handleDownloadClick}
          disabled={isDownloading || isDownloaded}
          className={`p-1 rounded-full shrink-0 transition ${
            isDownloaded
              ? 'text-[#4ce3e5]'
              : 'text-zinc-500 hover:text-[#4ce3e5] opacity-0 group-hover:opacity-100'
          }`}
          title={isDownloaded ? 'Downloaded' : 'Download for offline'}
        >
          {isDownloading ? (
            <Loader2 size={15} className="animate-spin text-[#4ce3e5]" />
          ) : isDownloaded ? (
            <CheckCircle2 size={15} />
          ) : (
            <Download size={15} />
          )}
        </button>
      </div>
    </div>
  );
}