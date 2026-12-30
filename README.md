# ⚡ GO Companion

A free, ad-free, statically exported **Pokémon GO** companion built with **Next.js 16**.

**Live Site (GitHub Pages):** https://koushikj872.github.io/go-companion/

## Features
- **Pokédex (`1,967` forms)** — Base stats, Max CP (Lv 40/50/51), Mega Levels 1–4 & Plus Moves (`+`), Shadow forms, Dynamax/Gigantamax forms, movesets & simulation settings.
- **Move Pool & Plus Moves (`/move-pool/`)** — Tracks GameInfo move additions, learnset changes, PvE/PvP rebalances, grouped signature disks (e.g. Silvally's 18 `Multi Attack` types), and LeekDuck-based predictions for unconfirmed Plus Moves.
- **Live Events, Raid Bosses, Eggs & News** — Synced automatically from LeekDuck with client-side refresh.
- **PvP & PvE Rankings** — PvPoke rankings (Great / Ultra / Master Leagues) plus raid attacker & Max Battle tier lists.
- **Tools** — Interactive Type Chart and CP/IV Calculator.

## Data Sources
- [PokeMiners GameMaster](https://github.com/PokeMiners/game_masters)
- [Pokémon GameInfo](https://pokemon.gameinfo.io)
- [LeekDuck](https://leekduck.com)
- [PvPoke](https://pvpoke.com)
- [PokeAPI](https://pokeapi.co)

## Environments (Staging vs. Production)

`src/lib/base-path.ts`, `next.config.ts`, `src/app/robots.ts`, `src/app/sitemap.ts`, and `src/app/layout.tsx` read four optional build-time environment variables:

| Variable | GitHub Pages (Staging / Current) | Cloudflare Pages (Production) |
| --- | --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | `/go-companion` *(default)* | `/` *(or omit — `CF_PAGES=1` auto-sets `""`)* |
| `NEXT_PUBLIC_SITE_URL` | `https://koushikj872.github.io/go-companion` *(default)* | `https://<your-project>.pages.dev` or custom domain |
| `NEXT_PUBLIC_SITE_ENV` | `staging` *(sets `noindex` & empty sitemap once prod is live)* | `production` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | *(optional)* | Your Search Console token |

### Cloudflare Pages Setup
1. Connect this GitHub repository to **Cloudflare Pages**.
2. Set build command to `npm run build` and output directory to `out`.
3. Add the environment variables from the **Production** column above.
4. `public/_headers` automatically applies security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`) and `X-Robots-Tag: noindex` on `*.pages.dev` branch preview deployments.
5. Once Cloudflare Pages is live, set `NEXT_PUBLIC_SITE_ENV: staging` on your GitHub Pages workflow so Google only indexes the production domain.

## Local Development

```bash
npm install
npm run dev
```

To refresh upstream data and build the static export locally:

```bash
node scripts/fetch-live-data.mjs
npm run data:fetch
npm run build
```

## Disclaimer
GO Companion is a fan-made project. Pokémon and Pokémon GO are trademarks of Nintendo, The Pokémon Company, and Niantic.
