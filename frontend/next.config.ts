import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'randomuser.me',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },

  async redirects() {
    // Legacy marketing URLs should redirect before App Router streaming begins.
    return [
      { source: "/problem-bank", destination: "/platform/problem-bank", permanent: true },
      { source: "/workspace", destination: "/platform/coding-workspace", permanent: true },
      { source: "/ai-tutor", destination: "/platform/ai-tutor", permanent: true },
      { source: "/ai-analysis", destination: "/platform/ai-tutor", permanent: true },
      { source: "/learning-roadmap", destination: "/platform/learning-roadmap", permanent: true },
      { source: "/events", destination: "/calendar", permanent: true },
    ];
  },

  async headers() {
    return [
      { source: "/:path(dashboard|profile|submission|roadmap|sprint|problems|usage|admin|contest|auth)/:rest*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;
