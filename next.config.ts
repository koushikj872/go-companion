import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
        pathname: "/PokeAPI/sprites/**",
      },
    ],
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
