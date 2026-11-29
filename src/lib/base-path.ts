/**
 * Base path for the deployed site.
 *
 * GitHub Pages serves this project from `https://<user>.github.io/go-companion/`,
 * so every asset URL and `fetch()` call made from the browser must be prefixed
 * with this value. `next.config.ts` imports the same constant for `basePath`,
 * which keeps the two in sync.
 */
export const BASE_PATH = "/go-companion";
