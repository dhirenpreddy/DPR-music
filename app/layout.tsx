import type { Metadata } from 'next';
import './globals.css';
import { PlayerProvider } from '../lib/PlayerContext';

export const metadata: Metadata = {
  title: 'DPR Music',
  description: 'Hi-Fi Music Streaming & Offline Playback',
  icons: {
    icon: '/dpr_logo.png',
    apple: '/dpr_logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-black text-white selection:bg-emerald-500 selection:text-black">
        <PlayerProvider>
          {children}
        </PlayerProvider>
      </body>
    </html>
  );
}