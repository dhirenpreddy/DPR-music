import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow dev origins from environment variable if configured
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS
    ? process.env.ALLOWED_DEV_ORIGINS.split(',').map((s) => s.trim())
    : undefined,
  output: 'export',
  // Required for static image loading and deployment
  images: {
    unoptimized: true,
  },
  
  // Ensures the app works correctly when viewed on mobile browsers
  experimental: {
    // Only add experimental flags if you are using specific Next.js 16 features
  }
};

export default nextConfig;