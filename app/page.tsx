'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Player from './components/Player';
import SongCard from './components/SongCard';
import PlaylistView from './components/PlaylistView';
import SpotifyImportModal from './components/SpotifyImportModal';
import AddToPlaylistModal from './components/AddToPlaylistModal';
import CreatePlaylistModal from './components/CreatePlaylistModal';
import NowPlayingRightPanel from './components/NowPlayingRightPanel';
import { searchSongs, searchPlaylists, getOnlinePlaylistById } from '../lib/api';

import { getPlaylists, getAllOfflineSongs, ensureSeedPlaylists } from '../lib/offlineStorage';
import { NormalizedSong, Playlist } from '../lib/types';
import { usePlayer } from '../lib/PlayerContext';
import {
  Sparkles,
  WifiOff,
  Search as SearchIcon,
  RefreshCw,
  ListMusic,
  Heart,
  Download,
  Play,
  Bell,
  Music2,
  ChevronRight,
  Flame,
} from 'lucide-react';

// Curated Made For You Gradients (Image 5 & Image 2)
const MADE_FOR_YOU = [
  {
    id: 'mfy_kannada',
    title: 'Kannada Hits',
    subtitle: 'Playlist',
    gradient: 'from-[#6b58dc] to-[#43369a]',
    query: 'kannada top hits',
    language: 'Kannada',
  },
  {
    id: 'mfy_telugu',
    title: 'Telugu Melodies',
    subtitle: 'Playlist',
    gradient: 'from-[#38bdf8] to-[#0284c7]',
    query: 'telugu top hits',
    language: 'Telugu',
  },
  {
    id: 'mfy_hindi',
    title: 'Hindi Trending',
    subtitle: 'Playlist',
    gradient: 'from-[#f59e0b] to-[#b45309]',
    query: 'hindi top hits',
    language: 'Hindi',
  },
  {
    id: 'mfy_topcharts',
    title: 'Top Charts',
    subtitle: 'Playlist',
    gradient: 'from-[#8b5cf6] to-[#6366f1]',
    query: 'top hits',
    language: 'All',
  },
  {
    id: 'mfy_english',
    title: 'English Pop',
    subtitle: 'Playlist',
    gradient: 'from-[#2dd4bf] to-[#0f766e]',
    query: 'english top hits',
    language: 'English',
  },
];

