'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  Home,
  Library,
  Plus,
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
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [homePage, setHomePage] = useState(2);
  const [hasMoreTracks, setHasMoreTracks] = useState(true);
  const homeRequestIdRef = useRef(0);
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

  const getFilterQuery = (filter: string): string => {
    if (filter === 'Kannada') return 'kannada top hits';
    if (filter === 'Telugu') return 'telugu top hits';
    if (filter === 'Hindi') return 'hindi top hits';
    if (filter === 'English') return 'english top hits';
    if (filter === 'Punjabi') return 'punjabi top hits';
    if (filter === 'Made For You') return 'super hits';
    return 'top hits';
  };

  const dedupeSongs = (list: NormalizedSong[]): NormalizedSong[] => {
    const seen = new Set<string>();
    return list.filter((s) => {
      if (!s.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  };

  // Fetch songs based on current view/filter (loads 2 pages up front for rich catalog coverage)
  const loadHomeMusic = useCallback(async (filter: string) => {
    const requestId = ++homeRequestIdRef.current;
    let hasCached = false;
    // Check cached tracks first for instant rendering
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(`dpr_cached_tracks_${filter}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setTracks(parsed);
            hasCached = true;
          }
        }
      } catch {}
    }

    if (!hasCached) {
      setTracks([]);
    }
    setIsLoading(true);
    setHomePage(2);
    setHasMoreTracks(true);
    const query = getFilterQuery(filter);

    try {
      const [page1, page2] = await Promise.all([
        searchSongs(query, 1, 40),
        searchSongs(query, 2, 40),
      ]);
      if (requestId !== homeRequestIdRef.current) return;

      const combined = dedupeSongs([...page1, ...page2]);
      if (combined.length > 0) {
        setTracks(combined);
        setHasMoreTracks(page2.length > 0);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(`dpr_cached_tracks_${filter}`, JSON.stringify(combined));
          } catch {}
        }
      }
    } catch (err) {
      console.error('Fetch failed:', err);
    } finally {
      if (requestId === homeRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const handleLoadMoreTracks = async () => {
    if (isLoadingMore || !hasMoreTracks) return;
    const nextPage = homePage + 1;
    const query = getFilterQuery(activeFilter);
    setIsLoadingMore(true);
    try {
      const more = await searchSongs(query, nextPage, 40);
      if (more.length === 0) {
        setHasMoreTracks(false);
      } else {
        setTracks((prev) => {
          const merged = dedupeSongs([...prev, ...more]);
          if (merged.length === prev.length) {
            setHasMoreTracks(false);
          }
          return merged;
        });
        setHomePage(nextPage);
      }
    } catch (err) {
      console.error('Load more failed:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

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
    <div className="flex flex-col h-screen overflow-hidden text-white font-sans selection:bg-[#1ed760] selection:text-black">
      {/* 1. Top Floating Spatial Navigation & Search Bar (Image 1 style) */}
      <header className="w-full max-w-6xl mx-auto px-4 pt-4 pb-3 flex items-center justify-between gap-3 shrink-0 z-30">
        {/* Left: Brand / Home */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              setSelectedPlaylist(null);
              setActiveView('home');
            }}
            className={`w-10 h-10 rounded-full glass-pill flex items-center justify-center transition hover:scale-105 active:scale-95 ${
              activeView === 'home' && !selectedPlaylist ? 'bg-white/25 text-white' : 'text-white/75 hover:text-white'
            }`}
            title="Home"
          >
            <Home size={18} />
          </button>
          <img
            src="/dpr_logo.png"
            alt="DPR Music"
            onClick={() => {
              setSelectedPlaylist(null);
              setActiveView('home');
            }}
            className="hidden sm:block w-9 h-9 rounded-full object-cover border border-white/15 shadow-lg cursor-pointer"
          />
        </div>

        {/* Center: Glass Search Capsule */}
        <div className="relative flex-1 max-w-md">
          <SearchIcon
            size={17}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white/65 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => {
              setSelectedPlaylist(null);
              if (activeView !== 'search') setActiveView('search');
            }}
            onChange={(e) => {
              setSelectedPlaylist(null);
              if (activeView !== 'search') setActiveView('search');
              setSearchQuery(e.target.value);
            }}
            placeholder="What you want to play?"
            className="w-full rounded-full glass-pill pl-11 pr-4 py-2.5 text-xs md:text-sm text-white placeholder-white/55 focus:border-white/40 focus:outline-none transition"
          />
        </div>

        {/* Right: Quick Glass Actions & Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setSelectedPlaylist(null);
              setActiveView('library');
            }}
            className={`hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-pill text-xs font-semibold transition hover:bg-white/20 ${
              activeView === 'library' && !selectedPlaylist ? 'bg-white/25 text-white' : 'text-white/80'
            }`}
            title="Your Library"
          >
            <Library size={14} />
            Library
          </button>

          <button
            onClick={() => {
              setSelectedPlaylist(null);
              setActiveView('offline');
            }}
            className={`hidden md:flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-pill text-xs font-semibold transition hover:bg-white/20 ${
              activeView === 'offline' && !selectedPlaylist ? 'bg-white/25 text-white' : 'text-white/80'
            }`}
            title="Offline Downloads"
          >
            <WifiOff size={14} />
            Offline
          </button>

          <button
            onClick={() => setIsCreatePlaylistOpen(true)}
            className="hidden sm:flex items-center gap-1 px-3 py-2 rounded-full glass-pill text-xs font-semibold text-white/85 hover:bg-white/20 transition"
            title="Create Playlist"
          >
            <Plus size={14} />
            New
          </button>

          <button
            onClick={() => setIsSpotifyModalOpen(true)}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-pill text-xs font-bold text-[#1ed760] hover:bg-white/20 transition"
            title="Import from Spotify"
          >
            <Sparkles size={14} />
            Import
          </button>

          <div
            className="w-9 h-9 rounded-full glass-pill text-white flex items-center justify-center font-bold text-sm cursor-pointer hover:bg-white/25 transition select-none"
            title="Dhiren's Profile"
          >
            D
          </div>
        </div>
      </header>

      {/* 2. Main Floating Glass Window + Optional Right Queue Panel */}
      <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 md:px-4 pb-2 flex gap-4 overflow-hidden">
        <main className="glass-window rounded-[32px] flex-1 overflow-y-auto p-5 md:p-7 pb-28 md:pb-8">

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
              {/* VIEW 1: HOME (Spatial Glassmorphic Library Carousel + Feed) */}
              {activeView === 'home' && (
                <div className="space-y-7 animate-in fade-in">
                  {/* Your Library Horizontal Cover Carousel (Image 1 style) */}
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                        Your Library
                      </h2>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActiveView('library')}
                          className="px-3.5 py-1 rounded-full text-xs font-semibold glass-chip-active text-white transition"
                        >
                          Playlists
                        </button>
                        <button
                          onClick={() => setActiveFilter('Made For You')}
                          className="px-3.5 py-1 rounded-full text-xs font-semibold glass-chip text-white/80 hover:text-white transition"
                        >
                          Albums
                        </button>
                        <button
                          onClick={() => setActiveView('search')}
                          className="px-3.5 py-1 rounded-full text-xs font-semibold glass-chip text-white/80 hover:text-white transition"
                        >
                          Artist
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
                      {/* Liked Songs Card */}
                      <div
                        onClick={() =>
                          setSelectedPlaylist({
                            id: 'liked_songs',
                            name: 'Liked Songs',
                            description: 'Your favorite tracks',
                            createdAt: Date.now(),
                            songIds: likedSongsList.map((s) => s.id),
                            songs: likedSongsList,
                          })
                        }
                        className="w-32 sm:w-36 shrink-0 cursor-pointer group"
                      >
                        <div className="w-full aspect-square rounded-2xl bg-gradient-to-br from-[#5b4ef0] via-[#6e64f5] to-[#7c8cff] flex items-center justify-center shadow-lg relative overflow-hidden mb-2 group-hover:scale-[1.03] transition-transform">
                          <Heart size={36} fill="white" className="text-white drop-shadow" />
                          <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-[#1ed760] shadow-[0_0_8px_#1ed760]" />
                        </div>
                        <p className="text-xs font-bold text-white truncate">Liked Songs</p>
                        <p className="text-[11px] text-white/60 truncate">{likedSongsList.length} songs</p>
                      </div>

                      {/* User Playlists (Mine, My playlist, etc.) */}
                      {playlists.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => setSelectedPlaylist(p)}
                          className="w-32 sm:w-36 shrink-0 cursor-pointer group"
                        >
                          <div className="w-full aspect-square rounded-2xl bg-white/10 overflow-hidden shadow-lg relative mb-2 border border-white/10 group-hover:scale-[1.03] transition-transform">
                            {p.coverImage ? (
                              <img src={p.coverImage} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-white/10 text-white/60">
                                <ListMusic size={32} />
                              </div>
                            )}
                          </div>
                          <p className="text-xs font-bold text-white truncate">{p.name}</p>
                          <p className="text-[11px] text-white/60 truncate">
                            {p.songIds?.length || 0} songs
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hero Greeting */}
                  <div className="space-y-1 pt-1 border-t border-white/10">
                    <p className="text-xs md:text-sm text-white/65 font-medium">
                      {getGreeting()}, Dhiren
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                      What should the {getTimePeriodWord()}{' '}
                      <span className="text-[#1ed760]">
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
                            ? 'glass-chip-active text-white font-bold'
                            : 'glass-chip hover:bg-white/15 text-white/75'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                    <button
                      onClick={() => loadHomeMusic(activeFilter)}
                      className="p-1.5 rounded-full glass-chip hover:bg-white/15 text-white/70 hover:text-white transition ml-auto"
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

                    {isLoading && tracks.length === 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {Array.from({ length: 12 }).map((_, i) => (
                          <div
                            key={i}
                            className="aspect-square rounded-3xl bg-[#14142a]/60 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : tracks.length > 0 ? (
                      <div className="space-y-5">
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
                        {hasMoreTracks && (
                          <div className="flex justify-center pt-1">
                            <button
                              onClick={handleLoadMoreTracks}
                              disabled={isLoadingMore}
                              className="px-6 py-2.5 rounded-full glass-pill text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50 transition"
                            >
                              {isLoadingMore ? 'Loading more songs...' : 'Load More Songs'}
                            </button>
                          </div>
                        )}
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

        {/* Optional Right Sidebar: "NOW PLAYING" & "UP NEXT" */}
        {isRightPanelOpen && (
          <div className="hidden lg:block glass-window rounded-[32px] overflow-hidden shrink-0">
            <NowPlayingRightPanel onSongSelect={(song) => playSong(song)} />
          </div>
        )}
      </div>

      {/* 3. Persistent Floating 3-Pill Audio Player */}
      <Player
        isLiked={currentSong ? !!likedSongIds[currentSong.id] : false}
        onLike={() => currentSong && toggleLike(currentSong)}
        onOpenAddToPlaylist={() => currentSong && setSelectedSongForPlaylist(currentSong)}
        onToggleQueue={() => setIsRightPanelOpen((prev) => !prev)}
      />

      {/* Mobile Bottom Glass Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 glass-pill border-t border-white/15 px-6 py-2.5 flex items-center justify-around">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'search', label: 'Search', icon: SearchIcon },
          { id: 'library', label: 'Library', icon: Library },
          { id: 'offline', label: 'Offline', icon: WifiOff },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id && !selectedPlaylist;
          return (
            <button
              key={item.id}
              onClick={() => {
                setSelectedPlaylist(null);
                setActiveView(item.id as 'home' | 'search' | 'library' | 'offline');
              }}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold transition ${
                active ? 'text-[#1ed760]' : 'text-white/65 hover:text-white'
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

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