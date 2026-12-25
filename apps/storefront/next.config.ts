import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@billionbiz/ui', '@billionbiz/theme-sdk', '@billionbiz/contracts'],
};

export default nextConfig;
