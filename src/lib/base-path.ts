/**
 * Environment-aware deployment configuration.
 *
 * - Default (GitHub Pages): served from `https://koushikj872.github.io/go-companion`
 *   with `basePath: "/go-companion"`.
 * - Cloudflare Pages (`CF_PAGES=1` is automatically set by Cloudflare Pages at build time,
 *   or set `NEXT_PUBLIC_BASE_PATH="/"`): served from the root `/` with zero subpath.
 *   Set `NEXT_PUBLIC_SITE_URL="https://<your-site-or-domain>"` for canonical/sitemap URLs.
 * - Experimental / staging build (e.g. GitHub Pages once Cloudflare Pages is live):
 *   set `NEXT_PUBLIC_SITE_ENV="staging"` (sets `noindex, nofollow` and empty sitemap).
 */
const isCloudflarePages = process.env.CF_PAGES === "1";

const rawBasePath =
  process.env.NEXT_PUBLIC_BASE_PATH !== undefined
    ? process.env.NEXT_PUBLIC_BASE_PATH.trim()
    : isCloudflarePages
    ? ""
    : "/go-companion";

export const BASE_PATH = rawBasePath === "/" ? "" : rawBasePath.replace(/\/+$/, "");

const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  process.env.CF_PAGES_URL?.trim() ||
  `https://koushikj872.github.io${BASE_PATH}`;

export const SITE_URL = rawSiteUrl.replace(/\/+$/, "");

export const IS_STAGING =
  process.env.NEXT_PUBLIC_SITE_ENV?.trim().toLowerCase() === "staging";

export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;
