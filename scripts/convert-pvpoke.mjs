/**
 * Convert PvPoke JSON data into website-friendly format
 *
 * Reads scripts/out/pvpoke-raw/<league>/<category>.json
 * Enriches with Pokemon metadata, types, sprites, moves (names/types/legacy),
 * Rank 1 Stat Product IV spreads & League CP across Levels 1.0 - 50.0 using
 * exact GAME_MASTER.json CP Multipliers, and cross-category role scores.
 * Outputs scripts/out/pvpoke/<league>/<category>.json
 *
 * Copyright (c) 2019 pvpoke (MIT License) for PvPoke rankings & mechanics.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const IN_DIR = join(ROOT, "scripts", "out", "pvpoke-raw");
const OUT_DIR = join(ROOT, "scripts", "out", "pvpoke");
/**
 * The "overall" rankings are the only ones consumed by the website. They are
 * mirrored into public/ so that they are (a) committed to the repository and
 * (b) available at build time for `output: "export"` deployments, where the
 * `scripts/` folder is not guaranteed to be present.
 */
const PUBLIC_PVP_DIR = join(ROOT, "public", "data", "pvp");
const GM_PATH = join(ROOT, "src", "data", "GAME_MASTER.json");
mkdirSync(OUT_DIR, { recursive: true });

const LEAGUES = [
  { key: "great", name: "Great League", cp: 1500 },
  { key: "ultra", name: "Ultra League", cp: 2500 },
  { key: "master", name: "Master League", cp: 10000 },
];

const CATEGORIES = [
  "overall",
  "leads",
  "closers",
  "switches",
  "chargers",
  "attackers",
  "consistency",
];

// Load exact CP Multipliers (Levels 1.0 - 50.0 in 0.5 steps) directly from GAME_MASTER.json
const gmEntries = JSON.parse(readFileSync(GM_PATH, "utf8"));
const gmPlCpm = gmEntries.find((e) => e?.data?.playerLevel)?.data.playerLevel.cpMultiplier;
if (!gmPlCpm || gmPlCpm.length < 50) {
  throw new Error("Missing playerLevel.cpMultiplier in GAME_MASTER.json");
}

const CP_MULTIPLIERS = {};
const LEVEL_LIST = [];
for (let lvl = 1; lvl <= 50; lvl += 0.5) {
  LEVEL_LIST.push(lvl);
  CP_MULTIPLIERS[lvl] = Number.isInteger(lvl)
    ? gmPlCpm[lvl - 1]
    : Math.sqrt((gmPlCpm[Math.floor(lvl) - 1] ** 2 + gmPlCpm[Math.floor(lvl)] ** 2) / 2);
}
const LEVEL_CPMS = LEVEL_LIST.map((l) => CP_MULTIPLIERS[l]);

function calcCP(baseAtk, baseDef, baseSta, ivA, ivD, ivS, cpm) {
  const cp = Math.floor(
    ((baseAtk + ivA) * Math.sqrt(baseDef + ivD) * Math.sqrt(baseSta + ivS) * cpm * cpm) / 10
  );
  return Math.max(10, cp);
}

// Prefer the processed public dataset used by the web app; fall back to src/data/processed
const PK_PATH = existsSync(join(ROOT, "public", "data", "processed", "pokemon.json"))
  ? join(ROOT, "public", "data", "processed", "pokemon.json")
  : join(ROOT, "src", "data", "processed", "pokemon.json");
const MV_PATH = existsSync(join(ROOT, "public", "data", "processed", "moves.json"))
  ? join(ROOT, "public", "data", "processed", "moves.json")
  : join(ROOT, "src", "data", "processed", "moves.json");

const pokemonList = JSON.parse(readFileSync(PK_PATH, "utf8"));
const movesList = JSON.parse(readFileSync(MV_PATH, "utf8"));

const pokemonById = new Map(pokemonList.map((p) => [p.id, p]));
const pokemonByIdLower = new Map(pokemonList.map((p) => [p.id.toLowerCase(), p]));
const moveById = new Map(movesList.map((m) => [m.id, m]));
const moveByNormName = new Map(
  movesList.map((m) => [
    String(m.name || "")
      .toLowerCase()
      .replace(/[^a-z0-9+]/g, ""),
    m,
  ])
);

