import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { join } from "path";
import https from "https";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "mega-plus-move-changes.json");
const GAMEINFO_URL = "https://pokemon.gameinfo.io/en/moves/changes";
const PVPOKE_PATH = join(ROOT, "src", "data", "GAME_MASTER_PVPOKE.json");
const CUSTOM_MOVES_PATH = join(ROOT, "src", "data", "custom-moves.json");
const OUR_MOVES_PATH = join(ROOT, "public", "data", "processed", "moves.json");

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
  
  const h2Regex = /<h2[^>]*><time datetime="([^"]+)">([^<]+)<\/time><\/h2>/g;
  const dateSections = [];
  let m;
  while ((m = h2Regex.exec(html)) !== null) {
    dateSections.push({ datetime: m[1], display: m[2], pos: m.index });
  }
  
  const h3Regex = /<h3[^>]*>(Trainer Battles|Raids & gyms|Who learns what)<\/h3>/g;
  const categorySections = [];
  let cm;
  while ((cm = h3Regex.exec(html)) !== null) {
    categorySections.push({ category: cm[1], pos: cm.index });
  }
  
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gs;
  let rm;
  while ((rm = rowRegex.exec(html)) !== null) {
    const rowHtml = rm[0];
    const rowPos = rm.index;
    
    let currentDate = null;
    for (const d of dateSections) {
      if (d.pos < rowPos) currentDate = d;
    }
    
    let currentCategory = null;
    for (const c of categorySections) {
      if (c.pos < rowPos) currentCategory = c;
    }
    
    if (!currentDate || !currentCategory) continue;
    
    const moveMatch = rowHtml.match(/<a href="\/en\/moves\/(\d+)-([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!moveMatch) continue;
    
    const moveId = moveMatch[1];
    const moveSlug = moveMatch[2];
    const moveName = stripHtml(moveMatch[3]);
    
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
      isPlusMove: moveName.includes("+"),
    });
  }
  
  return changes;
}

// Parse PvE stats from gameinfo.io change text like:
// "Damage 160 Energy cost 100 Move duration 4 s DPS 40 DPE 1.6"
// "Energy cost 50 → 45 DPE 1.6 → 1.78"
function parsePveStats(changeText) {
  const result = {};
  
  const powerMatch = changeText.match(/Damage (\d+)/);
  if (powerMatch) result.power = parseInt(powerMatch[1]);
  
  const energyMatch = changeText.match(/Energy cost (\d+)/);
  if (energyMatch) result.energy = parseInt(energyMatch[1]);
  
  const durationMatch = changeText.match(/Move duration ([\d.]+) s/);
  if (durationMatch) result.durationMs = parseFloat(durationMatch[1]) * 1000;
  
  return result;
}

// Calculate level scaling for Plus moves
// If base power changes, all levels scale proportionally
function calculatePowersByLevel(basePower, currentPowers) {
  if (!currentPowers || Object.keys(currentPowers).length === 0) {
    // Default scaling: 1.0, 1.1, 1.2, 1.3 multipliers
    return {
      "1": Math.round(basePower),
      "2": Math.round(basePower * 1.1),
      "3": Math.round(basePower * 1.2),
      "4": Math.round(basePower * 1.3),
    };
  }
  
  // Calculate ratio from current level 1 power
  const currentBase = currentPowers["1"];
  const ratio = basePower / currentBase;
  
  return {
    "1": Math.round(basePower),
    "2": Math.round(currentPowers["2"] * ratio),
    "3": Math.round(currentPowers["3"] * ratio),
    "4": Math.round(currentPowers["4"] * ratio),
  };
}

