import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const DATA_DIR = join(process.cwd(), "src", "data");
const OUTPUT_PATH = join(DATA_DIR, "GAME_MASTER.json");
const SOURCE_URL = "https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json";

async function main() {
  console.log("Fetching GameMaster from PokeMiners...");
  console.log(`   Source: ${SOURCE_URL}`);

  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }

  try {
    const res = await fetch(SOURCE_URL, {
      headers: { "User-Agent": "go-companion-data-sync" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = await res.text();
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Empty or invalid GameMaster payload");
    }
    writeFileSync(OUTPUT_PATH, json);
    const sizeMB = (Buffer.byteLength(json) / 1024 / 1024).toFixed(2);
    console.log(`✅ Saved ${OUTPUT_PATH} (${sizeMB} MB, ${parsed.length} templates)`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (existsSync(OUTPUT_PATH)) {
      console.warn(`⚠️  PokeMiners fetch failed (${msg}). Keeping existing GAME_MASTER.json.`);
      process.exit(0);
    }
    console.error("Failed and no fallback GAME_MASTER.json exists:", msg);
    process.exit(1);
  }
}

main();
