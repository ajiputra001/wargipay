import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev memakai .next-dev agar tidak pernah menimpa build production (.next).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [
      {
        // APK harus selalu versi terbaru — jangan sampai cache CDN menyajikan
        // build lama selama 4 jam (penyebab update "tidak pernah berhasil").
        source: "/wargipay.apk",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
    ];
  },
};

export default nextConfig;