async function main() {
  console.log("Fetching Pokemon.gameinfo.io move changes...");
  const html = await fetchHtml(GAMEINFO_URL);
  const gameInfoChanges = parseMoveChanges(html);
  
  console.log(`   Total changes: ${gameInfoChanges.length}`);
  
  // Load PvPoke data to find which Mega Pokemon have Plus moves
  let pvpoke = null;
  if (existsSync(PVPOKE_PATH)) {
    pvpoke = JSON.parse(readFileSync(PVPOKE_PATH, "utf8"));
  }
  
  // Build map: moveId -> list of Pokemon that have it in extraChargedMoves
  const plusMovePokemonMap = new Map();
  if (pvpoke?.pokemon) {
    for (const p of pvpoke.pokemon) {
      const extra = p.extraChargedMoves || [];
      for (const mv of extra) {
        if (mv.endsWith("_PLUS") || mv.endsWith("_PLUS_PLUS")) {
          if (!plusMovePokemonMap.has(mv)) plusMovePokemonMap.set(mv, []);
          plusMovePokemonMap.get(mv).push(p.speciesId);
        }
      }
    }
  }
  
  // Load our current moves data
  const ourMoves = existsSync(OUR_MOVES_PATH)
    ? JSON.parse(readFileSync(OUR_MOVES_PATH, "utf8"))
    : [];
  const ourMoveIds = new Set(ourMoves.map(m => m.id));
  
  // Load current custom-moves.json
  const customMoves = existsSync(CUSTOM_MOVES_PATH)
    ? JSON.parse(readFileSync(CUSTOM_MOVES_PATH, "utf8"))
    : { moves: [], pokemonOverrides: [] };
  
  console.log(`\n=== Analyzing Mega Plus Move changes ===\n`);
  
  // Process each gameinfo.io change
  const actions = [];
  
  for (const change of gameInfoChanges) {
    if (!change.moveName.includes("+")) continue;
    
    const moveId = change.moveName
      .replace(/ /g, "_")
      .toUpperCase();
    
    // Find which Pokemon have this Plus move in PvPoke
    const pokemonWithMove = plusMovePokemonMap.get(moveId) || [];
    
    // Check if we already have this move
    const alreadyHave = ourMoveIds.has(moveId);
    
    // Extract PvE stats if available (from "Raids & gyms" category)
    const pveStats = change.category === "Raids & gyms"
      ? parsePveStats(change.change)
      : null;
    
    const action = {
      moveId,
      moveName: change.moveName,
      date: change.date,
      category: change.category,
      change: change.change,
      pokemonWithMove,
      alreadyHave,
      pveStats,
      action: "none",
    };
    
    if (change.isNew) {
      if (alreadyHave) {
        action.action = "exists";
        console.log(`  ✓ ${moveId} (${change.moveName}) - already in our data`);
      } else if (pokemonWithMove.length > 0) {
        action.action = "add_new_plus_move";
        console.log(`  🆕 ${moveId} (${change.moveName}) - NEW Plus Move!`);
        console.log(`     Pokemon: ${pokemonWithMove.join(", ")}`);
        if (pveStats) {
          console.log(`     PvE stats: power=${pveStats.power}, energy=${pveStats.energy}, duration=${pveStats.durationMs}ms`);
        } else {
          console.log(`     PvE stats: NOT AVAILABLE (need manual entry)`);
        }
      } else {
        action.action = "unknown_pokemon";
        console.log(`  ❓ ${moveId} (${change.moveName}) - New move but no Pokemon found in PvPoke`);
      }
    } else if (!alreadyHave && pveStats) {
      // Stat change for an existing move we don't have yet
      action.action = "add_with_stats";
      console.log(`  📊 ${moveId} (${change.moveName}) - Stat change, adding with PvE stats`);
      console.log(`     Pokemon: ${pokemonWithMove.join(", ")}`);
      console.log(`     PvE stats: power=${pveStats.power}, energy=${pveStats.energy}, duration=${pveStats.durationMs}ms`);
    } else if (!alreadyHave) {
      action.action = "add_manual";
      console.log(`  ⚠️  ${moveId} (${change.moveName}) - Stat change but no PvE stats, needs manual entry`);
    } else {
      // Stat change for existing move - apply buff/nerf
      action.action = "update_existing";
      console.log(`  🔄 ${moveId} (${change.moveName}) - Stat change for existing move`);
      if (pveStats) {
        console.log(`     New stats: power=${pveStats.power}, energy=${pveStats.energy}, duration=${pveStats.durationMs}ms`);
        console.log(`     Need to recalculate powersByLevel for all Mega Levels`);
      }
    }
    
    actions.push(action);
  }
  
  // Summary
  const newPlusMoves = actions.filter(a => a.action === "add_new_plus_move");
  const statChanges = actions.filter(a => a.action === "add_with_stats" || a.action === "update_existing");
  
  console.log(`\n=== Summary ===\n`);
  console.log(`New Plus moves to add: ${newPlusMoves.length}`);
  console.log(`Stat changes to process: ${statChanges.length}`);
  
  // Save results
  const result = {
    generatedAt: new Date().toISOString(),
    source: GAMEINFO_URL,
    pvpokeSource: PVPOKE_PATH,
    totalGameInfoChanges: gameInfoChanges.length,
    plusMoveChanges: actions.length,
    newPlusMoves: newPlusMoves.length,
    statChanges: statChanges.length,
    actions,
    plusMovePokemonMap: Object.fromEntries(plusMovePokemonMap),
  };
  
  if (!existsSync(join(ROOT, "src", "data"))) {
    mkdirSync(join(ROOT, "src", "data"), { recursive: true });
  }
  
  writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2));
  console.log(`\n✓ Saved to ${OUTPUT_PATH}`);
}

main();
