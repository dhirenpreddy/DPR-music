'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, ListMusic, Check } from 'lucide-react';
import { NormalizedSong, Playlist } from '../../lib/types';
import { getPlaylists, savePlaylist, addSongToPlaylist } from '../../lib/offlineStorage';

interface AddToPlaylistModalProps {
  song: NormalizedSong | null;
  isOpen: boolean;
  onClose: () => void;
  onPlaylistUpdated?: () => void;
}

export default function AddToPlaylistModal({
  song,
  isOpen,
  onClose,
  onPlaylistUpdated,
}: AddToPlaylistModalProps) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [addedMap, setAddedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      loadPlaylists();
    }
  }, [isOpen]);

  const loadPlaylists = async () => {
    const list = await getPlaylists();
    setPlaylists(list);

    if (song) {
      const map: Record<string, boolean> = {};
      list.forEach((p) => {
        if (p.songIds.includes(song.id)) {
          map[p.id] = true;
        }
      });
      setAddedMap(map);
    }
  };

  if (!isOpen || !song) return null;

  const handleAddToPlaylist = async (playlist: Playlist) => {
    await addSongToPlaylist(playlist.id, song);
    setAddedMap((prev) => ({ ...prev, [playlist.id]: true }));
    onPlaylistUpdated?.();
  };

  const handleCreateNewPlaylist = async () => {
    if (!newPlaylistName.trim()) return;

    const newP: Playlist = {
      id: `playlist_${Date.now()}`,
      name: newPlaylistName.trim(),
      description: 'Custom user playlist',
      coverImage: song.image,
      createdAt: Date.now(),
      songIds: [song.id],
      songs: [song],
    };

    await savePlaylist(newP);
    setNewPlaylistName('');
    setIsCreatingNew(false);
    await loadPlaylists();
    onPlaylistUpdated?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
      <div className="relative w-full max-w-md rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <ListMusic size={22} className="text-emerald-400" />
            <h3 className="text-lg font-bold text-white">Add to Playlist</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Selected Song Preview */}
        <div className="flex items-center gap-3 p-3 my-4 rounded-2xl bg-zinc-800/60 border border-zinc-700/50">
          <img src={song.image} alt={song.title} className="w-12 h-12 rounded-xl object-cover" />
          <div className="truncate flex-1">
            <p className="font-semibold text-white text-sm truncate">{song.title}</p>
            <p className="text-zinc-400 text-xs truncate">{song.artist}</p>
          </div>
        </div>

        {/* Existing Playlists */}
        <div className="max-h-56 overflow-y-auto space-y-2 mb-4 pr-1">
          {playlists.length === 0 && !isCreatingNew && (
            <p className="text-zinc-500 text-center py-6 text-sm">
              No playlists created yet. Create your first one below!
            </p>
          )}

          {playlists.map((p) => {
            const isAlreadyAdded = addedMap[p.id];
            return (
              <div
                key={p.id}
                onClick={() => !isAlreadyAdded && handleAddToPlaylist(p)}
                className={`flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer ${
                  isAlreadyAdded
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-zinc-800/40 hover:bg-zinc-800 border-zinc-700/40'
                }`}
              >
                <div className="flex items-center gap-3 truncate">
                  <div className="w-9 h-9 rounded-lg bg-zinc-700 flex items-center justify-center overflow-hidden">
                    {p.coverImage ? (
                      <img src={p.coverImage} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <ListMusic size={16} className="text-zinc-400" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                    <p className="text-[11px] text-zinc-400">{p.songIds?.length || 0} songs</p>
                  </div>
                </div>

                {isAlreadyAdded ? (
                  <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                    <Check size={14} /> Added
                  </span>
                ) : (
                  <button className="text-xs text-zinc-300 bg-zinc-700 hover:bg-zinc-600 px-3 py-1 rounded-full font-medium transition">
                    Add
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Create New Playlist Inline */}
        {isCreatingNew ? (
          <div className="space-y-3 pt-2 border-t border-zinc-800">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="New Playlist Name"
              className="w-full rounded-xl bg-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 border border-zinc-700 focus:border-emerald-500 focus:outline-none"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setIsCreatingNew(false)}
                className="px-3.5 py-1.5 rounded-full text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateNewPlaylist}
                disabled={!newPlaylistName.trim()}
                className="px-4 py-1.5 rounded-full text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black transition disabled:opacity-50"
              >
                Create & Add
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setIsCreatingNew(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-zinc-700 hover:border-emerald-500 text-zinc-300 hover:text-white text-xs font-semibold transition"
          >
            <Plus size={16} className="text-emerald-400" />
            New Playlist
          </button>
        )}
      </div>
    </div>
  );
}