export default function HomeScreenPage() {
  const { currentSong, playSong, recentlyPlayed } = usePlayer();

  const [activeView, setActiveView] = useState<'home' | 'search' | 'library' | 'offline'>('home');
  const [activeFilter, setActiveFilter] = useState('All');
  const [tracks, setTracks] = useState<NormalizedSong[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedPlaylists, setSearchedPlaylists] = useState<Playlist[]>([]);
  const [searchTab, setSearchTab] = useState<'all' | 'playlists' | 'songs'>('all');
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [offlineSongs, setOfflineSongs] = useState<NormalizedSong[]>([]);

  // Modals state
  const [isSpotifyModalOpen, setIsSpotifyModalOpen] = useState(false);
  const [isCreatePlaylistOpen, setIsCreatePlaylistOpen] = useState(false);
  const [selectedSongForPlaylist, setSelectedSongForPlaylist] = useState<NormalizedSong | null>(null);

  // Liked songs state (persisted in localStorage)
  const [likedSongIds, setLikedSongIds] = useState<Record<string, boolean>>({});
  const [likedSongsList, setLikedSongsList] = useState<NormalizedSong[]>([]);

  // Sidebar small & extendable state (persisted in localStorage)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(256);

  // Right Queue Panel visibility toggle
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  // Load playlists, offline songs, liked songs, and sidebar preferences on mount
  useEffect(() => {
    // First launch creates "My playlist" (mirrors the user's Spotify playlist) before the list is read
    ensureSeedPlaylists().finally(refreshPlaylists);
    refreshOfflineSongs();
    loadLikedSongsFromStorage();
    try {
      const savedCollapsed = localStorage.getItem('dpr_sidebar_collapsed');
      if (savedCollapsed !== null) {
        setIsSidebarCollapsed(savedCollapsed === 'true');
      }
      const savedWidth = localStorage.getItem('dpr_sidebar_width');
      if (savedWidth !== null) {
        const parsed = parseInt(savedWidth, 10);
        if (!isNaN(parsed) && parsed >= 180 && parsed <= 380) {
          setSidebarWidth(parsed);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dpr_sidebar_collapsed', String(next));
      } catch (e) {}
      return next;
    });
  };

  const handleSidebarWidthChange = (w: number) => {
    setSidebarWidth(w);
    try {
      localStorage.setItem('dpr_sidebar_width', String(w));
    } catch (e) {}
  };

  const refreshPlaylists = async () => {
    const list = await getPlaylists();
    setPlaylists(list);
  };

  const refreshOfflineSongs = async () => {
    const songs = await getAllOfflineSongs();
    setOfflineSongs(songs);
  };

  const handleCreateNewPlaylist = async (name: string) => {
    const p: Playlist = {
      id: `playlist_${Date.now()}`,
      name: name.trim(),
      createdAt: Date.now(),
      songIds: [],
      songs: [],
    };
    const { savePlaylist } = await import('../lib/offlineStorage');
    await savePlaylist(p);
    await refreshPlaylists();
    setSelectedPlaylist(p);
  };

  const handleOpenCuratedPlaylist = async (p: Playlist) => {
    if (p.songs && p.songs.length > 0) {
      setSelectedPlaylist(p);
      return;
    }

    setIsLoadingPlaylist(true);
    try {
      const full = await getOnlinePlaylistById(p.id);
      if (full) {
        setSelectedPlaylist(full);
      }
    } catch (err) {
      console.error('Failed to load playlist:', err);
    } finally {
      setIsLoadingPlaylist(false);
    }
  };

  const loadLikedSongsFromStorage = () => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('dpr_liked_songs');
      if (stored) {
        const list: NormalizedSong[] = JSON.parse(stored);
        setLikedSongsList(list);
        const map: Record<string, boolean> = {};
        list.forEach((s) => (map[s.id] = true));
        setLikedSongIds(map);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleLike = (song: NormalizedSong) => {
    setLikedSongIds((prev) => {
      const isCurrentlyLiked = !!prev[song.id];
      const nextMap = { ...prev, [song.id]: !isCurrentlyLiked };

      setLikedSongsList((prevList) => {
        let updated: NormalizedSong[];
        if (isCurrentlyLiked) {
          updated = prevList.filter((s) => s.id !== song.id);
        } else {
          updated = [song, ...prevList];
        }
        if (typeof window !== 'undefined') {
          localStorage.setItem('dpr_liked_songs', JSON.stringify(updated));
        }
        return updated;
      });

      return nextMap;
    });
  };

  // Fetch songs based on current view/filter
  const loadHomeMusic = useCallback(async (filter: string) => {
    // Check cached tracks first for instant rendering
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(`dpr_cached_tracks_${filter}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setTracks(parsed);
          }
        }
      } catch {}
    }

    setIsLoading(true);
    let query = 'top hits';

    if (filter === 'Kannada') query = 'kannada top hits';
    else if (filter === 'Telugu') query = 'telugu top hits';
    else if (filter === 'Hindi') query = 'hindi top hits';
    else if (filter === 'English') query = 'english top hits';
    else if (filter === 'Punjabi') query = 'punjabi top hits';
    else if (filter === 'Made For You') query = 'super hits';

    try {
      const results = await searchSongs(query, 0, 30);
      if (results && results.length > 0) {
        setTracks(results);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(`dpr_cached_tracks_${filter}`, JSON.stringify(results));
          } catch {}
        }
      }
    } catch (err) {
      console.error('Fetch failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    if (activeView === 'home') {
      loadHomeMusic(activeFilter);
    } else if (activeView === 'offline') {
      refreshOfflineSongs();
    }
  }, [activeView, activeFilter, loadHomeMusic]);

  // Debounced search for songs & playlists
  useEffect(() => {
    if (activeView === 'search' && searchQuery.trim()) {
      const delay = setTimeout(async () => {
        setIsLoading(true);
        try {
          const [songResults, playlistResults] = await Promise.all([
            searchSongs(searchQuery.trim(), 0, 30),
            searchPlaylists(searchQuery.trim(), 0, 12),
          ]);
          setTracks(songResults);
          setSearchedPlaylists(playlistResults);
        } catch (err) {
          console.error('Search failed:', err);
        } finally {
          setIsLoading(false);
        }
      }, 300);

      return () => clearTimeout(delay);
    } else if (activeView === 'search' && !searchQuery.trim()) {
      setTracks([]);
      setSearchedPlaylists([]);
    }
  }, [searchQuery, activeView]);

  // Greeting by time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const getTimePeriodWord = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'day';
    return 'night';
  };

  const handlePlaylistImported = async (newPlaylist: Playlist) => {
    await refreshPlaylists();
    setSelectedPlaylist(newPlaylist);
  };

  // Click on "Made For You" Card: opens immediately and loads tracks
  const handleMadeForYouClick = async (item: typeof MADE_FOR_YOU[0], autoPlay = false) => {
    const initialPlaylist: Playlist = {
      id: item.id,
      name: item.title,
      description: `Curated ${item.title} on DPR Music • Loading tracks...`,
      createdAt: Date.now(),
      songIds: [],
      songs: [],
    };
    setSelectedPlaylist(initialPlaylist);

    try {
      const songResults = await searchSongs(item.query, 0, 30);
      const fullPlaylist: Playlist = {
        id: item.id,
        name: item.title,
        description: `Curated ${item.title} on DPR Music • ${songResults.length} Songs`,
        coverImage: songResults[0]?.image || '/placeholder.png',
        createdAt: Date.now(),
        songIds: songResults.map((s) => s.id),
        songs: songResults,
      };
      setSelectedPlaylist(fullPlaylist);

      if (autoPlay && songResults.length > 0) {
        playSong(songResults[0], fullPlaylist.songs);
      }
    } catch (err) {
      console.error('Failed to load Made For You playlist:', err);
    }
  };

  return (
    <div className="flex h-screen bg-[#0b0b1c] overflow-hidden text-white font-sans selection:bg-[#4ce3e5] selection:text-black">
      {/* 1. Left Sidebar (Collapsible & Resizable) */}
      <Sidebar
        activeView={activeView}
        setView={(v) => {
          setSelectedPlaylist(null);
          setActiveView(v as any);
        }}
        playlists={playlists}
        onOpenImportSpotify={() => setIsSpotifyModalOpen(true)}
        onOpenCreatePlaylist={() => setIsCreatePlaylistOpen(true)}
        onSelectPlaylist={(p) => setSelectedPlaylist(p)}
        onSelectQuickBrowse={(genre) => {
          setSelectedPlaylist(null);
          setActiveView('home');
          if (genre.includes('Telugu')) setActiveFilter('Telugu');
          else if (genre.includes('Hindi')) setActiveFilter('Hindi');
          else if (genre.includes('Kannada')) setActiveFilter('Kannada');
          else setActiveFilter('All');
        }}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        width={sidebarWidth}
        onWidthChange={handleSidebarWidthChange}
      />

      {/* 2. Middle Main Content Area + Docked Audio Player */}
      <div className="flex-1 flex flex-col min-w-0 h-screen relative overflow-hidden">
        {/* Scrollable Center Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 pb-32 md:pb-6">
          {/* Top Search Bar & User Profile Row (Image 5 & Image 2) */}
          <div className="flex items-center justify-between gap-3 md:gap-4 mb-6">
            {/* Mobile Brand Logo */}
            <div className="md:hidden flex items-center shrink-0">
              <img
                src="/dpr_logo.png"
                alt="DPR Music"
                className="w-9 h-9 rounded-2xl object-cover shadow-lg border border-white/10"
              />
            </div>

            {/* Search Capsule Input */}
            <div className="relative flex-1 max-w-xl">
              <SearchIcon
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => {
                  if (activeView !== 'search') setActiveView('search');
                }}
                onChange={(e) => {
                  if (activeView !== 'search') setActiveView('search');
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search songs, albums, artists..."
                className="w-full rounded-full bg-[#14142d] pl-11 pr-4 py-2.5 text-xs md:text-sm text-white placeholder-zinc-500 border border-white/5 focus:border-[#4ce3e5]/60 focus:outline-none shadow-lg transition"
              />
            </div>

            {/* Profile Avatar / Notification Bell */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setIsSpotifyModalOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#6366f1] to-[#4ce3e5] text-black font-bold text-xs shadow-md shadow-cyan-400/20 hover:scale-105 active:scale-95 transition"
              >
                <Sparkles size={14} />
                Import
              </button>

              <div
                className="w-9 h-9 rounded-full bg-[#6366f1] hover:bg-[#4f46e5] text-white flex items-center justify-center font-bold text-sm shadow-lg shadow-indigo-500/25 cursor-pointer transition select-none"
                title="Dhiren's Profile"
              >
                D
              </div>
            </div>
          </div>

          {/* VIEW: Playlist View Selected */}
          {selectedPlaylist ? (
            <PlaylistView
              playlist={selectedPlaylist}
              onBack={() => {
                setSelectedPlaylist(null);
                refreshPlaylists();
              }}
              onPlaylistUpdated={() => {
                refreshPlaylists();
                getPlaylists().then((all) => {
                  const updated = all.find((p) => p.id === selectedPlaylist.id);
                  if (updated) setSelectedPlaylist(updated);
                });
              }}
              isLiked={(id) => !!likedSongIds[id]}
              onToggleLike={toggleLike}
            />
          ) : (
            <>
              {/* VIEW 1: HOME (Image 5 & Image 2) */}
              {activeView === 'home' && (
                <div className="space-y-8 animate-in fade-in">
                  {/* Hero Greeting (Image 5 & Image 2) */}
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm text-zinc-400 font-medium">
                      {getGreeting()}, Dhiren
                    </p>
                    <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
                      What should the {getTimePeriodWord()}{' '}
                      <span className="text-[#4ce3e5] bg-gradient-to-r from-[#4ce3e5] to-[#38ef7d] bg-clip-text text-transparent">
                        sound
                      </span>{' '}
                      like?
                    </h1>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {['All', 'Made For You', 'Telugu', 'Hindi', 'Kannada', 'English', 'Punjabi'].map((chip) => (
                      <button
                        key={chip}
                        onClick={() => setActiveFilter(chip)}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                          activeFilter === chip
                            ? 'bg-[#4ce3e5] text-black font-bold shadow-lg shadow-cyan-400/25'
                            : 'bg-[#15152f] hover:bg-[#1f1f42] text-zinc-300 border border-white/5'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                    <button
                      onClick={() => loadHomeMusic(activeFilter)}
                      className="p-1.5 rounded-full bg-[#15152f] hover:bg-[#1f1f42] text-zinc-400 hover:text-white transition ml-auto"
                      title="Refresh"
                    >
                      <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {/* SECTION 0: RECENTLY PLAYED (only on the main "All" tab) */}
                  {activeFilter === 'All' && recentlyPlayed.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-lg md:text-xl font-extrabold text-white tracking-tight">
                        Recently played
                      </h2>
                      <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
                        {recentlyPlayed.slice(0, 10).map((track) => (
                          <div key={track.id} className="w-36 sm:w-40 shrink-0">
                            <SongCard
                              track={track}
                              isLiked={!!likedSongIds[track.id]}
                              onLike={() => toggleLike(track)}
                              onAddToPlaylist={() => setSelectedSongForPlaylist(track)}
                              allTracks={recentlyPlayed}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* SECTION 1: "MADE FOR YOU" (Image 5 & Image 2) */}
                  <div className={`space-y-3 ${activeFilter === 'Made For You' ? 'p-4 rounded-3xl bg-[#14142d]/80 border border-[#4ce3e5]/20 shadow-xl' : ''}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg md:text-xl font-extrabold text-white tracking-tight">
                          Made for you
                        </h2>
                        {activeFilter === 'Made For You' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4ce3e5]/10 text-[#4ce3e5] border border-[#4ce3e5]/20">
                            Curated Daily
                          </span>
                        )}
                      </div>
                      <span
                        onClick={() => setActiveFilter('Made For You')}
                        className="text-xs text-zinc-500 hover:text-[#4ce3e5] cursor-pointer font-medium transition"
                      >
                        See all
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {MADE_FOR_YOU.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => handleMadeForYouClick(item, false)}
                          className="group cursor-pointer flex flex-col"
                        >
                          <div
                            className={`aspect-square w-full rounded-3xl bg-gradient-to-b ${item.gradient} p-4 flex flex-col justify-between relative overflow-hidden shadow-xl group-hover:scale-105 transition-transform duration-300 border border-white/10`}
                          >
                            {/* Top Badge & Musical Icon */}
                            <div className="flex items-center justify-between z-10">
                              <span className="text-[10px] uppercase tracking-wider font-extrabold text-white/90 bg-black/30 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10">
                                DPR Mix
                              </span>
                              <Music2 size={16} className="text-white/70" />
                            </div>

                            {/* Card Title Text inside the card */}
                            <div className="z-10 pr-2">
                              <h3 className="text-base sm:text-lg font-black text-white leading-tight tracking-tight drop-shadow-md">
                                {item.title}
                              </h3>
                              <p className="text-[11px] font-semibold text-white/80 mt-0.5">
                                {item.language} Top Playlist
                              </p>
                            </div>

                            {/* Ambient subtle glow overlay */}
                            <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors pointer-events-none" />

                            {/* Cyan Play Button Overlay */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMadeForYouClick(item, true);
                              }}
                              className="absolute right-3 bottom-3 w-10 h-10 rounded-full bg-[#4ce3e5] text-black flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 group-hover:translate-y-0 translate-y-2 transition-all duration-200 z-20 hover:scale-110 active:scale-95"
                              title={`Play ${item.title}`}
                            >
                              <Play size={18} fill="black" className="ml-0.5" />
                            </div>
                          </div>

                          <div className="mt-2.5">
                            <p className="font-bold text-xs md:text-sm text-white truncate group-hover:text-[#4ce3e5] transition-colors">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-zinc-400 mt-0.5">{item.subtitle}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SECTION 2: TRENDING TRACKS */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg md:text-xl font-extrabold text-white tracking-tight">
                        {activeFilter === 'Made For You' ? 'Featured Picks for You' : `Trending in ${activeFilter}`}
                      </h2>
                      <span className="text-xs text-zinc-500">{tracks.length} tracks available</span>
                    </div>

                    {isLoading ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {Array.from({ length: 12 }).map((_, i) => (
                          <div
                            key={i}
                            className="aspect-square rounded-3xl bg-[#14142a]/60 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : tracks.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {tracks.map((track) => (
                          <SongCard
                            key={track.id}
                            track={track}
                            isLiked={!!likedSongIds[track.id]}
                            onLike={() => toggleLike(track)}
                            onAddToPlaylist={() => setSelectedSongForPlaylist(track)}
                            allTracks={tracks}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-3xl bg-[#14142b]/60 border border-white/5 p-8 text-center space-y-3">
                        <Music2 size={36} className="mx-auto text-zinc-500" />
                        <p className="text-sm font-semibold text-zinc-300">
                          No songs loaded yet or network is reconnecting.
                        </p>
                        <button
                          onClick={() => loadHomeMusic(activeFilter)}
                          className="px-5 py-2 rounded-full bg-[#4ce3e5] text-black font-bold text-xs shadow-lg shadow-cyan-400/20 hover:scale-105 active:scale-95 transition"
                        >
                          Tap to Load Songs
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* VIEW 2: SEARCH */}
              {activeView === 'search' && (
                <div className="space-y-6 animate-in fade-in pb-12">
                  <div className="flex items-center justify-between">
                    <h1 className="text-3xl font-extrabold text-white">Search</h1>
                    {isLoadingPlaylist && (
                      <span className="text-xs text-[#4ce3e5] animate-pulse font-medium">
                        Loading playlist tracks...
                      </span>
                    )}
                  </div>

                  {/* Filter Pills when query is typed */}
                  {searchQuery.trim() && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSearchTab('all')}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                          searchTab === 'all'
                            ? 'bg-[#4ce3e5] text-black font-bold shadow-lg shadow-cyan-400/25'
                            : 'bg-[#15152f] text-zinc-400 hover:text-white border border-white/5'
                        }`}
                      >
                        All Results
                      </button>
                      <button
                        onClick={() => setSearchTab('playlists')}
                        className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                          searchTab === 'playlists'
                            ? 'bg-[#4ce3e5] text-black font-bold shadow-lg shadow-cyan-400/25'
                            : 'bg-[#15152f] text-zinc-400 hover:text-white border border-white/5'
                        }`}
                      >
                        <ListMusic size={13} />
                        Playlists ({searchedPlaylists.length})
                      </button>
                      <button
                        onClick={() => setSearchTab('songs')}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                          searchTab === 'songs'
                            ? 'bg-[#4ce3e5] text-black font-bold shadow-lg shadow-cyan-400/25'
                            : 'bg-[#15152f] text-zinc-400 hover:text-white border border-white/5'
                        }`}
                      >
                        Songs ({tracks.length})
                      </button>
                    </div>
                  )}

                  {isLoading && (
                    <p className="text-xs text-zinc-500 animate-pulse">
                      Searching songs & curated playlists...
                    </p>
                  )}

                  {/* Curated Pre-Existing Playlists */}
                  {(searchTab === 'all' || searchTab === 'playlists') &&
                    searchedPlaylists.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Sparkles size={18} className="text-[#4ce3e5]" />
                            Playlists for &quot;{searchQuery}&quot;
                          </h2>
                          <span className="text-xs text-zinc-500">
                            {searchedPlaylists.length} playlists
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                          {searchedPlaylists.map((p) => (
                            <div
                              key={p.id}
                              onClick={() => handleOpenCuratedPlaylist(p)}
                              className="p-3.5 rounded-3xl bg-[#14142a] hover:bg-[#1a1a36] border border-white/5 hover:border-[#4ce3e5]/40 transition cursor-pointer group flex flex-col"
                            >
                              <div className="aspect-square w-full rounded-2xl bg-zinc-800 overflow-hidden mb-3 relative shadow-lg">
                                <img
                                  src={p.coverImage}
                                  alt={p.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                <div className="absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full bg-[#4ce3e5] text-black flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 group-hover:translate-y-0 translate-y-2 transition-all duration-200">
                                  <Play size={18} fill="black" className="ml-0.5" />
                                </div>
                              </div>
                              <p className="font-bold text-sm text-white truncate">{p.name}</p>
                              <p className="text-xs text-zinc-400 mt-0.5 truncate">{p.description}</p>
                              <span className="mt-2 text-[10px] font-semibold text-[#4ce3e5] bg-[#4ce3e5]/10 px-2 py-0.5 rounded-md self-start border border-[#4ce3e5]/20">
                                Playlist
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Songs Section */}
                  {(searchTab === 'all' || searchTab === 'songs') && tracks.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {searchTab === 'all' && searchedPlaylists.length > 0 && (
                        <h2 className="text-lg font-bold text-white">Songs</h2>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {tracks.map((track) => (
                          <SongCard
                            key={track.id}
                            track={track}
                            isLiked={!!likedSongIds[track.id]}
                            onLike={() => toggleLike(track)}
                            onAddToPlaylist={() => setSelectedSongForPlaylist(track)}
                            allTracks={tracks}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW 3: LIBRARY */}
              {activeView === 'library' && (
                <div className="space-y-8 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <h1 className="text-3xl font-extrabold text-white">Your Library</h1>
                    <button
                      onClick={() => setIsSpotifyModalOpen(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#4ce3e5] text-black font-bold text-xs hover:bg-[#38ccd0] transition shadow-lg shadow-cyan-400/25"
                    >
                      <Sparkles size={15} />
                      Import Playlist
                    </button>
                  </div>

                  {/* Liked Songs Tile */}
                  <div
                    onClick={() => {
                      const likedP: Playlist = {
                        id: 'liked_songs',
                        name: 'Liked Songs',
                        description: 'Your favorite tracks',
                        createdAt: Date.now(),
                        songIds: likedSongsList.map((s) => s.id),
                        songs: likedSongsList,
                      };
                      setSelectedPlaylist(likedP);
                    }}
                    className="flex items-center gap-4 p-5 rounded-3xl bg-gradient-to-r from-[#2e1d68] via-[#1a1a38] to-[#14142a] border border-white/10 cursor-pointer hover:border-[#4ce3e5]/50 transition group"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#6366f1] to-[#4ce3e5] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                      <Heart size={30} fill="white" className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Liked Songs</h3>
                      <p className="text-xs text-zinc-400">{likedSongsList.length} songs</p>
                    </div>
                  </div>

                  {/* User Playlists */}
                  <div>
                    <h2 className="text-xl font-bold text-white mb-4">Your Custom Playlists</h2>
                    {playlists.length === 0 ? (
                      <div className="text-center py-12 rounded-3xl bg-[#14142a]/60 border border-white/5 text-zinc-500">
                        <ListMusic size={40} className="mx-auto mb-2 text-[#4ce3e5] opacity-50" />
                        <p className="font-semibold text-white">No playlists yet</p>
                        <p className="text-xs mt-1">Import from Spotify or create your own</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {playlists.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => setSelectedPlaylist(p)}
                            className="p-3.5 rounded-3xl bg-[#14142a] hover:bg-[#1a1a36] border border-white/5 hover:border-[#4ce3e5]/30 transition cursor-pointer group"
                          >
                            <div className="aspect-square w-full rounded-2xl bg-zinc-800 overflow-hidden mb-3 relative shadow">
                              {p.coverImage ? (
                                <img
                                  src={p.coverImage}
                                  alt={p.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-zinc-800 text-zinc-500">
                                  <ListMusic size={32} />
                                </div>
                              )}
                            </div>
                            <p className="font-bold text-sm text-white truncate">{p.name}</p>
                            <p className="text-xs text-zinc-400">{p.songIds?.length || 0} songs</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* VIEW 4: OFFLINE DOWNLOADS */}
              {activeView === 'offline' && (
                <div className="space-y-6 animate-in fade-in">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-2xl bg-[#4ce3e5]/10 text-[#4ce3e5]">
                          <WifiOff size={22} />
                        </div>
                        <h1 className="text-3xl font-extrabold text-white">Offline Downloads</h1>
                      </div>
                      <p className="text-xs md:text-sm text-zinc-400 mt-1">
                        These songs are stored locally on your device and play with zero data.
                      </p>
                    </div>

                    {offlineSongs.length > 0 && (
                      <button
                        onClick={() => {
                          playSong(offlineSongs[0], offlineSongs);
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4ce3e5] hover:bg-[#38ccd0] text-black font-bold text-xs shadow-lg shadow-cyan-400/25 transition active:scale-95"
                      >
                        <Play size={16} fill="black" />
                        Play All Offline
                      </button>
                    )}
                  </div>

                  {offlineSongs.length === 0 ? (
                    <div className="text-center py-20 rounded-3xl bg-[#14142a]/60 border border-white/5 text-zinc-400 space-y-3">
                      <Download size={48} className="mx-auto text-[#4ce3e5] opacity-60" />
                      <h3 className="text-lg font-bold text-white">No downloaded songs yet</h3>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                        Tap the download icon on any song, or import a Spotify playlist to listen
                        offline without internet.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                      {offlineSongs.map((track) => (
                        <SongCard
                          key={track.id}
                          track={track}
                          isLiked={!!likedSongIds[track.id]}
                          onLike={() => toggleLike(track)}
                          onAddToPlaylist={() => setSelectedSongForPlaylist(track)}
                          allTracks={offlineSongs}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>

        {/* Persistent Audio Player (Adjustable to sidebar, with cyan controls) */}
        <Player
          isLiked={currentSong ? !!likedSongIds[currentSong.id] : false}
          onLike={() => currentSong && toggleLike(currentSong)}
          onOpenAddToPlaylist={() => currentSong && setSelectedSongForPlaylist(currentSong)}
          onToggleQueue={() => setIsRightPanelOpen((prev) => !prev)}
        />
      </div>

      {/* 3. Right Sidebar: "NOW PLAYING" & "UP NEXT" (Desktop Image 5) */}
      {isRightPanelOpen && <NowPlayingRightPanel onSongSelect={(song) => playSong(song)} />}

      {/* Spotify Import Modal */}
      <SpotifyImportModal
        isOpen={isSpotifyModalOpen}
        onClose={() => setIsSpotifyModalOpen(false)}
        onImportComplete={handlePlaylistImported}
      />

      {/* Add To Playlist Modal */}
      <AddToPlaylistModal
        song={selectedSongForPlaylist}
        isOpen={!!selectedSongForPlaylist}
        onClose={() => setSelectedSongForPlaylist(null)}
        onPlaylistUpdated={refreshPlaylists}
      />

      {/* Create Playlist Modal */}
      <CreatePlaylistModal
        isOpen={isCreatePlaylistOpen}
        onClose={() => setIsCreatePlaylistOpen(false)}
        onCreate={handleCreateNewPlaylist}
      />
    </div>
  );
}