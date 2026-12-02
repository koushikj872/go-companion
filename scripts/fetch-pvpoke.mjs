/**
 * Fetch PvPoke pre-calculated PvP rankings (MIT Licensed - Copyright (c) 2019 pvpoke)
 *
 * Fetches ranking JSON files from PvPoke's GitHub repository and saves them locally.
 * Validates each payload so transient failures never overwrite existing rankings with invalid data.
 *
 * Output: scripts/out/pvpoke-raw/<league>/<category>.json
 */

import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "scripts", "out", "pvpoke-raw");
mkdirSync(OUT_DIR, { recursive: true });

const LEAGUES = [
  { key: "great", name: "Great League", cp: 1500 },
  { key: "ultra", name: "Ultra League", cp: 2500 },
  { key: "master", name: "Master League", cp: 10000 },
];

const CATEGORIES = [
  "overall", "consistency", "leads", "switches", "closers", "chargers", "attackers",
];

const GITHUB_RAW = "https://raw.githubusercontent.com/pvpoke/pvpoke/master";

async function fetchPvpokeData() {
  console.log("Fetching PvPoke rankings data...\n");
  let updatedCount = 0;
  let failedCount = 0;

  for (const league of LEAGUES) {
    const leagueDir = join(OUT_DIR, league.key);
    mkdirSync(leagueDir, { recursive: true });

    const results = await Promise.all(
      CATEGORIES.map(async (category) => {
        const url = `${GITHUB_RAW}/src/data/rankings/all/${category}/rankings-${league.cp}.json`;
        const outPath = join(leagueDir, `${category}.json`);
        try {
          const res = await fetch(url, {
            headers: { "User-Agent": "go-companion-pvp-sync" },
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = await res.json();
          if (!Array.isArray(data) || data.length === 0) {
            throw new Error("Empty array");
          }
          writeFileSync(outPath, JSON.stringify(data));
          updatedCount++;
          return `  ✅ ${league.name} / ${category}: ${data.length} Pokemon`;
        } catch (err) {
          failedCount++;
          const kept = existsSync(outPath) ? "kept existing" : "missing";
          return `  ⚠️  ${league.name} / ${category}: ${err instanceof Error ? err.message : String(err)} (${kept})`;
        }
      })
    );

    for (const line of results) console.log(line);
    console.log("");
  }

  const attribution = {
    source: "PvPoke",
    repository: "https://github.com/pvpoke/pvpoke",
    license: "MIT License",
    copyright: "Copyright (c) 2019 pvpoke",
    notice: "PvP battle mechanics and data structures used under MIT License. Pokemon names, stats, and assets remain IP of Nintendo, Creatures Inc., GAME FREAK, and Niantic. This site is not affiliated with or endorsed by Niantic, Inc., Nintendo, or The Pokemon Company.",
    fetchedAt: new Date().toISOString(),
    updatedFiles: updatedCount,
    failedFiles: failedCount,
    leagues: LEAGUES.map((l) => ({ key: l.key, name: l.name, cp: l.cp })),
    categories: CATEGORIES,
  };
  writeFileSync(join(OUT_DIR, "attribution.json"), JSON.stringify(attribution, null, 2));

  console.log(`Done! Updated ${updatedCount} files (${failedCount} failed) -> scripts/out/pvpoke-raw/`);
}

fetchPvpokeData().catch((err) => {
  console.warn("⚠️  PvPoke rankings fetch failed cleanly:", err instanceof Error ? err.message : String(err));
  process.exit(0);
});
