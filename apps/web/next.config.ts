import type { NextConfig } from 'next';

const backendOrigin =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : '');

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    if (!backendOrigin) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin.replace(/\/$/, '')}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
