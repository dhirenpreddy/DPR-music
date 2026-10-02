'use client';

import React from 'react';
import { usePlayer } from '../../lib/PlayerContext';
import { NormalizedSong } from '../../lib/types';
import { Play, Music2, Disc3 } from 'lucide-react';

interface NowPlayingRightPanelProps {
  onSongSelect?: (song: NormalizedSong) => void;
}

export default function NowPlayingRightPanel({ onSongSelect }: NowPlayingRightPanelProps) {
  const { currentSong, queue, queueIndex, isPlaying, playSong } = usePlayer();

  // Upcoming queue tracks
  const upNextTracks = queue.slice(queueIndex + 1, queueIndex + 6);

  if (!currentSong && queue.length === 0) {
    return (
      <aside className="hidden xl:flex flex-col w-80 bg-[#0d0d21] border-l border-white/5 p-6 h-screen select-none shrink-0 overflow-y-auto">
        <p className="text-[11px] tracking-widest uppercase font-bold text-zinc-500 mb-4">
          Now Playing
        </p>
        <div className="aspect-square w-full rounded-3xl bg-gradient-to-tr from-[#1f1a4a] to-[#253266] flex flex-col items-center justify-center p-6 text-center shadow-xl border border-white/5">
          <Disc3 size={48} className="text-[#4ce3e5] animate-spin-slow opacity-80 mb-3" />
          <p className="text-sm font-bold text-white">No track playing</p>
          <p className="text-xs text-zinc-400 mt-1">Select a song or playlist to start listening</p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden xl:flex flex-col w-80 bg-[#0d0d21] border-l border-white/5 p-6 h-screen select-none shrink-0 overflow-y-auto">
      {/* Top Header */}
      <p className="text-[11px] tracking-widest uppercase font-bold text-zinc-400 mb-4">
        Now Playing
      </p>

      {/* Main Big Artwork Card */}
      <div className="aspect-square w-full rounded-3xl overflow-hidden shadow-2xl relative border border-white/5 group bg-[#161630]">
        {currentSong?.image ? (
          <img
            src={currentSong.image}
            alt={currentSong.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-tr from-[#6b58dc] via-[#43369a] to-[#38bdf8] flex items-center justify-center">
            <Music2 size={54} className="text-white/80" />
          </div>
        )}

        {/* Soft gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

        {/* Soundwave equalizer indicator if playing */}
        {isPlaying && (
          <div className="absolute bottom-3 right-3 flex items-end gap-1 bg-black/50 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/10">
            <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-1" />
            <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-2" />
            <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-3" />
          </div>
        )}
      </div>

      {/* Song Title & Artist */}
      <div className="mt-4">
        <h3 className="text-base font-extrabold text-white truncate tracking-tight">
          {currentSong?.title || 'Untitled Track'}
        </h3>
        <p className="text-xs text-zinc-400 mt-0.5 truncate">
          {currentSong?.artist || 'Unknown Artist'}
        </p>
      </div>

      {/* UP NEXT Section */}
      <div className="mt-7 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[11px] tracking-widest uppercase font-bold text-zinc-400">
            Up Next
          </p>
          <span className="text-[10px] text-zinc-500">{upNextTracks.length} tracks</span>
        </div>

        {upNextTracks.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#14142a] border border-white/5 text-center text-xs text-zinc-500">
            No more songs in queue
          </div>
        ) : (
          <div className="space-y-2 overflow-y-auto pr-1">
            {upNextTracks.map((song, i) => (
              <div
                key={`${song.id}-${i}`}
                onClick={() => {
                  if (onSongSelect) onSongSelect(song);
                  else playSong(song, queue);
                }}
                className="p-2 rounded-2xl bg-[#14142a] hover:bg-[#1d1d3b] border border-white/5 hover:border-[#4ce3e5]/30 transition cursor-pointer flex items-center gap-3 group"
              >
                {/* Thumbnail */}
                <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-zinc-800 relative shadow">
                  <img
                    src={song.image}
                    alt={song.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play size={14} fill="white" className="text-white ml-0.5" />
                  </div>
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate group-hover:text-[#4ce3e5] transition-colors">
                    {song.title}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                    {song.artist}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
