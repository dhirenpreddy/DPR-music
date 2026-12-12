'use client';

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Shuffle,
  Download,
  Trash2,
  Clock,
  ArrowLeft,
  CheckCircle2,
  ListMusic,
  Share2,
  BookmarkCheck,
  Plus,
  Heart,
  Sparkles,
  RefreshCw,
  X,
} from 'lucide-react';
import { Playlist, NormalizedSong } from '../../lib/types';
import { usePlayer } from '../../lib/PlayerContext';
import { importFromSpotifyTracks, resolveSpotifyLink } from '../../lib/api';
import {
  downloadSong,
  isSongDownloaded,
  removeSongFromPlaylist,
  deletePlaylist,
  savePlaylist,
  getPlaylists,
  addSongToPlaylist,
  addSongsToPlaylist,
} from '../../lib/offlineStorage';
import DeleteConfirmModal from './DeleteConfirmModal';
import AddSongsModal from './AddSongsModal';

interface PlaylistViewProps {
  playlist: Playlist;
  onBack: () => void;
  onPlaylistUpdated: () => void;
  isLiked?: (songId: string) => boolean;
  onToggleLike?: (song: NormalizedSong) => void;
}

export default function PlaylistView({
  playlist,
  onBack,
  onPlaylistUpdated,
  isLiked,
  onToggleLike,
}: PlaylistViewProps) {
  const { currentSong, isPlaying, playSong, togglePlay, showToast } = usePlayer();
  const [downloadedMap, setDownloadedMap] = useState<Record<string, boolean>>({});
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSavedInLibrary, setIsSavedInLibrary] = useState(false);
  const [isAddSongsOpen, setIsAddSongsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const songs = playlist.songs || [];
  // "Liked Songs" is a virtual list driven by the heart button, so it can't be edited here
  const canEditSongs = playlist.id !== 'liked_songs';

  // Adding to a curated/online playlist first keeps a copy in the library so the change persists
  const ensureSavedInLibrary = async () => {
    if (isSavedInLibrary) return;
    await savePlaylist({
      ...playlist,
      createdAt: Date.now(),
      songIds: (playlist.songs || []).map((s) => s.id),
    });
    setIsSavedInLibrary(true);
  };

  const handleAddSong = async (song: NormalizedSong) => {
    await ensureSavedInLibrary();
    await addSongToPlaylist(playlist.id, song);
    onPlaylistUpdated();
    showToast(`Added "${song.title}" to ${playlist.name}`);
  };

  const handleSyncFromSpotify = async () => {
    if (!playlist.spotifyUrl || isSyncing) return;
    setIsSyncing(true);
    showToast('Checking Spotify for new songs...');
    try {
      const result = await resolveSpotifyLink(playlist.spotifyUrl);
      if (!result.success || !result.data) {
        showToast(result.message || 'Could not read the Spotify playlist.');
        return;
      }

      // Only look up tracks we don't already have, so re-syncing is quick
      const matched = await importFromSpotifyTracks(result.data.tracks);
      const existing = new Set(playlist.songIds || []);
      const fresh = matched.filter((s) => !existing.has(s.id));

      if (fresh.length === 0) {
        showToast('Already up to date with Spotify');
        return;
      }

      await ensureSavedInLibrary();
      const { added } = await addSongsToPlaylist(playlist.id, fresh);
      onPlaylistUpdated();
      showToast(`Added ${added} new song${added === 1 ? '' : 's'} from Spotify`);
    } catch (err) {
      console.error('Spotify sync failed:', err);
      showToast('Sync failed. Check your connection and try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Check offline status and library status for playlist
  useEffect(() => {
    checkDownloadedStatuses();
    checkIfSaved();
  }, [playlist.id, playlist]);

  const checkIfSaved = async () => {
    const list = await getPlaylists();
    setIsSavedInLibrary(list.some((p) => p.id === playlist.id));
  };

  const handleToggleSaveToLibrary = async () => {
    if (isSavedInLibrary) {
      await deletePlaylist(playlist.id);
      setIsSavedInLibrary(false);
      onPlaylistUpdated();
      showToast(`Removed "${playlist.name}" from your library`);
    } else {
      await savePlaylist({
        ...playlist,
        createdAt: Date.now(),
        songIds: (playlist.songs || []).map((s) => s.id),
      });
      setIsSavedInLibrary(true);
      onPlaylistUpdated();
      showToast(`Saved "${playlist.name}" to your library!`);
    }
  };

  const checkDownloadedStatuses = async () => {
    const map: Record<string, boolean> = {};
    for (const s of songs) {
      map[s.id] = await isSongDownloaded(s.id);
    }
    setDownloadedMap(map);
  };

  const handleDownloadAll = async () => {
    if (songs.length === 0 || isDownloadingAll) return;
    setIsDownloadingAll(true);
    setDownloadProgress(0);

    let completed = 0;
    for (const song of songs) {
      await downloadSong(song);
      completed++;
      setDownloadProgress(Math.round((completed / songs.length) * 100));
      setDownloadedMap((prev) => ({ ...prev, [song.id]: true }));
    }

    setIsDownloadingAll(false);
    showToast(`Downloaded all ${songs.length} songs for offline listening!`);
  };

  const handleDownloadSingle = async (song: NormalizedSong) => {
    await downloadSong(song);
    setDownloadedMap((prev) => ({ ...prev, [song.id]: true }));
    showToast(`Saved "${song.title}" offline`);
  };

  const handleRemoveTrack = async (songId: string) => {
    await removeSongFromPlaylist(playlist.id, songId);
    onPlaylistUpdated();
  };

  const confirmDeletePlaylist = async () => {
    await deletePlaylist(playlist.id);
    onPlaylistUpdated();
    onBack();
  };

  const isCurrentPlaylistPlaying =
    isPlaying && currentSong && songs.some((s) => s.id === currentSong.id);

  const handlePlayAll = () => {
    if (songs.length === 0) return;
    if (isCurrentPlaylistPlaying) {
      togglePlay();
    } else {
      playSong(songs[0], songs);
    }
  };

  const handleShufflePlay = () => {
    if (songs.length === 0) return;
    const shuffled = [...songs].sort(() => Math.random() - 0.5);
    playSong(shuffled[0], shuffled);
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      {/* Top Banner (Image 4 Aesthetic) */}
      <div className="relative rounded-3xl overflow-hidden p-6 md:p-8 bg-gradient-to-b from-[#2d1b69]/80 via-[#1c183d]/60 to-[#0e0e22] border border-white/5 shadow-2xl">
        {/* Back Button */}
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition mb-6 active:scale-95"
          title="Back"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#4ce3e5]">
              DPR Playlist
            </span>
            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight">
              {playlist.name}
            </h1>
            <p className="text-sm text-zinc-300 max-w-xl">
              {playlist.description || 'Curated high-fidelity music for you'}
            </p>
            <p className="text-xs text-zinc-400 font-medium pt-1">
              DPR Music · {songs.length} songs
            </p>
          </div>

          {/* Action Row matching Image 4 */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Add songs */}
            {canEditSongs && (
              <button
                onClick={() => setIsAddSongsOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1b1b38] hover:bg-[#25254a] text-zinc-200 hover:text-white text-xs font-bold transition active:scale-95"
                title="Add songs to this playlist"
              >
                <Plus size={16} className="text-[#4ce3e5]" />
                Add songs
              </button>
            )}

            {/* Sync with the Spotify playlist this one mirrors */}
            {playlist.spotifyUrl && (
              <button
                onClick={handleSyncFromSpotify}
                disabled={isSyncing}
                className="p-3 rounded-full bg-[#1b1b38] hover:bg-[#25254a] text-zinc-300 hover:text-white transition active:scale-90 disabled:opacity-60"
                title="Sync from Spotify"
              >
                <RefreshCw size={20} className={isSyncing ? 'animate-spin text-[#4ce3e5]' : ''} />
              </button>
            )}

            {/* Shuffle */}
            <button
              onClick={handleShufflePlay}
              disabled={songs.length === 0}
              className="p-3 rounded-full bg-[#1b1b38] hover:bg-[#25254a] text-zinc-300 hover:text-white transition active:scale-90 disabled:opacity-50"
              title="Shuffle"
            >
              <Shuffle size={20} />
            </button>

            {/* Save / Like Playlist */}
            <button
              onClick={handleToggleSaveToLibrary}
              className={`p-3 rounded-full transition active:scale-90 ${
                isSavedInLibrary
                  ? 'bg-[#4ce3e5]/20 text-[#4ce3e5] border border-[#4ce3e5]/40'
                  : 'bg-[#1b1b38] hover:bg-[#25254a] text-zinc-300 hover:text-white'
              }`}
              title={isSavedInLibrary ? 'Saved in library' : 'Save playlist'}
            >
              <Heart size={20} fill={isSavedInLibrary ? 'currentColor' : 'none'} />
            </button>

            {/* Download All */}
            <button
              onClick={handleDownloadAll}
              disabled={songs.length === 0 || isDownloadingAll}
              className="p-3 rounded-full bg-[#1b1b38] hover:bg-[#25254a] text-zinc-300 hover:text-white transition active:scale-90 disabled:opacity-50"
              title={isDownloadingAll ? `Downloading ${downloadProgress}%` : 'Download All for Offline'}
            >
              <Download size={20} />
            </button>

            {/* Big Cyan Play Button (Image 4) */}
            <button
              onClick={handlePlayAll}
              disabled={songs.length === 0}
              className="w-14 h-14 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black flex items-center justify-center shadow-xl shadow-cyan-400/40 hover:scale-105 active:scale-95 transition disabled:opacity-50"
              title="Play Playlist"
            >
              {isCurrentPlaylistPlaying ? (
                <Pause size={24} fill="black" />
              ) : (
                <Play size={24} fill="black" className="ml-0.5" />
              )}
            </button>

            {/* Delete button (if user created) */}
            {playlist.id.startsWith('playlist_') && (
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="p-3 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20 transition ml-2"
                title="Delete Playlist"
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Song List in Image 4 Rounded Card Format */}
      <div className="space-y-3">
        {songs.length === 0 ? (
          playlist.description?.includes('Loading') ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-2xl bg-[#14142a]/60 animate-pulse border border-white/5" />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 rounded-3xl bg-[#14142a]/60 border border-white/5 text-zinc-500">
              <ListMusic size={40} className="mx-auto mb-2 text-[#4ce3e5] opacity-50" />
              <p className="font-semibold text-white">This playlist has no songs yet</p>
              <p className="text-xs text-zinc-400 mt-1">Search for songs and add them here</p>
              {canEditSongs && (
                <button
                  onClick={() => setIsAddSongsOpen(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black text-xs font-bold shadow-lg shadow-cyan-400/25 transition active:scale-95"
                >
                  <Plus size={16} />
                  Add songs
                </button>
              )}
            </div>
          )
        ) : (
          songs.map((song) => {
            const isPlayingThis = currentSong?.id === song.id;
            const isDownloadedThis = downloadedMap[song.id];

            return (
              <div
                key={song.id}
                onClick={() => playSong(song, songs)}
                className={`p-3.5 rounded-2xl flex items-center justify-between gap-4 cursor-pointer transition-all duration-200 group ${
                  isPlayingThis
                    ? 'bg-[#181836] border-2 border-[#4ce3e5] shadow-[0_0_20px_rgba(76,227,229,0.25)]'
                    : 'bg-[#14142a] hover:bg-[#1a1a36] border border-white/5'
                }`}
              >
                {/* Left: Title & Artist & Equalizer */}
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-extrabold truncate ${
                        isPlayingThis ? 'text-[#4ce3e5]' : 'text-white'
                      }`}
                    >
                      {song.title}
                    </p>

                    {/* Animated sound equalizer bars if active! (Image 4 exact feature) */}
                    {isPlayingThis && isPlaying && (
                      <span className="flex items-end gap-0.5 shrink-0 ml-1">
                        <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-1" />
                        <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-2" />
                        <span className="w-1 bg-[#4ce3e5] rounded-full animate-soundwave-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">{song.artist}</p>
                </div>

                {/* Right: Actions & Thumbnail Art */}
                <div className="flex items-center gap-3 shrink-0">
                  {/* Download Status */}
                  {isDownloadedThis ? (
                    <span
                      title="Downloaded Offline"
                      className="text-[#4ce3e5] p-1.5"
                    >
                      <CheckCircle2 size={16} />
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadSingle(song);
                      }}
                      className="p-1.5 text-zinc-500 hover:text-white transition opacity-0 group-hover:opacity-100"
                      title="Download Offline"
                    >
                      <Download size={16} />
                    </button>
                  )}

                  {/* Remove from this playlist (only for playlists saved in your library) */}
                  {canEditSongs && isSavedInLibrary && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveTrack(song.id);
                      }}
                      className="p-1.5 text-zinc-500 hover:text-red-400 transition opacity-0 group-hover:opacity-100"
                      title="Remove from playlist"
                    >
                      <X size={16} />
                    </button>
                  )}

                  {/* Like Button */}
                  {onToggleLike && isLiked && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(song);
                      }}
                      className={`p-1.5 transition ${
                        isLiked(song.id)
                          ? 'text-[#4ce3e5]'
                          : 'text-zinc-500 hover:text-white opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <Heart size={16} fill={isLiked(song.id) ? 'currentColor' : 'none'} />
                    </button>
                  )}

                  {/* Thumbnail Cover Art */}
                  <div className="w-13 h-13 rounded-xl overflow-hidden shadow-md bg-zinc-800 shrink-0 relative">
                    <img
                      src={song.image}
                      alt={song.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {isAddSongsOpen && (
        <AddSongsModal
          playlistName={playlist.name}
          existingSongIds={playlist.songIds || []}
          onClose={() => setIsAddSongsOpen(false)}
          onAddSong={handleAddSong}
        />
      )}

      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Playlist"
        message={`Are you sure you want to delete "${playlist.name}"?`}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDeletePlaylist}
      />
    </div>
  );
}
