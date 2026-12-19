const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://rasoicraft.onrender.com").replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_ORIGIN}/api/:path*`
      },
      {
        source: "/uploads/:path*",
        destination: `${API_ORIGIN}/uploads/:path*`
      },
      {
        source: "/images/:path*",
        destination: "http://127.0.0.1:3003/images/:path*"
      }
    ];
  },
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false
};

export default nextConfig;
