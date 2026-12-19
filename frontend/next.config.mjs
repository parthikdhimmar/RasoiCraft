
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5001").replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_ORIGIN}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${API_ORIGIN}/uploads/:path*`,
      },
    ];
  },
  // Allow your current Cloudflare Tunnel hostname.
  allowedDevOrigins: [
    "charitable-boat-protocols-tooth.trycloudflare.com",
  ],

  // The legacy RasoiCraft browser script initializes once on the client.
  reactStrictMode: false,

  // Keep existing hash URLs such as #/home and #/favorites.
  trailingSlash: false,

  // Hide the bottom-left Next.js development indicator.
  devIndicators: false,

  poweredByHeader: false,
};

export default nextConfig;
