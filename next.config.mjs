/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Do not list e2b in serverExternalPackages: it require()s an ES module (chalk),
  // which crashes at load where Node has that turned off, as on Vercel. Bundling avoids it.
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
      ],
    }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
