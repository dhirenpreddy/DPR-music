'use client';

import React, { useEffect, useState } from 'react';
import { X, Search, Plus, Check, Loader2, Music2 } from 'lucide-react';
import { NormalizedSong } from '../../lib/types';
import { searchSongs } from '../../lib/api';
import { usePlayer } from '../../lib/PlayerContext';

interface AddSongsModalProps {
  playlistName: string;
  /** Songs already in the playlist; these show as "Added" */
  existingSongIds: string[];
  onClose: () => void;
  /** Persist one song into the playlist */
  onAddSong: (song: NormalizedSong) => Promise<void>;
}

/** Mount this only while it should be visible; unmounting resets the search and "Added" state. */
export default function AddSongsModal({
  playlistName,
  existingSongIds,
  onClose,
  onAddSong,
}: AddSongsModalProps) {
  const { recentlyPlayed } = usePlayer();
  const [query, setQuery] = useState('');
  // Results remember which query they answer, so loading/empty states can be derived instead of tracked
  const [resultSet, setResultSet] = useState<{ q: string; songs: NormalizedSong[] }>({
    q: '',
    songs: [],
  });
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);

  const trimmed = query.trim();
  const isSearching = trimmed !== '' && resultSet.q !== trimmed;

  // Debounced search; a cancelled flag drops responses for queries the user already changed
  useEffect(() => {
    if (!trimmed) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let songs: NormalizedSong[] = [];
      try {
        songs = await searchSongs(trimmed, 0, 25);
      } catch {}
      if (!cancelled) setResultSet({ q: trimmed, songs });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed]);

  const isAdded = (id: string) => existingSongIds.includes(id) || !!addedIds[id];

  const handleAdd = async (song: NormalizedSong) => {
    if (isAdded(song.id) || pendingId) return;
    setPendingId(song.id);
    try {
      await onAddSong(song);
      setAddedIds((prev) => ({ ...prev, [song.id]: true }));
    } finally {
      setPendingId(null);
    }
  };

  const showingSuggestions = !trimmed;
  const list = showingSuggestions ? recentlyPlayed : resultSet.q === trimmed ? resultSet.songs : [];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 animate-in fade-in">
      <div className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#101026] border border-white/10 text-white shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold tracking-tight">Add songs</h3>
            <p className="text-xs text-zinc-400 truncate">to &quot;{playlistName}&quot;</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-full hover:bg-white/10 transition"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 pb-3 shrink-0">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search songs or artists"
              autoFocus
              className="w-full rounded-full bg-[#14142d] pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 border border-white/5 focus:border-[#4ce3e5]/60 focus:outline-none transition"
            />
            {isSearching && (
              <Loader2
                size={16}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4ce3e5] animate-spin"
              />
            )}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-3 pb-5 min-h-[200px]">
          {showingSuggestions && list.length > 0 && (
            <p className="px-2 pb-2 text-[11px] uppercase tracking-widest font-bold text-zinc-500">
              Recently played
            </p>
          )}

          {list.length === 0 ? (
            <div className="text-center py-12 text-zinc-500 space-y-2">
              <Music2 size={32} className="mx-auto opacity-50 text-[#4ce3e5]" />
              <p className="text-sm">
                {showingSuggestions
                  ? 'Search for a song to add it to this playlist'
                  : isSearching
                  ? 'Searching...'
                  : 'No songs found. Try a different search.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {list.map((song) => {
                const added = isAdded(song.id);
                const pending = pendingId === song.id;
                return (
                  <div
                    key={song.id}
                    className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/5 transition"
                  >
                    <img
                      src={song.image || '/placeholder.png'}
                      alt={song.title}
                      className="w-11 h-11 rounded-xl object-cover bg-zinc-800 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate">{song.title}</p>
                      <p className="text-xs text-zinc-400 truncate">{song.artist}</p>
                    </div>
                    <button
                      onClick={() => handleAdd(song)}
                      disabled={added || pending}
                      className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition active:scale-95 ${
                        added
                          ? 'bg-[#4ce3e5]/15 text-[#4ce3e5] border border-[#4ce3e5]/30'
                          : 'bg-[#4ce3e5] text-black hover:bg-[#38ccd0]'
                      }`}
                    >
                      {pending ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : added ? (
                        <>
                          <Check size={13} /> Added
                        </>
                      ) : (
                        <>
                          <Plus size={13} /> Add
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
