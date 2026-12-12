'use client';

import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Download,
  CheckCircle,
  Music,
  Link as LinkIcon,
  ListMusic,
  AlertCircle,
  HelpCircle,
  Play
} from 'lucide-react';
import {
  importFromSpotifyText,
  importFromSpotifyTracks,
  parseSpotifyUrl,
  resolveSpotifyLink
} from '../../lib/api';
import { savePlaylist, downloadSong } from '../../lib/offlineStorage';
import { Playlist, NormalizedSong } from '../../lib/types';
import { usePlayer } from '../../lib/PlayerContext';

interface SpotifyImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (playlist: Playlist) => void;
}

export default function SpotifyImportModal({
  isOpen,
  onClose,
  onImportComplete,
}: SpotifyImportModalProps) {
  const { playSong } = usePlayer();
  const [activeTab, setActiveTab] = useState<'link' | 'text'>('link');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [playlistName, setPlaylistName] = useState('');
  const [rawText, setRawText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPrivateError, setIsPrivateError] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [importedSongs, setImportedSongs] = useState<NormalizedSong[]>([]);
  const [importedCover, setImportedCover] = useState<string | undefined>();
  const [isDownloadingOffline, setIsDownloadingOffline] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  if (!isOpen) return null;

  const handleImportLink = async () => {
    if (!spotifyUrl.trim()) return;

    setErrorMessage(null);
    setIsPrivateError(false);
    setIsImporting(true);
    setStatusMessage('Fetching Spotify playlist metadata...');
    setProgress({ done: 0, total: 0 });

    try {
      const result = await resolveSpotifyLink(spotifyUrl);

      if (!result.success || !result.data) {
        if (result.isPrivate) {
          setIsPrivateError(true);
          setErrorMessage(
            result.message ||
              'This Spotify playlist is currently private or an invite link. In Spotify, tap "..." > "Make Public", or switch to the Song Names tab below.'
          );
        } else {
          setErrorMessage(result.message || 'Could not fetch this Spotify link. Please verify the URL.');
        }
        setIsImporting(false);
        return;
      }

      const { title, cover, tracks } = result.data;
      const finalName = playlistName.trim() || title || 'Imported Spotify Playlist';
      setPlaylistName(finalName);
      if (cover) setImportedCover(cover);

      setStatusMessage(`Found ${tracks.length} tracks. Matching with high-quality audio streams...`);
      setProgress({ done: 0, total: tracks.length });

      const songs = await importFromSpotifyTracks(tracks, (done, total) => {
        setProgress({ done, total });
      });

      setImportedSongs(songs);

      if (songs.length > 0) {
        const parsedLink = parseSpotifyUrl(spotifyUrl);
        const newPlaylist: Playlist = {
          id: `playlist_${Date.now()}`,
          name: finalName,
          description: `Imported from Spotify (${songs.length} tracks)`,
          coverImage: cover || songs[0]?.image,
          createdAt: Date.now(),
          songIds: songs.map((s) => s.id),
          songs: songs,
          // Remember playlist sources so the playlist page can offer "Sync from Spotify"
          spotifyUrl:
            parsedLink?.type === 'playlist'
              ? `https://open.spotify.com/playlist/${parsedLink.id}`
              : undefined,
        };

        await savePlaylist(newPlaylist);
        onImportComplete(newPlaylist);
      } else {
        setErrorMessage('No matching audio streams could be found for the songs in this playlist.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'An unexpected error occurred during import.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportText = async () => {
    if (!rawText.trim()) return;

    setErrorMessage(null);
    setIsPrivateError(false);
    setIsImporting(true);
    setStatusMessage('Searching tracks in music engine...');
    setProgress({ done: 0, total: 0 });

    try {
      const songs = await importFromSpotifyText(rawText, (done, total) => {
        setProgress({ done, total });
      });

      setImportedSongs(songs);

      if (songs.length > 0) {
        const finalName = playlistName.trim() || 'My Spotify Playlist';
        const newPlaylist: Playlist = {
          id: `playlist_${Date.now()}`,
          name: finalName,
          description: `Imported from track list (${songs.length} tracks)`,
          coverImage: songs[0]?.image,
          createdAt: Date.now(),
          songIds: songs.map((s) => s.id),
          songs: songs,
        };

        await savePlaylist(newPlaylist);
        onImportComplete(newPlaylist);
      } else {
        setErrorMessage('Could not find matches for the songs provided. Please check spelling.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'An error occurred while importing songs.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadAllOffline = async () => {
    if (importedSongs.length === 0) return;
    setIsDownloadingOffline(true);

    let completed = 0;
    for (const song of importedSongs) {
      await downloadSong(song);
      completed++;
      setDownloadProgress(Math.round((completed / importedSongs.length) * 100));
    }

    setIsDownloadingOffline(false);
  };

  const handlePlayNow = () => {
    if (importedSongs.length > 0) {
      playSong(importedSongs[0], importedSongs);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
      <div className="relative w-full max-w-xl rounded-3xl bg-zinc-900 border border-zinc-800 p-6 text-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Glow Accent */}
        <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Sparkles size={22} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Import from Spotify</h2>
              <p className="text-xs text-zinc-400">
                Paste any playlist URL or track list to convert into offline-ready DPR Music songs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition"
          >
            <X size={20} />
          </button>
        </div>

        {importedSongs.length === 0 ? (
          <div className="mt-4 flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Mode Tabs */}
            <div className="flex rounded-2xl bg-zinc-950 p-1 border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('link');
                  setErrorMessage(null);
                  setIsPrivateError(false);
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl transition ${
                  activeTab === 'link'
                    ? 'bg-zinc-800 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LinkIcon size={14} />
                Paste Playlist Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('text');
                  setErrorMessage(null);
                  setIsPrivateError(false);
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl transition ${
                  activeTab === 'text'
                    ? 'bg-zinc-800 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <ListMusic size={14} />
                Private Playlist / Paste Tracks
              </button>
            </div>


            {/* Optional Custom Playlist Name */}
            <div>
              <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider block mb-1">
                Playlist Name (Optional)
              </label>
              <input
                type="text"
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                className="w-full rounded-xl bg-zinc-800/80 px-4 py-2.5 text-xs text-white placeholder-zinc-500 border border-zinc-700/60 focus:border-emerald-500 focus:outline-none transition"
                placeholder={
                  activeTab === 'link'
                    ? 'Auto-detected from Spotify (or enter custom name)'
                    : 'e.g. My Favorite Bangers'
                }
              />
            </div>

            {activeTab === 'link' ? (
              /* Link Mode */
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Spotify Playlist, Album, or Track URL
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSpotifyUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
                    }}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    Try Sample (Today&apos;s Top Hits)
                  </button>
                </div>
                <input
                  type="url"
                  value={spotifyUrl}
                  onChange={(e) => {
                    setSpotifyUrl(e.target.value);
                    setErrorMessage(null);
                    setIsPrivateError(false);
                  }}
                  className="w-full rounded-xl bg-zinc-800/80 px-4 py-3 text-xs text-white placeholder-zinc-500 border border-zinc-700/60 focus:border-emerald-500 focus:outline-none font-mono transition"
                  placeholder="https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M..."
                />
                <p className="text-[11px] text-zinc-400">
                  Supports any public Spotify playlist, album, or song link. For private links, see the tab above.
                </p>
              </div>
            ) : (
              /* Text / Private Mode */
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                    Paste Songs, Track Rows, or HTML
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setRawText(
                        `Starboy - The Weeknd\nBlinding Lights - The Weeknd\nDie For You - The Weeknd\nShape of You - Ed Sheeran\nBeliever - Imagine Dragons\nStay - Justin Bieber\nAlone - Alan Walker`
                      );
                    }}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    Load Sample Songs
                  </button>
                </div>
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={5}
                  className="w-full rounded-xl bg-zinc-800/80 p-3 text-xs text-white placeholder-zinc-500 border border-zinc-700/60 focus:border-emerald-500 focus:outline-none font-mono resize-none transition"
                  placeholder="Paste tracks from Spotify:&#10;• In Spotify Desktop/Web: press Ctrl+A on tracks, then Ctrl+C and paste here!&#10;• Or paste song lines: Believer - Imagine Dragons&#10;• Or paste webpage source HTML"
                />
                <div className="p-2.5 rounded-xl bg-zinc-800/40 border border-zinc-700/30 text-[11px] text-zinc-400 space-y-1">
                  <p className="font-semibold text-zinc-300">How to load a Private Spotify Playlist:</p>
                  <p>1. In Spotify (Desktop or Web), open your private playlist.</p>
                  <p>2. Click any song, press <kbd className="px-1 py-0.5 rounded bg-zinc-700 text-white font-mono text-[10px]">Ctrl+A</kbd> then <kbd className="px-1 py-0.5 rounded bg-zinc-700 text-white font-mono text-[10px]">Ctrl+C</kbd>.</p>
                  <p>3. Paste right into the box above—our engine matches all songs to 320kbps audio!</p>
                </div>
              </div>
            )}

            {/* Error / Private Notice */}
            {errorMessage && (
              <div
                className={`p-3 rounded-2xl text-xs space-y-2 ${
                  isPrivateError
                    ? 'bg-amber-500/10 border border-amber-500/30 text-amber-300'
                    : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {isPrivateError ? 'Private / Collaborative Playlist Detected' : 'Import Notice'}
                    </p>
                    <p className="text-[11px] leading-relaxed text-zinc-300">{errorMessage}</p>
                  </div>
                </div>

                {isPrivateError && (
                  <div className="pl-6 pt-1 flex flex-wrap gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('text');
                        setErrorMessage(null);
                        setIsPrivateError(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-medium transition"
                    >
                      Paste Track List Instead
                    </button>
                  </div>
                )}
              </div>
            )}


            {/* Live Progress Bar */}
            {isImporting && (
              <div className="p-3.5 rounded-2xl bg-zinc-800/50 border border-zinc-700/40 space-y-2">
                <div className="flex justify-between text-xs text-zinc-300 font-medium">
                  <span className="truncate">{statusMessage}</span>
                  {progress.total > 0 && (
                    <span className="text-emerald-400 shrink-0 ml-2">
                      {progress.done} / {progress.total}
                    </span>
                  )}
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 20}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="pt-2 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-xs font-semibold text-zinc-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={activeTab === 'link' ? handleImportLink : handleImportText}
                disabled={
                  isImporting || (activeTab === 'link' ? !spotifyUrl.trim() : !rawText.trim())
                }
                className="px-6 py-2.5 rounded-full text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 transition active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
              >
                {isImporting ? 'Processing Playlist...' : 'Load & Build Playlist'}
              </button>
            </div>
          </div>
        ) : (
          /* Results Step */
          <div className="mt-4 flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm">
              <CheckCircle size={20} className="shrink-0" />
              <div>
                <p className="font-semibold text-white">
                  Successfully loaded {importedSongs.length} songs into &quot;{playlistName}&quot;!
                </p>
                <p className="text-xs text-emerald-400/90 mt-0.5">
                  High-quality audio streams are matched and ready to play or download.
                </p>
              </div>
            </div>

            {/* Song Preview List */}
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1 divide-y divide-zinc-800/50">
              {importedSongs.map((song, i) => (
                <div key={song.id} className="flex items-center gap-3 py-1.5 text-xs text-zinc-300">
                  <span className="text-zinc-500 w-5 text-right">{i + 1}</span>
                  <img
                    src={song.image}
                    alt={song.title}
                    className="w-9 h-9 rounded-lg object-cover bg-zinc-800 shrink-0"
                  />
                  <div className="truncate flex-1">
                    <p className="font-semibold text-white truncate">{song.title}</p>
                    <p className="text-zinc-400 text-[11px] truncate">{song.artist}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Offline Download Progress */}
            {isDownloadingOffline && (
              <div className="p-3.5 rounded-2xl bg-zinc-800/50 border border-zinc-700/40">
                <div className="flex justify-between text-xs text-zinc-300 mb-1.5 font-medium">
                  <span>Saving 320kbps audio to local offline storage...</span>
                  <span className="text-emerald-400">{downloadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-wrap justify-between items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDownloadAllOffline}
                disabled={isDownloadingOffline}
                className="flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-emerald-500/30 transition active:scale-95 disabled:opacity-50"
              >
                <Download size={16} />
                {downloadProgress === 100
                  ? 'All Songs Downloaded for Offline!'
                  : 'Download All for Offline'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-zinc-400 hover:text-white transition"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={handlePlayNow}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20 transition active:scale-95"
                >
                  <Play size={16} fill="black" />
                  Play All Now
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
