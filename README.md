# DPR Music

A spatial glassmorphic music streaming & offline player built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, and **Capacitor** (Android).

## Features

- **Spatial Glassmorphic UI**:
  - Floating top navigation & search capsule (`What you want to play?`)
  - Frosted glass main window with a horizontal **Your Library** cover-art carousel, **Recently played** row, and multi-language curated feeds (`Made For You`, `Telugu`, `Hindi`, `Kannada`, `English`, `Punjabi`)
  - Floating 3-pill bottom player dock with glowing progress bar and persisted volume
  - Expandable **Floating Glass Now-Playing Card** with frosted context menu (`Share`, `Go to artist's radio`, `Like`, `Add to playlist`, `Save for offline`, `Queue`, `Lyrics`)
- **Smart Shuffle**:
  - Cycles through **Off → Shuffle → Smart Shuffle → Off**
  - Smart Shuffle fetches similar track suggestions and interleaves them into the active queue, then cleanly restores the original order when turned off
- **Playlists & Spotify Sync**:
  - Pre-seeded **`Mine`** (339 resolved tracks) and **`My playlist`** in IndexedDB on first launch
  - **Add songs** modal inside playlists with search, one-tap add, and recently played suggestions
  - **On-device Spotify import & sync** via Spotify's public embed metadata (no separate backend server required) with title/artist/duration matching
- **Offline Playback**:
  - Download individual tracks or full playlists to IndexedDB for offline listening, with optional **Auto-Download**
- **Resilient Audio Engine**:
  - Automatic quality fallback (`320kbps` → `160kbps` → `96kbps`) and skip-on-error handling

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Build & Mobile (Capacitor)

```bash
# Type-check & production build
npx tsc --noEmit
npm run build

# Sync web assets to Android
npx cap sync android
```
