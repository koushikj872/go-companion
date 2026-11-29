import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import https from "https";

const DATA_DIR = join(process.cwd(), "src", "data");
const OUTPUT_PATH = join(DATA_DIR, "GAME_MASTER.json");
const SOURCE_URL = "https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json";

function downloadFile(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download: ${res.statusCode}`));
        return;
      }
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => resolve(data));
    }).on("error", reject);
  });
}

async function main() {
  console.log("Fetching GameMaster from PokeMiners...");
  console.log(`   Source: ${SOURCE_URL}`);

  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }

  try {
    const json = await downloadFile(SOURCE_URL);
    writeFileSync(OUTPUT_PATH, json);
    const sizeMB = (Buffer.byteLength(json) / 1024 / 1024).toFixed(2);
    console.log(`Saved to ${OUTPUT_PATH} (${sizeMB} MB)`);
  } catch (err) {
    console.error("Failed:", err);
    process.exit(1);
  }
}

main();