/**
 * Fetch live Pokémon GO Events, Raid Bosses, and Egg Pool data from LeekDuck (zhenga8533/leak-duck).
 * Validates JSON payloads before writing to public/data/live/ so transient failures never overwrite
 * existing baked fallback data with empty objects.
 */

import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public", "data", "live");
mkdirSync(OUT_DIR, { recursive: true });

const FEEDS = [
  {
    name: "events",
    url: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/events.json",
    outFile: join(OUT_DIR, "events.json"),
  },
  {
    name: "raid_bosses",
    url: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/raid_bosses.json",
    outFile: join(OUT_DIR, "raid_bosses.json"),
  },
  {
    name: "egg_pool",
    url: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/egg_pool.json",
    outFile: join(OUT_DIR, "egg_pool.json"),
  },
];

async function main() {
  let okCount = 0;

  for (const feed of FEEDS) {
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "go-companion-live-sync" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const keyCount = Array.isArray(data)
        ? data.length
        : data && typeof data === "object"
        ? Object.keys(data).length
        : 0;
      if (keyCount === 0) {
        throw new Error("Empty payload");
      }

      writeFileSync(feed.outFile, JSON.stringify(data, null, 2));
      console.log(`✅ Updated ${feed.name} (${keyCount} top-level groups/entries)`);
      okCount++;
    } catch (err) {
      const hasFallback = existsSync(feed.outFile);
      console.warn(
        `⚠️  Failed to fetch ${feed.name} (${err instanceof Error ? err.message : String(err)}). ` +
          (hasFallback ? "Keeping existing baked fallback." : "No fallback present; writing empty object.")
      );
      if (!hasFallback) {
        writeFileSync(feed.outFile, "{}");
      }
    }
  }

  console.log(`Done live sync (${okCount}/${FEEDS.length} updated).`);
}

main().catch((err) => {
  console.error("Live sync failed:", err);
  process.exit(0);
});
