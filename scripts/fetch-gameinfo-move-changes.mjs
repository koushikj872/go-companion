import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import https from "https";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "gameinfo-move-changes.json");
const URL = "https://pokemon.gameinfo.io/en/moves/changes";

function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => data += chunk);
      res.on("end", () => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        resolve(data);
      });
    }).on("error", reject);
  });
}

function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&rarr;/g, "→")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function parseMoveChanges(html) {
  const changes = [];
  
  // Find all h2 date headers with positions
  const h2Regex = /<h2[^>]*><time datetime="([^"]+)">([^<]+)<\/time><\/h2>/g;
  const dateSections = [];
  let m;
  while ((m = h2Regex.exec(html)) !== null) {
    dateSections.push({
      datetime: m[1],
      display: m[2],
      pos: m.index,
    });
  }
  
  // Find all h3 category headers with positions
  const h3Regex = /<h3[^>]*>(Trainer Battles|Raids & gyms|Who learns what)<\/h3>/g;
  const categorySections = [];
  let cm;
  while ((cm = h3Regex.exec(html)) !== null) {
    categorySections.push({
      category: cm[1],
      pos: cm.index,
    });
  }
  
  // Find all table rows with positions
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gs;
  let rm;
  while ((rm = rowRegex.exec(html)) !== null) {
    const rowHtml = rm[0];
    const rowPos = rm.index;
    
    // Find the nearest date before this row
    let currentDate = null;
    for (const d of dateSections) {
      if (d.pos < rowPos) currentDate = d;
    }
    
    // Find the nearest category before this row
    let currentCategory = null;
    for (const c of categorySections) {
      if (c.pos < rowPos) currentCategory = c;
    }
    
    if (!currentDate || !currentCategory) continue;
    
    // Extract move name and URL from first cell
    // The move name may be wrapped in <span> tags inside the <a>
    const moveMatch = rowHtml.match(/<a href="\/en\/moves\/(\d+)-([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!moveMatch) continue;
    
    const moveId = moveMatch[1];
    const moveSlug = moveMatch[2];
    const moveName = stripHtml(moveMatch[3]);
    
    // Skip Plus moves (+moves) as requested
    if (moveName.includes("+")) continue;
    
    // Extract change description from second cell
    const afterFirstTd = rowHtml.substring(rowHtml.indexOf("</td>") + 5);
    const changeText = stripHtml(afterFirstTd);
    
    changes.push({
      date: currentDate.display,
      datetime: currentDate.datetime,
      category: currentCategory.category,
      moveName,
      moveUrl: `/en/moves/${moveId}-${moveSlug}`,
      moveId,
      change: changeText,
      isNew: changeText.includes("New") || changeText.includes("new"),
      isLearnChange: currentCategory.category === "Who learns what",
    });
  }
  
  return changes;
}

async function main() {
  console.log("Fetching Pokemon.gameinfo.io move changes...");
  console.log(`   Source: ${URL}`);
  
  try {
    const html = await fetchHtml(URL);
    const changes = parseMoveChanges(html);
    
    const newMoves = changes.filter(c => c.isNew);
    const statChanges = changes.filter(c => !c.isNew && c.category !== "Who learns what");
    const learnChanges = changes.filter(c => c.category === "Who learns what");
    
    const result = {
      generatedAt: new Date().toISOString(),
      source: URL,
      totalChanges: changes.length,
      newMoves: newMoves.length,
      statChanges: statChanges.length,
      learnChanges: learnChanges.length,
      changes,
      newMoves,
      statChanges,
      learnChanges,
    };
    
    if (!existsSync(join(ROOT, "src", "data"))) {
      mkdirSync(join(ROOT, "src", "data"), { recursive: true });
    }
    
    writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2));
    
    console.log(`\n✓ Saved to ${OUTPUT_PATH}`);
    console.log(`   Total changes: ${changes.length}`);
    console.log(`   New moves: ${newMoves.length}`);
    console.log(`   Stat changes: ${statChanges.length}`);
    console.log(`   Learn changes: ${learnChanges.length}`);
    
    console.log("\n--- New non-Plus moves ---");
    for (const m of newMoves) {
      console.log(`  ${m.date} [${m.category}]: ${m.moveName}`);
      console.log(`    Change: ${m.change}`);
    }
    
    console.log("\n--- Stat changes (non-Plus) ---");
    for (const m of statChanges) {
      console.log(`  ${m.date} [${m.category}]: ${m.moveName} — ${m.change}`);
    }
    
    console.log("\n--- Who learns what (non-Plus) ---");
    for (const m of learnChanges) {
      console.log(`  ${m.date} [${m.category}]: ${m.moveName} — ${m.change}`);
    }
    
  } catch (err) {
    console.error("Failed:", err.message);
    process.exit(1);
  }
}

main();
