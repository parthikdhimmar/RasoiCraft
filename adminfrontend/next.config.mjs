/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:5001/api/:path*"
      },
      {
        source: "/uploads/:path*",
        destination: "http://127.0.0.1:5001/uploads/:path*"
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
