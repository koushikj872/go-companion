import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',
  basePath: '/go-companion', 
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
        pathname: "/PokeAPI/sprites/**",
      },
    ],
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: "/db/pokemon/:id",
        destination: "/pokedex/:id",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
