import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const ROOT = process.cwd();
const PVPOKE_PATH = join(ROOT, "src", "data", "GAME_MASTER_PVPOKE.json");
const OUR_MOVES_PATH = join(ROOT, "public", "data", "processed", "moves.json");
const OUTPUT_PATH = join(ROOT, "scripts", "out", "pvpoke-new-moves.json");

function formatMoveId(id) {
  return id
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function main() {
  if (!existsSync(PVPOKE_PATH)) {
    console.error("PvPoke data not found. Run: node scripts/fetch-pvpoke-moves.mjs");
    process.exit(1);
  }

  const pvpoke = JSON.parse(readFileSync(PVPOKE_PATH, "utf8"));
  const ourMoves = JSON.parse(readFileSync(OUR_MOVES_PATH, "utf8"));
  const ourMoveIds = new Set(ourMoves.map((m) => m.id));

  // Build normalized set of our move IDs (strip _FAST for comparison with PvPoke fast moves)
  const ourNormalizedIds = new Set();
  for (const id of ourMoveIds) {
    ourNormalizedIds.add(id);
    if (id.endsWith("_FAST")) {
      ourNormalizedIds.add(id.replace("_FAST", ""));
    }
  }

  // Collect all move IDs referenced by PvPoke pokemon
  const pvpokeMoveMap = new Map();
  const pvpokeFastMoveIds = new Set();
  const pvpokeChargedMoveIds = new Set();

  // Index moves from PvPoke moves array
  for (const m of pvpoke.moves || []) {
    pvpokeMoveMap.set(m.moveId, m);
  }

  // Collect moves from pokemon entries, categorized
  for (const p of pvpoke.pokemon || []) {
    for (const fm of p.fastMoves || []) {
      pvpokeFastMoveIds.add(fm);
      if (!pvpokeMoveMap.has(fm)) {
        pvpokeMoveMap.set(fm, { moveId: fm, name: formatMoveId(fm), type: "normal", power: 0, energyGain: 0, cooldown: 1000 });
      }
    }
    for (const cm of p.chargedMoves || []) {
      pvpokeChargedMoveIds.add(cm);
      if (!pvpokeMoveMap.has(cm)) {
        pvpokeMoveMap.set(cm, pvpokeMoveMap.get(cm) || { moveId: cm, name: formatMoveId(cm), type: "normal", power: 0, energyGain: 0, cooldown: 1000 });
      }
    }
    for (const em of p.eliteMoves || []) {
      if (!pvpokeMoveMap.has(em)) {
        pvpokeMoveMap.set(em, pvpokeMoveMap.get(em) || { moveId: em, name: formatMoveId(em), type: "normal", power: 0, energyGain: 0, cooldown: 1000 });
      }
    }
    // Check extraChargedMoves (super mega / Plus moves)
    for (const ec of p.extraChargedMoves || []) {
      if (!pvpokeMoveMap.has(ec)) {
        pvpokeMoveMap.set(ec, { moveId: ec, name: formatMoveId(ec), type: "normal", power: 0, energyGain: 0, cooldown: 1000 });
      }
    }
  }

  // Find genuinely new moves (not in our data, considering _FAST suffix differences)
  const newMoves = [];
  for (const [moveId, pvpokeMove] of pvpokeMoveMap) {
    // Check exact match
    if (ourMoveIds.has(moveId)) continue;

    // For fast moves (those in pvpokeFastMoveIds), also check with _FAST suffix
    if (pvpokeFastMoveIds.has(moveId) && ourMoveIds.has(moveId + "_FAST")) continue;

    newMoves.push({
      id: moveId,
      name: pvpokeMove.name || formatMoveId(moveId),
      type: pvpokeMove.type || "normal",
      power: pvpokeMove.power ?? 0,
      energyDelta: pvpokeMove.energyGain ?? 0 > 0 ? pvpokeMove.energyGain : -(pvpokeMove.energy ?? 0),
      durationMs: pvpokeMove.cooldown ?? 1000,
      source: "PvPoke",
      isFastMove: pvpokeFastMoveIds.has(moveId),
    });
  }

  // Sort: fast moves first, then charged moves
  newMoves.sort((a, b) => {
    if (a.isFastMove && !b.isFastMove) return -1;
    if (!a.isFastMove && b.isFastMove) return 1;
    return a.id.localeCompare(b.id);
  });

  const result = {
    generatedAt: new Date().toISOString(),
    pvpokeTimestamp: pvpoke.timestamp,
    totalPvPokeFastMoves: pvpokeFastMoveIds.size,
    totalPvPokeChargedMoves: pvpokeChargedMoveIds.size,
    ourMoveCount: ourMoveIds.size,
    newMoveCount: newMoves.length,
    newMoves,
  };

  if (!existsSync(join(ROOT, "scripts", "out"))) {
    mkdirSync(join(ROOT, "scripts", "out"), { recursive: true });
  }

  writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2));

  console.log("=== PvPoke Move Diff ===");
  console.log(`PvPoke timestamp: ${pvpoke.timestamp}`);
  console.log(`PvPoke fast moves: ${pvpokeFastMoveIds.size}`);
  console.log(`PvPoke charged moves: ${pvpokeChargedMoveIds.size}`);
  console.log(`Our move count: ${ourMoveIds.size}`);
  console.log(`New moves found: ${newMoves.length}`);
  console.log("");

  if (newMoves.length > 0) {
    console.log("Fast moves to add (with _FAST suffix):");
    for (const m of newMoves.filter(m => m.isFastMove)) {
      console.log(`  ${m.id}_FAST - ${m.name} (${m.type}, power ${m.power}, energy ${m.energyDelta})`);
    }
    console.log("");
    console.log("Charged moves to add:");
    for (const m of newMoves.filter(m => !m.isFastMove)) {
      console.log(`  ${m.id} - ${m.name} (${m.type}, power ${m.power}, energy ${m.energyDelta})`);
    }
    console.log("");
    console.log(`Output saved to: ${OUTPUT_PATH}`);
  } else {
    console.log("No new moves found. All PvPoke moves are already in our data.");
  }
}

main();
