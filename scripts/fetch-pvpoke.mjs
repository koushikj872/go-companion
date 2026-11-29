/**
 * Fetch PvPoke pre-calculated PvP rankings (MIT Licensed - Copyright (c) 2019 pvpoke)
 *
 * Fetches ranking JSON files from PvPoke's GitHub repository and saves them locally.
 * Data is updated by PvPoke whenever game changes happen (new Pokemon, moves, balance).
 *
 * Leagues fetched:
 *   - Great League (1500 CP)
 *   - Ultra League (2500 CP)
 *   - Master League (10000 CP)
 *
 * Categories: overall, consistency, leads, switches, closers, chargers, attackers
 *
 * Output: scripts/out/pvpoke-raw/<league>/<category>.json
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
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

  for (const league of LEAGUES) {
    const leagueDir = join(OUT_DIR, league.key);
    mkdirSync(leagueDir, { recursive: true });

    for (const category of CATEGORIES) {
      const url = `${GITHUB_RAW}/src/data/rankings/all/${category}/rankings-${league.cp}.json`;
      const outPath = join(leagueDir, `${category}.json`);

      try {
        const res = await fetch(url);
        if (!res.ok) {
          console.log(`  ⚠️  ${league.name} / ${category}: ${res.status} (not available)`);
          continue;
        }

        const data = await res.json();
        writeFileSync(outPath, JSON.stringify(data, null, 2));

        console.log(`  ✅ ${league.name} / ${category}: ${data.length} Pokemon`);
      } catch (err) {
        console.log(`  ❌ ${league.name} / ${category}: ${err.message}`);
      }
    }
    console.log("");
  }

  // Also save attribution info
  const attribution = {
    source: "PvPoke",
    repository: "https://github.com/pvpoke/pvpoke",
    license: "MIT License",
    copyright: "Copyright (c) 2019 pvpoke",
    notice: "PvP battle mechanics and data structures used under MIT License. Pokemon names, stats, and assets remain IP of Nintendo, Creatures Inc., GAME FREAK, and Niantic. This site is not affiliated with or endorsed by Niantic, Inc., Nintendo, or The Pokemon Company.",
    fetchedAt: new Date().toISOString(),
    leagues: LEAGUES.map(l => ({ key: l.key, name: l.name, cp: l.cp })),
    categories: CATEGORIES,
  };
  writeFileSync(join(OUT_DIR, "attribution.json"), JSON.stringify(attribution, null, 2));

  console.log("Done! Data saved to scripts/out/pvpoke-raw/");
}

fetchPvpokeData().catch(err => {
  console.error("Fetch failed:", err);
  process.exit(1);
});
