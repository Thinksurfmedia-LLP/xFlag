import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdfkit'],
  async redirects() {
    // /home is a legacy URL that was never published; send it to the homepage.
    return [
      { source: '/home', destination: '/', permanent: true },
      { source: '/home/', destination: '/', permanent: true },
    ];
  },
};

export default nextConfig;
