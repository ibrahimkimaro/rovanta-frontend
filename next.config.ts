import type { NextConfig } from "next";

const backendTarget =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.VERCEL ? "https://revanta-backend.onrender.com" : "http://backend:8000");
const realtimeTarget =
  process.env.REALTIME_CHAT_URL ||
  (process.env.VERCEL ? "https://revanta-backend.onrender.com" : "http://realtime-chat:4000");

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self' http: https: ws: wss: data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; img-src 'self' http: https: data: blob:; font-src 'self' https://fonts.gstatic.com data:; frame-ancestors 'none'; base-uri 'self';",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendTarget}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${backendTarget}/uploads/:path*`,
      },
      {
        source: "/socket/:path*",
        destination: `${realtimeTarget}/socket/:path*`,
      },
    ];
  },
};

export default nextConfig;