const FORM_ALIASES = {
  mimikyu: "mimikyu-mimikyu_disguised",
  zygarde: "zygarde-zygarde_fifty_percent",
  zygarde_10: "zygarde-zygarde_ten_percent",
  gastrodon: "gastrodon-gastrodon_east_sea",
  shellos: "shellos-shellos_east_sea",
  basculin: "basculin-basculin_red_striped",
  toxtricity: "toxtricity-toxtricity_amped",
  maushold: "maushold-maushold_family_of_four",
  dudunsparce: "dudunsparce-dudunsparce_two",
  hoopa: "hoopa-hoopa_confined",
  sinistcha: "sinistcha-sinistcha_unremarkable",
  mewtwo_armored: "mewtwo-mewtwo_a",
  oricorio_pom_pom: "oricorio-oricorio_pompom",
  tauros_combat: "tauros-tauros_paldea_combat",
  tauros_aqua: "tauros-tauros_paldea_aqua",
  tauros_blaze: "tauros-tauros_paldea_blaze",
  squawkabilly: "squawkabilly-squawkabilly_green",
  darmanitan_standard: "darmanitan-darmanitan_standard",
  darmanitan_standard_shadow: "darmanitan-darmanitan_standard-shadow",
  darmanitan_galarian_standard: "darmanitan-darmanitan_galarian_standard",
};

// Base stats + metadata fallback for unreleased forms present in PvPoke rankings
const UNRELEASED_FALLBACK = {
  sliggoo_hisuian: {
    pokedexNumber: 705,
    types: ["steel", "dragon"],
    baseAttack: 149,
    baseDefense: 203,
    baseStamina: 169,
    spriteUrl: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10241.png",
  },
  goodra_hisuian: {
    pokedexNumber: 706,
    types: ["steel", "dragon"],
    baseAttack: 211,
    baseDefense: 255,
    baseStamina: 190,
    spriteUrl: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10242.png",
  },
  minior_core: {
    pokedexNumber: 774,
    types: ["rock", "flying"],
    baseAttack: 218,
    baseDefense: 131,
    baseStamina: 155,
    spriteUrl: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/774.png",
  },
};

// Special Research / untradable species locked to minimum 10/10/10 IVs
const UNTRADABLE_10_FLOOR_DEX = new Set([
  151, // Mew
  251, // Celebi
  385, // Jirachi
  492, // Shaymin
  494, // Victini
  647, // Keldeo
  648, // Meloetta
  718, // Zygarde
  719, // Diancie
  802, // Marshadow
  890, // Eternatus
  893, // Zarude
]);

function resolvePokemonMatch(speciesId) {
  const lower = speciesId.toLowerCase();

  if (FORM_ALIASES[lower] && pokemonById.has(FORM_ALIASES[lower])) {
    return { pokemon: pokemonById.get(FORM_ALIASES[lower]), exactMatch: true };
  }

  if (pokemonById.has(speciesId)) return { pokemon: pokemonById.get(speciesId), exactMatch: true };
  if (pokemonByIdLower.has(lower)) return { pokemon: pokemonByIdLower.get(lower), exactMatch: true };

  const withHyphens = lower.replace(/_/g, "-");
  if (pokemonByIdLower.has(withHyphens)) return { pokemon: pokemonByIdLower.get(withHyphens), exactMatch: true };

  const isShadow = lower.endsWith("_shadow");
  const core = isShadow ? lower.slice(0, -"_shadow".length) : lower;

  const coreVariants = [core];
  if (core.endsWith("_alolan")) coreVariants.push(core.replace(/_alolan$/, "_alola"));
  if (core.endsWith("_paldean")) coreVariants.push(core.replace(/_paldean$/, "_paldea"));

  for (const cv of coreVariants) {
    const directId = isShadow ? `${cv}-shadow` : cv;
    if (pokemonByIdLower.has(directId)) {
      return { pokemon: pokemonByIdLower.get(directId), exactMatch: true };
    }

    const parts = cv.split("_");
    for (let i = 1; i <= parts.length; i++) {
      const base = parts.slice(0, i).join("_");
      const formFull = isShadow ? `${base}-${cv}-shadow` : `${base}-${cv}`;
      if (pokemonByIdLower.has(formFull)) {
        return { pokemon: pokemonByIdLower.get(formFull), exactMatch: true };
      }
      const suffix = parts.slice(i).join("_");
      if (suffix) {
        const formShort = isShadow ? `${base}-${suffix}-shadow` : `${base}-${suffix}`;
        if (pokemonByIdLower.has(formShort)) {
          return { pokemon: pokemonByIdLower.get(formShort), exactMatch: true };
        }
      }
    }
  }

  // Fallback for unreleased Shadow forms (e.g. zekrom_shadow -> zekrom)
  if (isShadow) {
    const nonShadowMatch = resolvePokemonMatch(core);
    if (nonShadowMatch.pokemon) {
      return { pokemon: nonShadowMatch.pokemon, exactMatch: false };
    }
  }

  return { pokemon: null, exactMatch: false };
}

