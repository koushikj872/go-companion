/**
 * Pokemon GO PvP Battle Simulator
 * Based on PvPoke battle mechanics (MIT Licensed - Copyright (c) 2019 pvpoke)
 *
 * PvP damage formula: floor(0.5 * (Atk / Def) * Power * STAB * Effectiveness * Shadow) + 1
 * Leagues & caps:
 *   - Great League: 1500 CP cap (Levels 1 - 50)
 *   - Ultra League: 2500 CP cap (Levels 1 - 50)
 *   - Master League: No CP cap (Level 50, 15/15/15 IVs)
 *
 * Uses Trainer Battle (combatMove) stats from GAME_MASTER.json (0.5s turns,
 * PvP power/energy, and buff/debuff multipliers), Shadow Atk (1.2x) / Def (0.833x),
 * and full IV spread search optimizing Stat Product under each league's CP cap.
 *
 * Output: scripts/out/pvp-sim-all-pokemon.json + .csv
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const PK_PATH = existsSync(join(ROOT, "public", "data", "processed", "pokemon.json"))
  ? join(ROOT, "public", "data", "processed", "pokemon.json")
  : join(ROOT, "src", "data", "processed", "pokemon.json");
const MV_PATH = existsSync(join(ROOT, "public", "data", "processed", "moves.json"))
  ? join(ROOT, "public", "data", "processed", "moves.json")
  : join(ROOT, "src", "data", "processed", "moves.json");
const GM_PATH = join(ROOT, "src", "data", "GAME_MASTER.json");
const OUT_DIR = join(ROOT, "scripts", "out");
mkdirSync(OUT_DIR, { recursive: true });

const pokemon = JSON.parse(readFileSync(PK_PATH, "utf8"));
const pveMoves = JSON.parse(readFileSync(MV_PATH, "utf8"));
const pveMoveById = new Map(pveMoves.map((m) => [m.id, m]));

// Parse PvP combatMove stats directly from GAME_MASTER.json
const gmEntries = JSON.parse(readFileSync(GM_PATH, "utf8"));
const pvpMoveById = new Map();

const TYPE_NAME_MAP = {
  POKEMON_TYPE_NORMAL: "normal",
  POKEMON_TYPE_FIRE: "fire",
  POKEMON_TYPE_WATER: "water",
  POKEMON_TYPE_ELECTRIC: "electric",
  POKEMON_TYPE_GRASS: "grass",
  POKEMON_TYPE_ICE: "ice",
  POKEMON_TYPE_FIGHTING: "fighting",
  POKEMON_TYPE_POISON: "poison",
  POKEMON_TYPE_GROUND: "ground",
  POKEMON_TYPE_FLYING: "flying",
  POKEMON_TYPE_PSYCHIC: "psychic",
  POKEMON_TYPE_BUG: "bug",
  POKEMON_TYPE_ROCK: "rock",
  POKEMON_TYPE_GHOST: "ghost",
  POKEMON_TYPE_DRAGON: "dragon",
  POKEMON_TYPE_DARK: "dark",
  POKEMON_TYPE_STEEL: "steel",
  POKEMON_TYPE_FAIRY: "fairy",
};

for (const entry of gmEntries) {
  const cm = entry?.data?.combatMove;
  if (!cm || typeof cm.uniqueId !== "string") continue;

  const isFast = cm.uniqueId.endsWith("_FAST") || (cm.energyDelta || 0) > 0;
  // In GAME_MASTER combatMove, durationTurns is 0-indexed for fast moves (0 => 1 turn = 0.5s)
  const turns = isFast ? (cm.durationTurns ?? 0) + 1 : 1;
  const durationSec = turns * 0.5;
  const pveMeta = pveMoveById.get(cm.uniqueId);

  pvpMoveById.set(cm.uniqueId, {
    id: cm.uniqueId,
    name: pveMeta?.name || cm.uniqueId,
    type: TYPE_NAME_MAP[cm.type] || pveMeta?.type || "normal",
    moveType: isFast ? "fast" : "charged",
    power: cm.power ?? 0,
    energyDelta: cm.energyDelta ?? 0,
    turns,
    durationSec,
    buffs: cm.buffs || null,
  });
}

// Extract exact CP Multipliers (Levels 1.0 - 50.0 in 0.5 steps) directly from GAME_MASTER.json
const gmPlCpm = gmEntries.find((e) => e?.data?.playerLevel)?.data.playerLevel.cpMultiplier;
if (!gmPlCpm || gmPlCpm.length < 50) {
  throw new Error("Missing playerLevel.cpMultiplier in GAME_MASTER.json");
}

const CP_MULTIPLIERS = {};
const LEVELS = [];
for (let lvl = 1; lvl <= 50; lvl += 0.5) {
  LEVELS.push(lvl);
  CP_MULTIPLIERS[lvl] = Number.isInteger(lvl)
    ? gmPlCpm[lvl - 1]
    : Math.sqrt((gmPlCpm[Math.floor(lvl) - 1] ** 2 + gmPlCpm[Math.floor(lvl)] ** 2) / 2);
}
const LEVEL_CPMS = LEVELS.map((l) => CP_MULTIPLIERS[l]);

// Special Research / untradable species locked to 10/10/10 IV floor
const UNTRADABLE_10_FLOOR_DEX = new Set([
  151, 251, 385, 492, 494, 647, 648, 718, 719, 802, 890, 893,
]);

// Reference league baseline opponent stats (typical bulk & defense per league)
const LEAGUES = [
  { key: "great", name: "Great League", cpCap: 1500, refDef: 120, refStatProd: 1900 },
  { key: "ultra", name: "Ultra League", cpCap: 2500, refDef: 155, refStatProd: 3800 },
  { key: "master", name: "Master League", cpCap: Infinity, refDef: 195, refStatProd: 8500 },
];

function stab(moveType, types) {
  return types.includes(moveType) ? 1.2 : 1.0;
}

function calcDamage(attackerAtk, defenderDef, power, stabMult, effectivenessMult = 1.0) {
  return Math.floor(0.5 * (attackerAtk / defenderDef) * power * stabMult * effectivenessMult) + 1;
}

function getCP(baseAtk, baseDef, baseSta, ivA, ivD, ivS, level) {
  const cpm = CP_MULTIPLIERS[level];
  const a = baseAtk + ivA;
  const d = baseDef + ivD;
  const s = baseSta + ivS;
  return Math.max(10, Math.floor((a * Math.sqrt(d) * Math.sqrt(s) * cpm * cpm) / 10));
}

// Binary search the highest half-level (1.0 - 50.0) under cpCap and maximize Stat Product
function findBestIVSpread(baseAtk, baseDef, baseSta, cpCap, isShadow, dexNum) {
  const shadowAtkMult = isShadow ? 1.2 : 1.0;
  const shadowDefMult = isShadow ? 1 / 1.2 : 1.0;
  const minIV = !isShadow && UNTRADABLE_10_FLOOR_DEX.has(dexNum) ? 10 : 0;

  if (!Number.isFinite(cpCap)) {
    const level = 50;
    const cpm = CP_MULTIPLIERS[level];
    const atk = (baseAtk + 15) * cpm * shadowAtkMult;
    const def = (baseDef + 15) * cpm * shadowDefMult;
    const sta = baseSta + 15;
    const hp = Math.max(10, Math.floor(sta * cpm));
    const cp = getCP(baseAtk, baseDef, baseSta, 15, 15, 15, level);
    return {
      ivA: 15,
      ivD: 15,
      ivS: 15,
      level,
      cp,
      effAtk: atk,
      effDef: def,
      sta,
      hp,
      statProduct: atk * def * hp,
    };
  }

  let best = null;
  let bestProd = -1;

  for (let ivA = minIV; ivA <= 15; ivA++) {
    const a = baseAtk + ivA;
    for (let ivD = minIV; ivD <= 15; ivD++) {
      const d = baseDef + ivD;
      const sqrtD = Math.sqrt(d);
      for (let ivS = minIV; ivS <= 15; ivS++) {
        const s = baseSta + ivS;
        const baseFactor = (a * sqrtD * Math.sqrt(s)) / 10;

        // Even at Level 1, check feasibility
        if (Math.max(10, Math.floor(baseFactor * LEVEL_CPMS[0] * LEVEL_CPMS[0])) > cpCap) {
          continue;
        }

        let lo = 0;
        let hi = LEVELS.length - 1;
        let bestIdx = 0;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const cpm = LEVEL_CPMS[mid];
          const cp = Math.max(10, Math.floor(baseFactor * cpm * cpm));
          if (cp <= cpCap) {
            bestIdx = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }

        const cpm = LEVEL_CPMS[bestIdx];
        const cp = Math.max(10, Math.floor(baseFactor * cpm * cpm));
        const effAtk = a * cpm * shadowAtkMult;
        const effDef = d * cpm * shadowDefMult;
        const hp = Math.max(10, Math.floor(s * cpm));
        const prod = effAtk * effDef * hp;

        if (
          prod > bestProd ||
          (prod === bestProd &&
            (cp > (best?.cp ?? 0) ||
              effAtk > (best?.effAtk ?? 0) ||
              effDef > (best?.effDef ?? 0)))
        ) {
          bestProd = prod;
          best = {
            ivA,
            ivD,
            ivS,
            level: LEVELS[bestIdx],
            cp,
            effAtk,
            effDef,
            sta: s,
            hp,
            statProduct: prod,
          };
        }
      }
    }
  }

  return best;
}

function getBuffScoreMultiplier(buffs) {
  if (!buffs) return 1.0;
  const chance = buffs.buffActivationChance ?? 0;
  if (chance <= 0) return 1.0;

  let delta = 0;
  if (buffs.attackerAttackStatStageChange) delta += buffs.attackerAttackStatStageChange * 0.14;
  if (buffs.attackerDefenseStatStageChange) delta += buffs.attackerDefenseStatStageChange * 0.14;
  if (buffs.targetAttackStatStageChange) delta -= buffs.targetAttackStatStageChange * 0.14;
  if (buffs.targetDefenseStatStageChange) delta -= buffs.targetDefenseStatStageChange * 0.14;

  // Penalize heavy self-debuffs slightly less because you can swap out after firing
  const net = delta < 0 ? delta * 0.55 : delta;
  return Math.max(0.75, Math.min(1.4, 1.0 + net * chance));
}

// Pick optimal PvP moveset (Fast + up to 2 Charged moves) against neutral meta defense baseline
function bestPvpMoveset(effAtk, types, fastIds, chargedIds, opponentDef) {
  let best = null;
  let bestMoveScore = -Infinity;

  const uniqueCharged = Array.from(new Set(chargedIds));
  const candidateCharged = uniqueCharged
    .map((cid) => pvpMoveById.get(cid))
    .filter((c) => c && c.moveType === "charged" && Math.abs(c.energyDelta) > 0);

  for (const fid of Array.from(new Set(fastIds))) {
    const f = pvpMoveById.get(fid);
    if (!f || f.moveType !== "fast" || f.energyDelta <= 0) continue;

    // Neutral opponent baseline (effectiveness = 1.0, never self-type effectiveness)
    const fDmg = calcDamage(effAtk, opponentDef, f.power, stab(f.type, types), 1.0);
    const ept = f.energyDelta / f.turns;
    const dpt = fDmg / f.turns;

    if (candidateCharged.length === 0) {
      const dps = fDmg / f.durationSec;
      const moveScore = dps * (1 + ept * 0.05);
      if (moveScore > bestMoveScore) {
        bestMoveScore = moveScore;
        best = {
          dps,
          moveScore,
          fast: fid,
          charged: null,
          charged2: null,
          ept,
          dpt,
          cycleDmg: fDmg,
          cycleTime: f.durationSec,
        };
      }
      continue;
    }

    // Score every charged move paired with this fast move
    const scoredCharged = candidateCharged.map((c) => {
      const cEnergy = Math.abs(c.energyDelta);
      const cDmg = calcDamage(effAtk, opponentDef, c.power, stab(c.type, types), 1.0);
      const buffMult = getBuffScoreMultiplier(c.buffs);
      const nFast = Math.ceil(cEnergy / f.energyDelta);
      // Standard PvP charged move adds ~1 turn (0.5s) animation/execution pause
      const cycleTime = nFast * f.durationSec + 0.5;
      const cycleDmg = nFast * fDmg + cDmg * buffMult;
      const cycleDps = cycleDmg / cycleTime;
      const dpe = (cDmg / cEnergy) * buffMult;
      // Reward low-energy bait/shield pressure + high DPE finishers
      const pacingBonus = Math.min(1.2, 40 / Math.max(35, cEnergy)) * 0.12;
      const pairScore = cycleDps * (1 + dpe * 0.18 + pacingBonus);
      return { cid: c.id, c, cycleDps, pairScore, cDmg };
    });

    scoredCharged.sort((a, b) => b.pairScore - a.pairScore);
    const primary = scoredCharged[0];
    // Pick best secondary coverage charged move (preferring different type)
    const secondary =
      scoredCharged.find((s) => s.cid !== primary.cid && s.c.type !== primary.c.type) ||
      scoredCharged.find((s) => s.cid !== primary.cid) ||
      null;

    // Small versatility bonus for having a strong distinct second charged move
    const dualCoverageBonus = secondary ? 1 + (secondary.c.type !== primary.c.type ? 0.08 : 0.03) : 1.0;
    const totalMoveScore = primary.pairScore * dualCoverageBonus;

    if (totalMoveScore > bestMoveScore) {
      bestMoveScore = totalMoveScore;
      best = {
        dps: primary.cycleDps,
        moveScore: totalMoveScore,
        fast: fid,
        charged: primary.cid,
        charged2: secondary ? secondary.cid : null,
        ept,
        dpt,
      };
    }
  }

  return best;
}

const results = [];

for (const league of LEAGUES) {
  for (const p of pokemon) {
    if (p.pokedexNumber <= 0) continue;
    if (p.isDynamax || p.isGigantamax) continue;

    const spread = findBestIVSpread(
      p.baseAttack,
      p.baseDefense,
      p.baseStamina,
      league.cpCap,
      Boolean(p.isShadow),
      p.pokedexNumber
    );
    if (!spread) continue;

    // Exclude tiny Pokémon far below cap in CP-capped leagues (optional: keep all valid spreads, score scales by stat product)
    const fastIds = [...(p.fastMoveIds || []), ...(p.eliteFastMoveIds || [])];
    const chargedIds = [...(p.chargedMoveIds || []), ...(p.eliteChargedMoveIds || [])];

    const effAtkNoShadow = spread.effAtk / (p.isShadow ? 1.2 : 1.0);
    // Use base effective Atk for move selection, applying Shadow Atk vs Def trade-off via bulk/rating
    const bm = bestPvpMoveset(effAtkNoShadow, p.types, fastIds, chargedIds, league.refDef);
    const shadowDps = bm ? bm.dps * (p.isShadow ? 1.2 : 1.0) : 0;
    const dps = bm ? bm.dps : 0;
    const moveScore = bm ? bm.moveScore : 0;

    // PvP TDO accounts for durability: incoming damage scales inversely with effDef
    const bulkRatio = (spread.effDef * spread.hp) / league.refStatProd;
    const tdo = shadowDps * Math.sqrt(Math.max(0.1, bulkRatio)) * spread.hp;

    // Overall PvP Score: Stat Product (Atk*Def*HP) weighted with Defense bulk + Move efficiency
    // Shadow gains +20% Atk and suffers -16.7% Def; high stat product dominates GL/UL
    const isMegaOrPrimal = Boolean(p.isMega || /primal/i.test(p.form || p.id || ""));
    const normStatProd = Math.pow(spread.statProduct / (league.refStatProd * 1000), 0.65);
    const bulkFactor = Math.pow((spread.effDef * spread.hp) / (league.refDef * 130), 0.2);
    const shadowNet = p.isShadow ? 1.01 : 1.0;
    const pvpScore = moveScore > 0 ? normStatProd * bulkFactor * Math.pow(moveScore, 0.5) * shadowNet * 35 : 0;

    results.push({
      leagueKey: league.key,
      leagueName: league.name,
      cpCap: Number.isFinite(league.cpCap) ? league.cpCap : null,
      id: p.id,
      pokedexNumber: p.pokedexNumber,
      name: p.name,
      form: p.form || p.name,
      generation: p.generation,
      types: p.types,
      isShadow: Boolean(p.isShadow),
      isMega: isMegaOrPrimal,
      isLegendary: Boolean(p.isLegendary || p.isMythical || p.isUltraBeast),
      baseAttack: p.baseAttack,
      baseDefense: p.baseDefense,
      baseStamina: p.baseStamina,
      level: spread.level,
      ivA: spread.ivA,
      ivD: spread.ivD,
      ivS: spread.ivS,
      cp: spread.cp,
      atk: Math.round(spread.effAtk * 100) / 100,
      def: Math.round(spread.effDef * 100) / 100,
      sta: spread.sta,
      hp: spread.hp,
      statProduct: Math.round(spread.statProduct),
      dps: Math.round(shadowDps * 100) / 100,
      tdo: Math.round(tdo * 100) / 100,
      pvpScore: Math.round(pvpScore * 10) / 10,
      fastMove: bm ? bm.fast : null,
      chargedMove: bm ? bm.charged : null,
      chargedMove2: bm ? bm.charged2 : null,
      maxCP: p.maxCP,
    });
  }
}

results.sort((a, b) => a.leagueKey.localeCompare(b.leagueKey) || b.pvpScore - a.pvpScore);

const jsonOut = {
  generatedAt: new Date().toISOString(),
  leagues: LEAGUES.map((l) => ({
    key: l.key,
    name: l.name,
    cpCap: Number.isFinite(l.cpCap) ? l.cpCap : null,
  })),
  method: {
    damage: "floor(0.5 * (Atk / Def) * Power * STAB * Effectiveness) + 1",
    leagues: "Great (1500 CP), Ultra (2500 CP), Master (no cap, Level 50)",
    ivSpread: "Rank 1 Stat Product IV spread under CP cap across Levels 1.0 - 50.0",
    movesData: "Trainer Battle (combatMove) stats from GAME_MASTER.json (0.5s turns + buffs)",
    shadow: "1.2x Attack, 0.833x Defense",
    source: "Battle mechanics based on PvPoke (MIT License, Copyright (c) 2019 pvpoke)",
  },
  count: results.length,
  results,
};
writeFileSync(join(OUT_DIR, "pvp-sim-all-pokemon.json"), JSON.stringify(jsonOut, null, 2));

const headers = [
  "leagueKey", "leagueName", "cpCap", "pokedexNumber", "id", "name", "form", "generation", "types",
  "isShadow", "isMega", "isLegendary", "baseAttack", "baseDefense", "baseStamina",
  "level", "ivA", "ivD", "ivS", "cp", "atk", "def", "sta", "hp", "statProduct",
  "dps", "tdo", "pvpScore", "fastMove", "chargedMove", "chargedMove2", "maxCP",
];
const lines = [headers.join(",")];
for (const r of results) {
  lines.push([
    r.leagueKey, r.leagueName, r.cpCap ?? "", r.pokedexNumber, r.id, `"${r.name}"`, `"${r.form}"`,
    r.generation, `"${r.types.join("/")}"`, r.isShadow, r.isMega, r.isLegendary,
    r.baseAttack, r.baseDefense, r.baseStamina,
    r.level, r.ivA, r.ivD, r.ivS, r.cp, r.atk, r.def, r.sta, r.hp, r.statProduct,
    r.dps, r.tdo, r.pvpScore, `"${r.fastMove ?? ""}"`, `"${r.chargedMove ?? ""}"`, `"${r.chargedMove2 ?? ""}"`, r.maxCP,
  ].join(","));
}
writeFileSync(join(OUT_DIR, "pvp-sim-all-pokemon.csv"), lines.join("\n"));

console.log("Done. Wrote", results.length, "PvP rows to scripts/out/");
for (const league of LEAGUES) {
  const lr = results
    .filter((r) => r.leagueKey === league.key && !r.isMega)
    .sort((a, b) => b.pvpScore - a.pvpScore)
    .slice(0, 5);
  console.log(`\n${league.name} (CP Cap: ${Number.isFinite(league.cpCap) ? league.cpCap : "None"}) Top 5 (non-Mega):`);
  lr.forEach((r, i) => {
    console.log(
      `  ${i + 1}. ${r.name} (${r.types.join("/")}) Lv.${r.level} IV:${r.ivA}/${r.ivD}/${r.ivS} CP:${r.cp} Score:${r.pvpScore} StatProd:${r.statProduct} [${r.fastMove} + ${r.chargedMove}${r.chargedMove2 ? "/" + r.chargedMove2 : ""}]`
    );
  });
}
