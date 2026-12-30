import type { NextConfig } from "next";
import { BASE_PATH, IS_STAGING, SITE_URL } from "./src/lib/base-path";

/**
 * Static export configuration for GitHub Pages and Cloudflare Pages.
 *
 * - `output: "export"`  -> builds a fully static site into ./out
 * - `basePath`           -> "/go-companion" on GitHub Pages, "" on Cloudflare Pages (`CF_PAGES=1`)
 * - `trailingSlash`      -> produces /path/index.html for /path/
 *
 * NOTE: `redirects()` is intentionally NOT used here. Next.js does not support
 * custom redirects with `output: "export"`.
 */
const BUILD_ID =
  process.env.GITHUB_SHA?.slice(0, 8) || String(Date.now());

const nextConfig: NextConfig = {
  output: "export",
  ...(BASE_PATH ? { basePath: BASE_PATH } : {}),
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
    NEXT_PUBLIC_BASE_PATH: BASE_PATH,
    NEXT_PUBLIC_SITE_URL: SITE_URL,
    NEXT_PUBLIC_SITE_ENV: IS_STAGING ? "staging" : "production",
  },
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
};

export default nextConfig;