const MOVE_ALIASES = {
  FUTURE_SIGHT: "FUTURESIGHT",
  PYRO_BALL: "PYROBALL",
  TECHNO_BLAST_DOUSE: "TECHNO_BLAST_WATER",
  AEGISLASH_CHARGE_PSYCHO_CUT: "PSYCHO_CUT_FAST",
  AEGISLASH_CHARGE_AIR_SLASH: "AIR_SLASH_FAST",
};

const EXTRA_MOVE_METADATA = {
  KOWTOW_CLEAVE: { name: "Kowtow Cleave", type: "dark" },
};

function titleCaseId(rawId) {
  return rawId
    .replace(/_FAST$/, "")
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function resolveMoveInfo(rawMoveId, pokemon) {
  if (!rawMoveId || rawMoveId === "none") return null;

  let m =
    moveById.get(rawMoveId) ||
    moveById.get(`${rawMoveId}_FAST`) ||
    (MOVE_ALIASES[rawMoveId] ? moveById.get(MOVE_ALIASES[rawMoveId]) : null) ||
    moveByNormName.get(
      rawMoveId
        .replace(/_PLUS$/, "+")
        .replace(/_FAST$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9+]/g, "")
    );

  let hiddenPowerType = null;
  if (rawMoveId.startsWith("HIDDEN_POWER_")) {
    hiddenPowerType = rawMoveId.replace("HIDDEN_POWER_", "").toLowerCase();
    m = moveById.get("HIDDEN_POWER_FAST") || m;
  }

  let displayName = m ? m.name : EXTRA_MOVE_METADATA[rawMoveId]?.name || titleCaseId(rawMoveId);
  if (rawMoveId === "FUTURE_SIGHT") displayName = "Future Sight";
  if (rawMoveId === "AEGISLASH_CHARGE_PSYCHO_CUT") displayName = "Psycho Cut";
  if (rawMoveId === "AEGISLASH_CHARGE_AIR_SLASH") displayName = "Air Slash";
  if (hiddenPowerType) {
    const typeLabel = hiddenPowerType.charAt(0).toUpperCase() + hiddenPowerType.slice(1);
    displayName = `Hidden Power (${typeLabel})`;
  }

  const moveType = hiddenPowerType || m?.type || EXTRA_MOVE_METADATA[rawMoveId]?.type || "normal";

  const resolvedId = m?.id || rawMoveId;
  const eliteSet = new Set([
    ...(pokemon?.eliteFastMoveIds || []),
    ...(pokemon?.eliteChargedMoveIds || []),
  ]);
  // Elite TM status is per-Pokemon (pokemon.eliteFastMoveIds / eliteChargedMoveIds),
  // NOT an intrinsic property of a move. Never use m?.isElite here — that flag was
  // wrongly derived from move stats (e.g. flagging Moonblast/Close Combat/Stone Edge
  // as Elite just because they are high-power charged moves).
  const isElite = Boolean(eliteSet.has(resolvedId) || eliteSet.has(rawMoveId));

  return {
    id: rawMoveId,
    gameMasterId: resolvedId,
    name: displayName,
    type: moveType,
    isElite,
    isLegacy: Boolean(m?.isLegacy),
  };
}

const rank1Cache = new Map();

/**
 * Compute exact Rank 1 Stat Product IV spread, Level (1.0 - 50.0), CP, and stats
 * for a given base stat block, CP cap, IV floor, and Shadow flag.
 */
