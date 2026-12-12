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
  MoreHorizontal,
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

const formatDuration = (sec?: number) => {
  if (!sec || !isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const r = Math.floor(sec % 60);
  return `${m}:${r.toString().padStart(2, '0')}`;
};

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
  const [menuSongId, setMenuSongId] = useState<string | null>(null);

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

  const totalSeconds = songs.reduce((a, s) => a + (s.duration || 0), 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const coverArts = songs.map((s) => s.image).filter(Boolean).slice(0, 4);
  const heroCover = playlist.coverImage || coverArts[0];

  const iconBtn =
    'w-11 h-11 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/5 transition active:scale-90 disabled:opacity-40';

  const menuItem =
    'w-full flex items-center gap-3 px-4 py-3 text-sm text-zinc-200 hover:bg-white/10 active:bg-white/15 transition text-left';

  return (
    <div className="space-y-5 animate-in fade-in pb-24">
      {/* Hero */}
      <div className="relative rounded-[24px] overflow-hidden border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-xl">
        {/* Ambient blurred cover as backdrop */}
        {heroCover && (
          <img
            src={heroCover}
            alt=""
            aria-hidden
            className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-black/30 to-black/55" />

        <div className="relative p-5 md:p-8">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-black/30 backdrop-blur hover:bg-black/50 text-white flex items-center justify-center transition mb-5 active:scale-95"
            title="Back"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end gap-5 md:gap-7">
            {/* Cover */}
            <div className="w-40 h-40 md:w-52 md:h-52 shrink-0 mx-auto sm:mx-0 rounded-2xl overflow-hidden shadow-2xl shadow-black/60 bg-[#1b1b38] ring-1 ring-white/10">
              {coverArts.length >= 4 ? (
                <div className="grid grid-cols-2 w-full h-full">
                  {coverArts.map((src, i) => (
                    <img key={i} src={src} alt="" className="w-full h-full object-cover" />
                  ))}
                </div>
              ) : heroCover ? (
                <img src={heroCover} alt={playlist.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#4ce3e5]/30 to-[#7c3aed]/40">
                  <ListMusic size={52} className="text-white/80" />
                </div>
              )}
            </div>

            {/* Title block */}
            <div className="min-w-0 flex-1 text-center sm:text-left space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#4ce3e5]">
                Playlist
              </span>
              <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight leading-tight break-words">
                {playlist.name}
              </h1>
              {playlist.description && (
                <p className="text-sm text-zinc-300/90 line-clamp-2 max-w-xl mx-auto sm:mx-0">
                  {playlist.description}
                </p>
              )}
              <p className="text-xs text-zinc-400 font-medium pt-1">
                {songs.length} song{songs.length === 1 ? '' : 's'}
                {totalMinutes > 0 && ` · ${totalMinutes} min`}
              </p>
            </div>
          </div>

          {/* Actions: primary row + secondary icons */}
          <div className="mt-5 flex items-center justify-center sm:justify-start gap-3">
            <button
              onClick={handlePlayAll}
              disabled={songs.length === 0}
              className="w-12 h-12 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black flex items-center justify-center shadow-xl shadow-emerald-500/25 hover:scale-105 active:scale-95 transition disabled:opacity-50 shrink-0"
              title="Play"
            >
              {isCurrentPlaylistPlaying ? (
                <Pause size={21} fill="black" />
              ) : (
                <Play size={21} fill="black" className="ml-0.5" />
              )}
            </button>

            <button
              onClick={handleShufflePlay}
              disabled={songs.length === 0}
              className={iconBtn}
              title="Shuffle"
            >
              <Shuffle size={19} />
            </button>

            {canEditSongs && (
              <button
                onClick={() => setIsAddSongsOpen(true)}
                className="h-11 px-4 rounded-full flex items-center gap-1.5 bg-white/10 hover:bg-white/15 text-white text-sm font-bold border border-white/10 transition active:scale-95"
                title="Add songs to this playlist"
              >
                <Plus size={18} className="text-[#4ce3e5]" />
                <span>Add</span>
              </button>
            )}

            <div className="flex-1 sm:flex-none" />

            {playlist.spotifyUrl && (
              <button
                onClick={handleSyncFromSpotify}
                disabled={isSyncing}
                className={iconBtn}
                title="Sync from Spotify"
              >
                <RefreshCw size={18} className={isSyncing ? 'animate-spin text-[#4ce3e5]' : ''} />
              </button>
            )}

            <button
              onClick={handleToggleSaveToLibrary}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition active:scale-90 border ${
                isSavedInLibrary
                  ? 'bg-[#4ce3e5]/20 text-[#4ce3e5] border-[#4ce3e5]/40'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border-white/5'
              }`}
              title={isSavedInLibrary ? 'Saved in library' : 'Save playlist'}
            >
              <Heart size={19} fill={isSavedInLibrary ? 'currentColor' : 'none'} />
            </button>

            <button
              onClick={handleDownloadAll}
              disabled={songs.length === 0 || isDownloadingAll}
              className={`${iconBtn} relative`}
              title={isDownloadingAll ? `Downloading ${downloadProgress}%` : 'Download all for offline'}
            >
              {isDownloadingAll ? (
                <span className="text-[10px] font-bold text-[#4ce3e5]">{downloadProgress}%</span>
              ) : (
                <Download size={18} />
              )}
            </button>

            {playlist.id.startsWith('playlist_') && (
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="w-11 h-11 rounded-full flex items-center justify-center bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/10 transition active:scale-90"
                title="Delete playlist"
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Song list */}
      <div>
        {songs.length === 0 ? (
          playlist.description?.includes('Loading') ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-2xl bg-[#14142a]/60 animate-pulse border border-white/5" />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 rounded-3xl bg-[#14142a]/60 border border-white/5 text-zinc-500">
              <ListMusic size={40} className="mx-auto mb-2 text-[#4ce3e5] opacity-50" />
              <p className="font-semibold text-white">This playlist has no songs yet</p>
              <p className="text-xs text-zinc-400 mt-1">
                {playlist.spotifyUrl
                  ? 'Tap the sync button to pull from Spotify, or add songs yourself'
                  : 'Search for songs and add them here'}
              </p>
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
          <div className="space-y-1">
            {/* Table Column Header (Image 1 style) */}
            <div className="hidden md:grid grid-cols-[28px_1fr_180px_90px_56px_76px] items-center gap-3 px-3 pb-2 mb-1 border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-white/50 select-none">
              <span className="text-center">#</span>
              <span>Title</span>
              <span>Album</span>
              <span>Year</span>
              <span className="flex justify-end">
                <Clock size={14} />
              </span>
              <span />
            </div>

            {songs.map((song, idx) => {
              const isPlayingThis = currentSong?.id === song.id;
              const isDownloadedThis = !!downloadedMap[song.id];
              const liked = !!isLiked?.(song.id);
              const menuOpen = menuSongId === song.id;
              const openUp = idx >= songs.length - 3 && songs.length > 3;

              return (
                <div
                  key={song.id}
                  onClick={() => playSong(song, songs)}
                  className={`relative flex md:grid md:grid-cols-[28px_1fr_180px_90px_56px_76px] items-center gap-3 pl-2.5 pr-1.5 md:px-3 py-2 rounded-2xl cursor-pointer transition-colors group ${
                    isPlayingThis ? 'bg-white/15' : 'hover:bg-white/[0.08] active:bg-white/15'
                  } ${menuOpen ? 'z-30' : ''}`}
                >
                  {/* Index / equalizer */}
                  <div className="w-6 shrink-0 flex items-end justify-center h-4 text-xs font-semibold text-white/55 tabular-nums">
                    {isPlayingThis && isPlaying ? (
                      <span className="flex items-end gap-0.5 h-3.5">
                        <span className="w-[3px] bg-[#1ed760] rounded-full animate-soundwave-1" />
                        <span className="w-[3px] bg-[#1ed760] rounded-full animate-soundwave-2" />
                        <span className="w-[3px] bg-[#1ed760] rounded-full animate-soundwave-3" />
                      </span>
                    ) : (
                      <span className={isPlayingThis ? 'text-[#1ed760]' : ''}>{idx + 1}</span>
                    )}
                  </div>

                  {/* Cover + Title/Artist */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={song.image || '/placeholder.png'}
                      alt=""
                      loading="lazy"
                      className="w-11 h-11 rounded-lg object-cover bg-white/10 shrink-0 shadow-md"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-bold truncate ${
                          isPlayingThis ? 'text-[#1ed760]' : 'text-white'
                        }`}
                      >
                        {song.title}
                      </p>
                      <p className="text-xs text-white/60 truncate flex items-center gap-1">
                        {isDownloadedThis && (
                          <CheckCircle2 size={12} className="text-[#1ed760] shrink-0" aria-label="Downloaded" />
                        )}
                        <span className="truncate">{song.artist}</span>
                      </p>
                    </div>
                  </div>

                  {/* Album (Desktop) */}
                  <span className="hidden md:block text-xs text-white/65 truncate">
                    {song.album?.name || 'Single'}
                  </span>

                  {/* Year (Desktop) */}
                  <span className="hidden md:block text-xs text-white/55 truncate">
                    {song.year || '—'}
                  </span>

                  {/* Duration */}
                  <span className="hidden sm:block text-xs text-white/60 tabular-nums text-right shrink-0">
                    {formatDuration(song.duration)}
                  </span>

                  {/* Actions: Like + Menu */}
                  <div className="flex items-center justify-end gap-0.5 shrink-0">
                    {onToggleLike && isLiked && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLike(song);
                        }}
                        className={`w-8 h-8 flex items-center justify-center rounded-full transition active:scale-90 shrink-0 ${
                          liked ? 'text-[#1ed760]' : 'text-white/45 hover:text-white'
                        }`}
                        title={liked ? 'Unlike' : 'Like'}
                      >
                        <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                      </button>
                    )}

                    <div className="relative shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuSongId(menuOpen ? null : song.id);
                        }}
                        className="w-8 h-8 flex items-center justify-center rounded-full text-white/55 hover:text-white hover:bg-white/10 transition active:scale-90"
                        title="More"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                      >
                      <MoreHorizontal size={20} />
                    </button>

                    {menuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuSongId(null);
                          }}
                        />
                        <div
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute right-0 z-50 w-56 rounded-2xl glass-menu overflow-hidden animate-in fade-in ${
                            openUp ? 'bottom-full mb-1' : 'top-full mt-1'
                          }`}
                        >
                          {!isDownloadedThis && (
                            <button
                              role="menuitem"
                              className={menuItem}
                              onClick={() => {
                                setMenuSongId(null);
                                handleDownloadSingle(song);
                              }}
                            >
                              <Download size={17} className="text-[#4ce3e5]" />
                              Download for offline
                            </button>
                          )}
                          {isDownloadedThis && (
                            <div className="flex items-center gap-3 px-4 py-3 text-sm text-zinc-500">
                              <CheckCircle2 size={17} className="text-[#4ce3e5]" />
                              Available offline
                            </div>
                          )}
                          {canEditSongs && isSavedInLibrary && (
                            <button
                              role="menuitem"
                              className={`${menuItem} text-red-300 hover:text-red-200`}
                              onClick={() => {
                                setMenuSongId(null);
                                handleRemoveTrack(song.id);
                              }}
                            >
                              <X size={17} />
                              Remove from playlist
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  </div>
                </div>
              );
            })}
          </div>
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
