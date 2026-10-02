'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  Search,
  Library,
  Plus,
  WifiOff,
  Sparkles,
  ListMusic,
  Music2,
  TrendingUp,
  Disc3,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
  Flame,
} from 'lucide-react';
import { Playlist } from '../../lib/types';
import { usePlayer } from '../../lib/PlayerContext';

interface SidebarProps {
  activeView: string;
  setView: (view: string) => void;
  playlists: Playlist[];
  onOpenImportSpotify: () => void;
  onOpenCreatePlaylist: () => void;
  onSelectPlaylist: (playlist: Playlist) => void;
  onSelectQuickBrowse?: (genre: string) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  width?: number;
  onWidthChange?: (width: number) => void;
}

export default function Sidebar({
  activeView,
  setView,
  playlists = [],
  onOpenImportSpotify,
  onOpenCreatePlaylist,
  onSelectPlaylist,
  onSelectQuickBrowse,
  isCollapsed = false,
  onToggleCollapse,
  width = 256,
  onWidthChange,
}: SidebarProps) {
  const { isAutoDownload, toggleAutoDownload, isPlaying, currentSong } = usePlayer();
  const [isDragging, setIsDragging] = useState(false);
  const dragStartXRef = useRef(0);
  const dragStartWidthRef = useRef(width);

  // Drag resizer handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    dragStartWidthRef.current = isCollapsed ? 72 : width;
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - dragStartXRef.current;
      const proposedWidth = dragStartWidthRef.current + delta;

      if (proposedWidth < 120) {
        if (!isCollapsed && onToggleCollapse) {
          onToggleCollapse();
        }
      } else {
        if (isCollapsed && onToggleCollapse) {
          onToggleCollapse();
        }
        const clampedWidth = Math.min(Math.max(proposedWidth, 190), 380);
        if (onWidthChange) {
          onWidthChange(clampedWidth);
        }
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isCollapsed, onToggleCollapse, onWidthChange]);

  const currentWidth = isCollapsed ? 72 : width;

  return (
    <>
      {/* Desktop Sidebar (Theme: Midnight Navy with Electric Cyan & Violet Accents) */}
      <aside
        style={{ width: `${currentWidth}px` }}
        className={`hidden md:flex flex-col relative bg-[#0d0d21] border-r border-white/5 h-screen select-none shrink-0 ${
          isDragging ? '' : 'transition-[width] duration-200 ease-out'
        } ${isCollapsed ? 'px-2 py-4' : 'p-5'}`}
      >
        {/* Resize Handle on right border */}
        <div
          onMouseDown={handleMouseDown}
          onDoubleClick={onToggleCollapse}
          className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize hover:bg-[#4ce3e5]/60 active:bg-[#4ce3e5] transition-colors z-30 group"
          title="Drag to resize, double-click to collapse/expand"
        >
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-8 bg-zinc-700 group-hover:bg-[#4ce3e5] rounded-full transition-colors" />
        </div>

        {/* Brand Header */}
        <div
          className={`flex items-center ${
            isCollapsed ? 'flex-col gap-3 justify-center mb-6' : 'justify-between mb-7'
          }`}
        >
          <div
            onClick={isCollapsed ? onToggleCollapse : undefined}
            className={`flex items-center gap-3 ${isCollapsed ? 'cursor-pointer' : ''}`}
            title={isCollapsed ? 'Click to expand sidebar' : undefined}
          >
            {/* DPR Music Official 3D Logo */}
            <div className="w-10 h-10 rounded-2xl overflow-hidden shadow-lg shadow-cyan-500/20 shrink-0 border border-white/10 bg-[#121226]">
              <img
                src="/dpr_logo.png"
                alt="DPR Music"
                className="w-full h-full object-cover"
              />
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden min-w-0">
                <h1 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-1 truncate">
                  DPR <span className="text-[#4ce3e5]">Music</span>
                </h1>
                <span className="text-[10px] text-zinc-400 font-semibold tracking-wider uppercase block -mt-1 truncate">
                  Hi-Fi Audio
                </span>
              </div>
            )}
          </div>

          {/* Collapse / Expand Toggle Button */}
          {onToggleCollapse && (
            <div className="relative group/toggle">
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/5 transition"
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2 py-1 text-[11px] font-semibold text-white shadow-2xl opacity-0 group-hover/toggle:opacity-100 transition-opacity">
                {isCollapsed ? 'Expand sidebar' : 'Collapse to small'}
              </div>
            </div>
          )}
        </div>

        {/* Primary Navigation Pill Container (Image 5 & Image 1) */}
        <nav className="space-y-1 bg-[#13132b] p-2 rounded-3xl border border-white/5">
          {/* HOME */}
          <div className="relative group/item">
            <button
              onClick={() => setView('home')}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
              } rounded-2xl text-xs font-bold transition ${
                activeView === 'home'
                  ? 'bg-[#222248] text-[#4ce3e5] shadow-lg shadow-cyan-400/10'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Home size={18} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Home</span>}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/item:opacity-100 transition-opacity">
                Home
              </div>
            )}
          </div>

          {/* SEARCH */}
          <div className="relative group/item">
            <button
              onClick={() => setView('search')}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
              } rounded-2xl text-xs font-bold transition ${
                activeView === 'search'
                  ? 'bg-[#222248] text-[#4ce3e5] shadow-lg shadow-cyan-400/10'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Search size={18} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Search</span>}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/item:opacity-100 transition-opacity">
                Search
              </div>
            )}
          </div>

          {/* LIBRARY */}
          <div className="relative group/item">
            <button
              onClick={() => setView('library')}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
              } rounded-2xl text-xs font-bold transition ${
                activeView === 'library'
                  ? 'bg-[#222248] text-[#4ce3e5] shadow-lg shadow-cyan-400/10'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Library size={18} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Your Library</span>}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/item:opacity-100 transition-opacity">
                Your Library
              </div>
            )}
          </div>

          {/* OFFLINE */}
          <div className="relative group/item">
            <button
              onClick={() => setView('offline')}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
              } rounded-2xl text-xs font-bold transition ${
                activeView === 'offline'
                  ? 'bg-[#222248] text-[#4ce3e5] shadow-lg shadow-cyan-400/10'
                  : 'text-zinc-400 hover:text-[#4ce3e5] hover:bg-white/5'
              }`}
            >
              <WifiOff size={18} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Offline</span>}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/item:opacity-100 transition-opacity">
                Offline Downloads
              </div>
            )}
          </div>
        </nav>

        {/* BROWSE / CURATED GENRES (Matching Image 5) */}
        {!isCollapsed && (
          <div className="mt-6 space-y-1">
            <p className="text-[11px] tracking-widest uppercase font-bold text-zinc-500 px-3 mb-2">
              Browse
            </p>
            {[
              { name: 'Top Charts', icon: TrendingUp },
              { name: 'Telugu Melodies', icon: Music2 },
              { name: 'Hindi Hits', icon: Flame },
              { name: 'Kannada Hits', icon: Disc3 },
            ].map((item) => (
              <button
                key={item.name}
                onClick={() => onSelectQuickBrowse && onSelectQuickBrowse(item.name)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition text-left"
              >
                <item.icon size={16} className="text-zinc-500 group-hover:text-white" />
                <span className="truncate">{item.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Action Prompts (Spotify Import & Create Playlist) */}
        <div
          className={`border-t border-white/5 ${
            isCollapsed ? 'pt-4 mt-4 space-y-2' : 'pt-4 mt-4 space-y-2'
          }`}
        >
          {/* Import Spotify Button */}
          <div className="relative group/action">
            <button
              onClick={onOpenImportSpotify}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2.5'
              } rounded-2xl bg-gradient-to-r from-[#1e1b4b] to-[#162a3f] hover:from-[#2e266f] hover:to-[#1e3c5a] text-[#4ce3e5] border border-cyan-400/20 text-xs font-bold shadow-md transition active:scale-95`}
              title="Import from Spotify"
            >
              <span className="flex items-center gap-2 truncate">
                <Sparkles size={16} className="text-[#4ce3e5] shrink-0" />
                {!isCollapsed && <span className="truncate">Import Spotify</span>}
              </span>
              {!isCollapsed && (
                <span className="text-[9px] bg-[#4ce3e5]/20 text-[#4ce3e5] px-1.5 py-0.5 rounded font-mono">
                  PRO
                </span>
              )}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/action:opacity-100 transition-opacity">
                Import from Spotify
              </div>
            )}
          </div>

          {/* New Playlist Button */}
          <div className="relative group/action">
            <button
              onClick={onOpenCreatePlaylist}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
              } rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition`}
              title="Create Playlist"
            >
              <Plus size={17} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Create Playlist</span>}
            </button>
            {isCollapsed && (
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/action:opacity-100 transition-opacity">
                Create Playlist
              </div>
            )}
          </div>
        </div>

        {/* User Playlists List (with Soundwave indicator if playing from it!) */}
        <div className="mt-3 flex-1 overflow-y-auto pr-1 min-h-0">
          {!isCollapsed && (
            <p className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 mb-2 px-3 truncate">
              Playlists ({playlists.length})
            </p>
          )}
          <div className="space-y-1">
            {playlists.map((p) => {
              const isPlaylistActive =
                isPlaying && currentSong && p.songIds?.includes(currentSong.id);

              return (
                <div key={p.id} className="relative group/pl">
                  <button
                    onClick={() => onSelectPlaylist(p)}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center p-2' : 'justify-between px-3 py-1.5'
                    } rounded-xl text-xs transition ${
                      isPlaylistActive
                        ? 'bg-[#4ce3e5]/10 text-[#4ce3e5] font-bold border border-[#4ce3e5]/30'
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <ListMusic
                        size={15}
                        className={
                          isPlaylistActive ? 'text-[#4ce3e5]' : 'text-zinc-500 shrink-0'
                        }
                      />
                      {!isCollapsed && <span className="truncate">{p.name}</span>}
                    </span>

                    {/* Animated sound equalizer bars if active! (Image 1 feature) */}
                    {isPlaylistActive && !isCollapsed && (
                      <span className="flex items-end gap-0.5 shrink-0 ml-1">
                        <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-1" />
                        <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-2" />
                        <span className="w-0.5 bg-[#4ce3e5] rounded-full animate-soundwave-3" />
                      </span>
                    )}
                  </button>
                  {isCollapsed && (
                    <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/pl:opacity-100 transition-opacity">
                      {p.name} ({p.songIds?.length || 0})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Auto-Download Settings Toggle */}
        <div className="mt-auto pt-3 border-t border-white/5 shrink-0">
          {isCollapsed ? (
            <div className="relative group/autodownload flex justify-center">
              <button
                type="button"
                onClick={toggleAutoDownload}
                className={`p-2.5 rounded-2xl border transition relative ${
                  isAutoDownload
                    ? 'bg-[#4ce3e5]/15 border-[#4ce3e5]/40 text-[#4ce3e5] shadow-[0_0_12px_rgba(76,227,229,0.25)]'
                    : 'bg-[#14142a] border-white/5 text-zinc-400 hover:text-white'
                }`}
                title="Toggle Auto-Download"
              >
                <Download size={18} />
                <span
                  className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                    isAutoDownload ? 'bg-[#4ce3e5] animate-pulse' : 'bg-zinc-600'
                  }`}
                />
              </button>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#191938] border border-white/10 px-2.5 py-1 text-xs font-semibold text-white shadow-xl opacity-0 group-hover/autodownload:opacity-100 transition-opacity">
                Auto-Download: {isAutoDownload ? 'ON' : 'OFF'}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-[#14142a] border border-white/5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-300">Auto-Download</span>
                <button
                  type="button"
                  onClick={toggleAutoDownload}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    isAutoDownload ? 'bg-[#4ce3e5]' : 'bg-zinc-700'
                  }`}
                  title="Toggle automatic background download of played songs"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-black shadow-lg ring-0 transition duration-200 ease-in-out ${
                      isAutoDownload ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <p className="text-[10px] text-zinc-400 leading-tight">
                {isAutoDownload
                  ? 'Songs download automatically when played'
                  : 'Manual: download button saves tracks offline'}
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (Matching Image 2) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0d0d21]/95 border-t border-white/10 backdrop-blur-2xl px-4 py-2 flex items-center justify-around h-16">
        <button
          onClick={() => setView('home')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold transition ${
            activeView === 'home' ? 'text-[#4ce3e5]' : 'text-zinc-500'
          }`}
        >
          <Home size={20} />
          <span>Home</span>
        </button>

        <button
          onClick={() => setView('search')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold transition ${
            activeView === 'search' ? 'text-[#4ce3e5]' : 'text-zinc-500'
          }`}
        >
          <Search size={20} />
          <span>Search</span>
        </button>

        <button
          onClick={() => setView('library')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold transition ${
            activeView === 'library' ? 'text-[#4ce3e5]' : 'text-zinc-500'
          }`}
        >
          <Library size={20} />
          <span>Library</span>
        </button>

        <button
          onClick={() => setView('offline')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold transition ${
            activeView === 'offline' ? 'text-[#4ce3e5]' : 'text-zinc-500'
          }`}
        >
          <WifiOff size={20} />
          <span>Offline</span>
        </button>

        <button
          onClick={onOpenImportSpotify}
          className="flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-semibold text-[#4ce3e5]"
        >
          <Sparkles size={20} />
          <span>Import</span>
        </button>
      </nav>
    </>
  );
}