function computeRank1Build(baseAtk, baseDef, baseSta, dexNum, cpCap, isShadow) {
  if (!baseAtk || !baseDef || !baseSta) {
    return { cp: null, level: null, ivs: null, stats: null };
  }

  const minIV = !isShadow && UNTRADABLE_10_FLOOR_DEX.has(dexNum) ? 10 : 0;
  const cacheKey = `${baseAtk}|${baseDef}|${baseSta}|${minIV}|${cpCap}|${isShadow ? 1 : 0}`;
  if (rank1Cache.has(cacheKey)) return rank1Cache.get(cacheKey);

  const shadowAtkMult = isShadow ? 1.2 : 1.0;
  const shadowDefMult = isShadow ? 1 / 1.2 : 1.0;

  if (cpCap >= 10000) {
    const cpm = CP_MULTIPLIERS[50];
    const cp = calcCP(baseAtk, baseDef, baseSta, 15, 15, 15, cpm);
    const atk = (baseAtk + 15) * cpm;
    const def = (baseDef + 15) * cpm;
    const hp = Math.max(10, Math.floor((baseSta + 15) * cpm));
    const res = {
      cp,
      level: 50,
      ivs: { atk: 15, def: 15, sta: 15 },
      stats: {
        product: Math.round((atk * def * hp) / 1000),
        atk: Math.round(atk * shadowAtkMult * 10) / 10,
        def: Math.round(def * shadowDefMult * 10) / 10,
        hp,
      },
    };
    rank1Cache.set(cacheKey, res);
    return res;
  }

  let bestProd = -1;
  let bestBuild = null;

  for (let ivA = minIV; ivA <= 15; ivA++) {
    const a = baseAtk + ivA;
    for (let ivD = minIV; ivD <= 15; ivD++) {
      const d = baseDef + ivD;
      const sqrtD = Math.sqrt(d);
      for (let ivS = minIV; ivS <= 15; ivS++) {
        const s = baseSta + ivS;
        const baseFactor = (a * sqrtD * Math.sqrt(s)) / 10;

        if (Math.max(10, Math.floor(baseFactor * LEVEL_CPMS[0] * LEVEL_CPMS[0])) > cpCap) {
          continue;
        }

        let lo = 0;
        let hi = LEVEL_LIST.length - 1;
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
        const atk = a * cpm;
        const def = d * cpm;
        const hp = Math.max(10, Math.floor(s * cpm));
        const prod = atk * def * hp;

        if (
          prod > bestProd ||
          (prod === bestProd &&
            (cp > (bestBuild?.cp ?? 0) ||
              atk > (bestBuild?.rawAtk ?? 0) ||
              def > (bestBuild?.rawDef ?? 0)))
        ) {
          bestProd = prod;
          bestBuild = {
            cp,
            level: LEVEL_LIST[bestIdx],
            ivs: { atk: ivA, def: ivD, sta: ivS },
            rawAtk: atk,
            rawDef: def,
            stats: {
              product: Math.round(prod / 1000),
              atk: Math.round(atk * shadowAtkMult * 10) / 10,
              def: Math.round(def * shadowDefMult * 10) / 10,
              hp,
            },
          };
        }
      }
    }
  }

  const out = bestBuild
    ? { cp: bestBuild.cp, level: bestBuild.level, ivs: bestBuild.ivs, stats: bestBuild.stats }
    : { cp: null, level: null, ivs: null, stats: null };
  rank1Cache.set(cacheKey, out);
  return out;
}

