import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@billionbiz/ui'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