function getSpriteUrl(p, rawSpeciesId) {
  const fallback = UNRELEASED_FALLBACK[rawSpeciesId];
  if (fallback?.spriteUrl) return fallback.spriteUrl;
  if (p?.customSpriteUrl) return p.customSpriteUrl;
  if (p?.pokedexNumber) {
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.pokedexNumber}.png`;
  }
  return null;
}

function convertCategory(leagueKey, leagueName, cpCap, category, roleMaps) {
  const inFile = join(IN_DIR, leagueKey, `${category}.json`);
  if (!existsSync(inFile)) {
    return null;
  }

  const raw = JSON.parse(readFileSync(inFile, "utf8"));
  let unmatchedTypeCount = 0;

  const pokemon = raw.map((entry, index) => {
    const rawId = entry.speciesId;
    const { pokemon: p, exactMatch } = resolvePokemonMatch(rawId);
    const unreleased = UNRELEASED_FALLBACK[rawId];

    const isShadow = Boolean(
      rawId.endsWith("_shadow") ||
        entry.speciesName?.includes("(Shadow)") ||
        p?.isShadow
    );
    const isMega = Boolean(
      rawId.includes("_mega") ||
        rawId.includes("_primal") ||
        entry.speciesName?.includes("Mega ") ||
        entry.speciesName?.includes("Primal ") ||
        p?.isMega
    );

    const types = p?.types?.length
      ? p.types
      : unreleased?.types || ["normal"];
    if (!p && !unreleased) unmatchedTypeCount++;

    const rawMoveset = (entry.moveset || []).filter((m) => m && m !== "none");
    const resolvedMoves = rawMoveset.map((m) => resolveMoveInfo(m, p)).filter(Boolean);

    const fastMoveInfo = resolvedMoves[0] || null;
    const chargedMove1Info = resolvedMoves[1] || null;
    const chargedMove2Info = resolvedMoves[2] || null;

    const baseAtk = p?.baseAttack ?? unreleased?.baseAttack;
    const baseDef = p?.baseDefense ?? unreleased?.baseDefense;
    const baseSta = p?.baseStamina ?? unreleased?.baseStamina;
    const pokedexNumber = p?.pokedexNumber ?? unreleased?.pokedexNumber ?? null;

    const rank1Build = computeRank1Build(baseAtk, baseDef, baseSta, pokedexNumber, cpCap, isShadow);

    const categoryScores = category === "overall" ? {} : undefined;
    if (categoryScores) {
      for (const cat of CATEGORIES) {
        if (cat === "overall") continue;
        const catMap = roleMaps.get(cat);
        const hit = catMap?.get(rawId);
        if (hit) {
          categoryScores[cat] = { rank: hit.rank, score: hit.score };
        }
      }
    }

    return {
      rank: index + 1,
      id: p?.id || rawId.replace(/_/g, "-"),
      speciesId: rawId,
      pokedexId: p ? p.id : null,
      pokedexNumber,
      name: entry.speciesName,
      spriteUrl: getSpriteUrl(p, rawId),
      types,
      isShadow,
      isMega,
      isXL: Boolean(rank1Build.level && rank1Build.level > 40),
      isLegendary: Boolean(p?.isLegendary || p?.isMythical || p?.isUltraBeast),
      exactDexMatch: exactMatch,
      rating: entry.rating,
      score: entry.score,
      editorScore: entry.editorScore ?? null,
      editorNotes: entry.editorNotes || null,
      fastMove: fastMoveInfo?.name || rawMoveset[0] || null,
      fastMoveId: rawMoveset[0] || null,
      fastMoveType: fastMoveInfo?.type || null,
      fastMoveElite: Boolean(fastMoveInfo?.isElite),
      chargedMove: chargedMove1Info?.name || rawMoveset[1] || null,
      chargedMoveId: rawMoveset[1] || null,
      chargedMoveType: chargedMove1Info?.type || null,
      chargedMoveElite: Boolean(chargedMove1Info?.isElite),
      chargedMove2: chargedMove2Info?.name || rawMoveset[2] || null,
      chargedMove2Id: rawMoveset[2] || null,
      chargedMove2Type: chargedMove2Info?.type || null,
      chargedMove2Elite: Boolean(chargedMove2Info?.isElite),
      moveset: resolvedMoves,
      matchups: entry.matchups || [],
      counters: entry.counters || [],
      stats: rank1Build.stats || entry.stats || {},
      cp: rank1Build.cp,
      level: rank1Build.level,
      ivs: rank1Build.ivs,
      maxCP: p?.maxCP ?? null,
      ...(categoryScores ? { categoryScores } : {}),
    };
  });

  const outDir = join(OUT_DIR, leagueKey);
  mkdirSync(outDir, { recursive: true });
  const converted = {
    leagueKey,
    leagueName,
    cpCap: cpCap >= 10000 ? null : cpCap,
    category,
    generatedAt: new Date().toISOString(),
    source: "PvPoke (MIT License, Copyright (c) 2019 pvpoke)",
    pokemon,
  };
  writeFileSync(join(outDir, `${category}.json`), JSON.stringify(converted));

  // Mirror the "overall" rankings into public/ for static hosting.
  if (category === "overall") {
    const publicDir = join(PUBLIC_PVP_DIR, leagueKey);
    mkdirSync(publicDir, { recursive: true });
    writeFileSync(join(publicDir, "overall.json"), JSON.stringify(converted));
  }

  return { count: pokemon.length, unmatchedTypeCount };
}

for (const league of LEAGUES) {
  console.log(`Converting ${league.name}...`);
  const roleMaps = new Map();

  for (const cat of CATEGORIES) {
    if (cat === "overall") continue;
    const f = join(IN_DIR, league.key, `${cat}.json`);
    if (existsSync(f)) {
      const arr = JSON.parse(readFileSync(f, "utf8"));
      roleMaps.set(
        cat,
        new Map(arr.map((e, i) => [e.speciesId, { rank: i + 1, score: e.score }]))
      );
      const res = convertCategory(league.key, league.name, league.cp, cat, roleMaps);
      if (res) {
        console.log(`  ✅ ${league.key}/${cat}.json: ${res.count} Pokemon (missing types: ${res.unmatchedTypeCount})`);
      }
    }
  }

  const resOverall = convertCategory(league.key, league.name, league.cp, "overall", roleMaps);
  if (resOverall) {
    console.log(`  ✅ ${league.key}/overall.json: ${resOverall.count} Pokemon (missing types: ${resOverall.unmatchedTypeCount})`);
  }
}

console.log("\nDone! Data saved to scripts/out/pvpoke/");
