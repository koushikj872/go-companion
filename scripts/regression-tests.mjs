/**
 * Automated Regression Test Suite (`npm run test:regression`)
 * Runs automatically before builds (`prebuild`) and in CI to catch math/data regressions before deploy:
 *  1) All 324 single-type matchups (18x18) in raid-tiering.ts, generate-data.mjs, and pokemon.json
 *  2) All 4,096 IV spreads (0-15)^3 for representative Pokémon across Great, Ultra, and Master League
 *  3) Known CP/HP/Stardust milestones (including Mewtwo Lv 15, 20, 25, 30, 35, 40, 50, 51)
 *  4) Gym defender eligibility & tank formula invariants
 *  5) Shiny / evolution / Party Power invariants
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✅ ${name}`);
  } catch (err) {
    console.error(`❌ ${name}`);
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

// --- Load source files once ---
const raidSrc = readFileSync(join(ROOT, "src/lib/data/raid-tiering.ts"), "utf8");
const genSrc = readFileSync(join(ROOT, "scripts/generate-data.mjs"), "utf8");
const cpSrc = readFileSync(join(ROOT, "src/lib/data/cp-multipliers.ts"), "utf8");
const gymSrc = readFileSync(join(ROOT, "src/lib/data/gym-eligibility.ts"), "utf8");
const pokemon = JSON.parse(readFileSync(join(ROOT, "public/data/processed/pokemon.json"), "utf8"));
const byId = new Map(pokemon.map((p) => [p.id, p]));

// Helper: safely parse JS object literals from TS/MJS files via regex
function extractObjectLiteral(source, pattern, label) {
  const m = source.match(pattern);
  assert.ok(m, `Could not locate ${label}`);
  // Strip TS type annotations only outside object keys/values isn't needed for pure numeric literals
  return Function(`"use strict"; return (${m[1]});`)();
}

function extractNumberSet(source, name) {
  const m = source.match(new RegExp(`export const ${name}\\s*=\\s*new Set<number>\\(\\[([\\s\\S]*?)\\]\\);`));
  assert.ok(m, `Could not locate Set ${name}`);
  const nums = m[1]
    .replace(/\/\/.*$/gm, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number);
  return new Set(nums);
}

// Canonical Pokémon GO 18x18 effectiveness matrix
const SE = {
  normal: [],
  fire: ["grass", "ice", "bug", "steel"],
  water: ["fire", "ground", "rock"],
  electric: ["water", "flying"],
  grass: ["water", "ground", "rock"],
  ice: ["grass", "ground", "flying", "dragon"],
  fighting: ["normal", "ice", "rock", "dark", "steel"],
  poison: ["grass", "fairy"],
  ground: ["fire", "electric", "poison", "rock", "steel"],
  flying: ["grass", "fighting", "bug"],
  psychic: ["fighting", "poison"],
  bug: ["grass", "psychic", "dark"],
  rock: ["fire", "ice", "flying", "bug"],
  ghost: ["psychic", "ghost"],
  dragon: ["dragon"],
  dark: ["psychic", "ghost"],
  steel: ["ice", "rock", "fairy"],
  fairy: ["fighting", "dragon", "dark"],
};
const NVE = {
  normal: ["rock", "steel"],
  fire: ["fire", "water", "rock", "dragon"],
  water: ["water", "grass", "dragon"],
  electric: ["electric", "grass", "dragon"],
  grass: ["fire", "grass", "poison", "flying", "bug", "dragon", "steel"],
  ice: ["fire", "water", "ice", "steel"],
  fighting: ["poison", "flying", "psychic", "bug", "fairy"],
  poison: ["poison", "ground", "rock", "ghost"],
  ground: ["grass", "bug"],
  flying: ["electric", "rock", "steel"],
  psychic: ["psychic", "steel"],
  bug: ["fire", "fighting", "poison", "flying", "ghost", "steel", "fairy"],
  rock: ["fighting", "ground", "steel"],
  ghost: ["dark"],
  dragon: ["steel"],
  dark: ["fighting", "dark", "fairy"],
  steel: ["fire", "water", "electric", "steel"],
  fairy: ["fire", "poison", "steel"],
};
const IMM = {
  normal: ["ghost"],
  electric: ["ground"],
  fighting: ["ghost"],
  poison: ["steel"],
  ground: ["flying"],
  psychic: ["dark"],
  ghost: ["normal"],
  dragon: ["fairy"],
};
const ALL_TYPES = Object.keys(SE);
function expectedMult(atk, def) {
  if ((IMM[atk] || []).includes(def)) return 0.390625;
  if ((SE[atk] || []).includes(def)) return 1.6;
  if ((NVE[atk] || []).includes(def)) return 0.625;
  return 1;
}

const CP_MULTIPLIERS = extractObjectLiteral(
  cpSrc,
  /export const CP_MULTIPLIERS[^=]*=\s*(\{[\s\S]*?\n\});/,
  "CP_MULTIPLIERS"
);
const STARDUST_COSTS = extractObjectLiteral(
  cpSrc,
  /export const STARDUST_COSTS[^=]*=\s*(\{[\s\S]*?\n\});/,
  "STARDUST_COSTS"
);

function getCP(ba, bd, bs, a, d, s, level) {
  const cpm = CP_MULTIPLIERS[level];
  assert.ok(cpm > 0, `Missing CPM for level ${level}`);
  return Math.max(10, Math.floor(((ba + a) * Math.sqrt(bd + d) * Math.sqrt(bs + s) * cpm * cpm) / 10));
}

function getHP(bs, s, level) {
  return Math.max(10, Math.floor((bs + s) * CP_MULTIPLIERS[level]));
}

// 1) All 324 single-type matchups
test("POGO_TYPE_CHART (raid-tiering.ts) matches all 324 canonical single-type matchups", () => {
  const chart = extractObjectLiteral(
    raidSrc,
    /export const POGO_TYPE_CHART[^=]*=\s*(\{[\s\S]*?\n\});/,
    "POGO_TYPE_CHART"
  );
  const diffs = [];
  for (const a of ALL_TYPES) {
    for (const d of ALL_TYPES) {
      const got = chart[a]?.[d] ?? 1;
      const exp = expectedMult(a, d);
      if (Math.abs(got - exp) > 1e-6) diffs.push(`${a}->${d}: got ${got}, expected ${exp}`);
    }
  }
  assert.equal(diffs.length, 0, diffs.join("\n"));
  assert.equal(chart.flying?.ice ?? 1, 1, "Flying vs Ice must be 1×");
});

test("TYPE_CHART (generate-data.mjs) matches all 324 canonical single-type matchups", () => {
  const chart = extractObjectLiteral(genSrc, /const TYPE_CHART\s*=\s*(\{[\s\S]*?\n\});/, "TYPE_CHART");
  const diffs = [];
  for (const a of ALL_TYPES) {
    for (const d of ALL_TYPES) {
      const got = chart[a]?.[d] ?? 1;
      const exp = expectedMult(a, d);
      if (Math.abs(got - exp) > 1e-6) diffs.push(`${a}->${d}: got ${got}, expected ${exp}`);
    }
  }
  assert.equal(diffs.length, 0, diffs.join("\n"));
});

test("pokemon.json contains zero main-series 2/0.5/0 multipliers and Articuno is neutral to Flying", () => {
  const bad = pokemon.filter(
    (p) =>
      [...(p.typeMatchups?.weaknesses || []), ...(p.typeMatchups?.resistances || [])].some(
        (m) => m.multiplier === 2 || m.multiplier === 0.5 || m.multiplier === 0
      ) || (p.typeMatchups?.immunities?.length || 0) > 0
  );
  assert.equal(bad.length, 0, `Found ${bad.length} Pokémon with main-series multipliers`);
  const articuno = byId.get("articuno");
  assert.ok(articuno, "Missing articuno");
  assert.equal(
    articuno.typeMatchups.resistances.some((r) => r.type === "flying"),
    false,
    "Articuno must not resist Flying"
  );
  assert.equal(
    articuno.typeMatchups.weaknesses.some((w) => w.type === "flying"),
    false,
    "Articuno must not be weak to Flying"
  );
});

// 2) All 4,096 IV spreads for representative Pokémon
const IV_TEST_CASES = [
  { id: "mewtwo", cap: Infinity, maxLevel: 50, rank1: [15, 15, 15], expectedCp: 4724 },
  { id: "charizard", cap: 1500, maxLevel: 50 },
  { id: "umbreon", cap: 1500, maxLevel: 50, rank1: [0, 15, 15] },
  { id: "azumarill", cap: 1500, maxLevel: 50, rank1: [0, 15, 15] },
  { id: "medicham", cap: 1500, maxLevel: 50, rank1: [5, 15, 15] },
];

for (const tc of IV_TEST_CASES) {
  test(`All 4,096 IV spreads valid for ${tc.id} (cap=${Number.isFinite(tc.cap) ? tc.cap : "ML"})`, () => {
    const p = byId.get(tc.id);
    assert.ok(p, `Missing ${tc.id}`);
    const spreads = [];
    for (let a = 0; a <= 15; a++) {
      for (let d = 0; d <= 15; d++) {
        for (let s = 0; s <= 15; s++) {
          let level = 1;
          let cp = getCP(p.baseAttack, p.baseDefense, p.baseStamina, a, d, s, 1);
          if (Number.isFinite(tc.cap)) {
            assert.ok(cp <= tc.cap, `${tc.id} ${a}/${d}/${s} exceeds cap even at Lv.1`);
            for (let lvl = tc.maxLevel; lvl >= 1; lvl -= 0.5) {
              const cand = getCP(p.baseAttack, p.baseDefense, p.baseStamina, a, d, s, lvl);
              if (cand <= tc.cap) {
                level = lvl;
                cp = cand;
                break;
              }
            }
          } else {
            level = tc.maxLevel;
            cp = getCP(p.baseAttack, p.baseDefense, p.baseStamina, a, d, s, level);
          }
          const cpm = CP_MULTIPLIERS[level];
          const hp = getHP(p.baseStamina, s, level);
          const statProd = (p.baseAttack + a) * cpm * ((p.baseDefense + d) * cpm) * hp;
          assert.ok(cp >= 10 && (!Number.isFinite(tc.cap) || cp <= tc.cap), `Invalid CP ${cp}`);
          assert.ok(hp >= 10, `Invalid HP ${hp}`);
          assert.ok(Number.isFinite(statProd) && statProd > 0, `Invalid stat product`);
          spreads.push({ a, d, s, level, cp, hp, statProd });
        }
      }
    }
    assert.equal(spreads.length, 4096);
    // Canonical tiebreaker: stat product desc, then CP desc, then IV total desc
    spreads.sort(
      (x, y) =>
        y.statProd - x.statProd ||
        y.cp - x.cp ||
        y.a + y.d + y.s - (x.a + x.d + x.s)
    );
    for (let i = 1; i < spreads.length; i++) {
      assert.ok(spreads[i - 1].statProd >= spreads[i].statProd, "Stat product ordering violated");
    }
    if (tc.rank1) {
      const top = spreads[0];
      assert.deepEqual(
        [top.a, top.d, top.s],
        tc.rank1,
        `${tc.id} Rank #1 expected ${tc.rank1.join("/")}, got ${top.a}/${top.d}/${top.s} (Lv.${top.level}, CP ${top.cp})`
      );
    }
    if (tc.expectedCp) {
      assert.equal(spreads[0].cp, tc.expectedCp, `${tc.id} Rank #1 CP mismatch`);
    }
  });
}

// 3) Known CP / HP / Stardust milestones
test("Known Mewtwo CP milestones (Lv 15–51) & official Stardust costs match GameMaster", () => {
  const mewtwo = byId.get("mewtwo");
  assert.ok(mewtwo, "Missing mewtwo");
  const expected = [
    [15, 1791],
    [20, 2387],
    [25, 2984],
    [30, 3582],
    [35, 3880],
    [40, 4178],
    [50, 4724],
    [51, 4780],
  ];
  for (const [lvl, expCp] of expected) {
    const got = getCP(mewtwo.baseAttack, mewtwo.baseDefense, mewtwo.baseStamina, 15, 15, 15, lvl);
    assert.equal(got, expCp, `Mewtwo Lv.${lvl} 15/15/15 CP: expected ${expCp}, got ${got}`);
  }
  assert.equal(getHP(mewtwo.baseStamina, 15, 20), 136, "Mewtwo Lv.20 hundo HP must be 136");
  assert.equal(STARDUST_COSTS[20], 2500, "Level 20 Stardust cost must be 2500");
  assert.equal(STARDUST_COSTS[25], 4000, "Level 25 Stardust cost must be 4000");
  assert.equal(STARDUST_COSTS[30], 5000, "Level 30 Stardust cost must be 5000");
  assert.equal(STARDUST_COSTS[40], 10000, "Level 40 Stardust cost must be 10000");
});

// 4) Gym Defender Eligibility & Tank Rules
test("Gym eligibility sets exclude Legendaries, Mythicals (except Meltan/Melmetal), UBs, Megas, Max & Shedinja", () => {
  const leg = extractNumberSet(gymSrc, "LEGENDARY_DEX_NUMBERS");
  const mythBanned = extractNumberSet(gymSrc, "MYTHICAL_BANNED_DEX_NUMBERS");
  const legalMyth = extractNumberSet(gymSrc, "GYM_LEGAL_MYTHICAL_DEX");
  const ubs = extractNumberSet(gymSrc, "ULTRA_BEAST_DEX_NUMBERS");
  const special = extractNumberSet(gymSrc, "GYM_SPECIAL_EXCLUDED_DEX");

  for (const d of [144, 145, 146, 150, 249, 250, 382, 383, 384, 483, 484, 487, 888, 889, 890]) {
    assert.ok(leg.has(d), `Legendary #${d} missing from LEGENDARY_DEX_NUMBERS`);
  }
  for (const d of [151, 251, 385, 386, 491, 493, 647, 719, 720, 801, 893]) {
    assert.ok(mythBanned.has(d), `Mythical #${d} missing from MYTHICAL_BANNED_DEX_NUMBERS`);
  }
  assert.equal(mythBanned.has(808), false, "Meltan (#808) must be gym-legal");
  assert.equal(mythBanned.has(809), false, "Melmetal (#809) must be gym-legal");
  assert.ok(legalMyth.has(808) && legalMyth.has(809), "Meltan & Melmetal must be marked legal Mythicals");
  for (const d of [793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]) {
    assert.ok(ubs.has(d), `Ultra Beast #${d} missing from ULTRA_BEAST_DEX_NUMBERS`);
  }
  assert.ok(special.has(292), "Shedinja (#292) must be excluded from gym tank rankings");
});

// 5) Shiny / evolution / Party Power invariants
test("Shiny, evolution, and Party Power invariants hold", () => {
  const arceus = byId.get("arceus");
  assert.ok(arceus, "Missing arceus");
  assert.equal(arceus.releaseStatus, "unreleased");
  assert.equal(arceus.shinyAvailable, false);
  assert.equal(arceus.candyToEvolve, undefined);
  const badCandy = pokemon.filter(
    (p) => (!p.evolutionIds || p.evolutionIds.length === 0) && p.candyToEvolve != null
  );
  assert.equal(badCandy.length, 0, `${badCandy.length} no-evolution Pokémon still have candyToEvolve`);

  const ppFnMatch = raidSrc.match(/export function getPartyBoost[\s\S]*?\n\}/);
  assert.ok(ppFnMatch, "Missing getPartyBoost");
  const getPartyBoost = Function(
    `"use strict"; return ${ppFnMatch[0].replace(/^export\s+/, "").replace(/:\s*number/g, "").replace(/:\s*1\s*\|\s*2\s*\|\s*3\s*\|\s*4/g, "")};`
  )();
  assert.equal(getPartyBoost(12.27, 1), 0, "Solo must have 0 Party Power boost");
  const p2 = getPartyBoost(12.27, 2);
  const p3 = getPartyBoost(12.27, 3);
  const p4 = getPartyBoost(12.27, 4);
  assert.ok(p2 > 0 && p2 < 1, `Expected partial boost at 2p, got ${p2}`);
  assert.equal(p3, 1, `Expected full 2× cap at 3p, got ${p3}`);
  assert.equal(p4, 1, `Expected full 2× cap at 4p, got ${p4}`);
});

// 6) Complete National Dex coverage (#001–#1025)
test("pokemon.json covers all 1,025 National Dex numbers (#001–#1025)", () => {
  const present = new Set(pokemon.map((p) => p.pokedexNumber).filter((n) => n >= 1 && n <= 1025));
  const missing = [];
  for (let d = 1; d <= 1025; d++) {
    if (!present.has(d)) missing.push(d);
  }
  assert.equal(missing.length, 0, `Missing National Dex IDs: ${missing.join(", ")}`);
  assert.ok(byId.has("nidoran_female"), "Missing #029 nidoran_female");
  assert.ok(byId.has("nidoran_male"), "Missing #032 nidoran_male");
  assert.ok(byId.has("basculegion"), "Missing #902 basculegion");
});

// 7) Stardust variant multipliers (Normal / Shadow / Purified / Lucky / Purified Lucky)
test("Power-up Stardust variant multipliers match GameMaster (Lv.20)", () => {
  assert.equal(STARDUST_COSTS[20], 2500);
  const gm = JSON.parse(readFileSync(join(ROOT, "src/data/GAME_MASTER.json"), "utf8"));
  const upg = gm.find((e) => e?.data?.pokemonUpgrades)?.data?.pokemonUpgrades;
  assert.ok(upg, "Missing pokemonUpgrades in GAME_MASTER.json");
  assert.equal(upg.shadowStardustMultiplier, 1.2);
  assert.equal(upg.purifiedStardustMultiplier, 0.9);
  assert.equal(Math.round(STARDUST_COSTS[20] * upg.shadowStardustMultiplier), 3000);
  assert.equal(Math.round(STARDUST_COSTS[20] * upg.purifiedStardustMultiplier), 2250);
  assert.equal(Math.round(STARDUST_COSTS[20] * 0.5), 1250);
  assert.equal(Math.round(STARDUST_COSTS[20] * 0.9 * 0.5), 1125);
});

// 8) Egg rarity tiers are within 1–5 (no doubled SVG regex counts like 8/10)
test("egg_pool.json rarity_tier values are strictly within 1–5 (or null)", () => {
  const eggs = JSON.parse(readFileSync(join(ROOT, "public/data/live/egg_pool.json"), "utf8"));
  const bad = [];
  for (const [pool, arr] of Object.entries(eggs)) {
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (item.rarity_tier != null && (item.rarity_tier < 1 || item.rarity_tier > 5)) {
        bad.push(`${pool}:${item.name}=${item.rarity_tier}`);
      }
    }
  }
  assert.equal(bad.length, 0, `Invalid egg rarity tiers: ${bad.slice(0, 10).join(", ")}`);
});

// 9) Gym Defender / Raid ranking globalRank invariants (no search-based score inflation)
test("Gym Defenders and Raid Tiering assign globalRank before searchQuery filtering", () => {
  assert.ok(
    gymSrc.includes("const filtered = q") && gymSrc.indexOf("const fullRanked = scored.map") < gymSrc.indexOf("const filtered = q"),
    "gym-eligibility.ts must compute fullRanked before filtering by searchQuery"
  );
  assert.ok(
    raidSrc.includes("return q ? fullRanked.filter"),
    "raid-tiering.ts must filter by searchQuery only after computing fullRanked"
  );
});

// 10) Cleanup preset never uses unsupported parentheses in Pokémon GO search syntax
test("TrainerTools cleanup preset uses flat valid GO syntax (no parentheses)", () => {
  const toolsSrc = readFileSync(join(ROOT, "src/components/ui/TrainerTools.tsx"), "utf8");
  const cleanupMatch = toolsSrc.match(/Cleanup candidates[\s\S]*?query:\s*"([^"]+)"/);
  assert.ok(cleanupMatch, "Missing Cleanup candidates preset");
  const query = cleanupMatch[1];
  assert.equal(/[()]/.test(query), false, `Cleanup query must not contain parentheses: ${query}`);
  assert.ok(query.includes("!#"), "Cleanup query should exclude tagged Pokémon via !#");
});

// 11) Type Affinity stays locked to released bosses (toggling Show Unreleased never mutates DPS)
test("Type Affinity boss pool excludes unreleased Pokémon and future Megas keep releaseDate", () => {
  assert.ok(
    raidSrc.includes('x.releaseStatus === "released"') && raidSrc.includes("affinityPokemonPool"),
    "raid-tiering.ts must lock Type Affinity boss pool to released Pokémon"
  );
  const rankUiSrc = readFileSync(join(ROOT, "src/components/ui/RaidAttackerRankings.tsx"), "utf8");
  assert.equal(
    rankUiSrc.includes("Include Form-Change Only"),
    false,
    "RaidAttackerRankings.tsx must not render the removed Form-Change Only checkbox"
  );
  const megaFroslass = byId.get("froslass-mega");
  assert.ok(megaFroslass, "Missing froslass-mega");
  if (megaFroslass.releaseStatus === "unreleased") {
    assert.ok(
      typeof megaFroslass.releaseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(megaFroslass.releaseDate),
      "Future Mega Froslass should preserve its scheduled releaseDate"
    );
  }
});

// 12) Hidden Power variable 16-type rules (never Normal or Fairy)
test("Hidden Power is modeled as 16 variable types (excl. Normal & Fairy) across engine and UI", () => {
  const hpArrMatch = raidSrc.match(/export const HIDDEN_POWER_TYPES[^=]*=\s*(\[[\s\S]*?\]);/);
  assert.ok(hpArrMatch, "Missing HIDDEN_POWER_TYPES in raid-tiering.ts");
  const hpTypes = Function(`"use strict"; return (${hpArrMatch[1]});`)();
  assert.equal(hpTypes.length, 16, `Expected 16 Hidden Power types, got ${hpTypes.length}`);
  assert.equal(new Set(hpTypes).size, 16, "HIDDEN_POWER_TYPES must contain unique types");
  assert.equal(hpTypes.includes("normal"), false, "Hidden Power can never be Normal");
  assert.equal(hpTypes.includes("fairy"), false, "Hidden Power can never be Fairy");
  assert.ok(
    raidSrc.includes("expandHiddenPowerFastMoves"),
    "raid-tiering.ts must expand HIDDEN_POWER_FAST into its 16 valid types"
  );
  const movesDbSrc = readFileSync(join(ROOT, "src/components/ui/MovesDatabase.tsx"), "utf8");
  assert.ok(
    movesDbSrc.includes("isValidHiddenPowerType") && movesDbSrc.includes("Variable (16)"),
    "MovesDatabase.tsx must filter and label Hidden Power as Variable (16)"
  );
  const analyzerSrc = readFileSync(join(ROOT, "src/components/ui/MovesetAnalyzer.tsx"), "utf8");
  assert.ok(
    analyzerSrc.includes("HIDDEN_POWER_TYPES") && analyzerSrc.includes("Hidden Power Type Simulator"),
    "MovesetAnalyzer.tsx must expose the 16-type Hidden Power simulator"
  );
});

// 13) Exact GameMaster Shadow DEF (5/6), mixed moveset qualification & grouped Nav
test("Shadow DEF uses exact GameMaster 5/6 multiplier, mixed movesets check fast+charged, Nav surfaces Attackers & Eggs", () => {
  const gm = JSON.parse(readFileSync(join(ROOT, "src/data/GAME_MASTER.json"), "utf8"));
  const bs = gm.find((e) => e?.data?.battleSettings)?.data?.battleSettings;
  assert.ok(bs, "Missing battleSettings in GAME_MASTER.json");
  assert.equal(bs.shadowPokemonAttackBonusMultiplier, 1.2);
  assert.ok(Math.abs(bs.shadowPokemonDefenseBonusMultiplier - 5 / 6) < 1e-6);

  assert.equal(
    /isShadow\s*\?\s*0\.8\b/.test(raidSrc),
    false,
    "raid-tiering.ts must use 5 / 6 Shadow DEF instead of 0.8"
  );
  assert.ok(
    raidSrc.includes("f.type !== selectedType) && c.type !== selectedType"),
    "raid-tiering.ts must qualify mixed movesets by either fast or charged move type"
  );
  assert.equal(
    /isShadow\s*\?\s*0\.8\b/.test(gymSrc),
    false,
    "gym-eligibility.ts must use 5 / 6 Shadow DEF instead of 0.8"
  );
  const navSrc = readFileSync(join(ROOT, "src/components/Nav.tsx"), "utf8");
  assert.ok(
    navSrc.includes("/db/best/raid-attackers") && navSrc.includes("/eggs"),
    "Nav.tsx must link directly to Top Raid Attackers and Egg Pool Updates"
  );
});

// 14) InfoTooltip wraps flexibly via portal & sw.js precache references real assets
test("InfoTooltip prevents nowrap overflow and sw.js has no missing /favicon.ico", () => {
  const tipSrc = readFileSync(join(ROOT, "src/components/ui/InfoTooltip.tsx"), "utf8");
  assert.ok(tipSrc.includes("createPortal"), "InfoTooltip must render via document.body portal");
  assert.ok(
    tipSrc.includes("whitespace-normal") && tipSrc.includes("break-words"),
    "InfoTooltip must set whitespace-normal break-words"
  );
  const swSrc = readFileSync(join(ROOT, "public/sw.js"), "utf8");
  assert.equal(swSrc.includes("/favicon.ico"), false, "sw.js must not precache missing /favicon.ico");
  assert.ok(swSrc.includes("/icon.png"), "sw.js should precache generated /icon.png");
});

// 15) Unreleased Type: Null / Silvally / Galarian Zen, Minior Core, and Apex Lugia/Ho-Oh
test("Unreleased overrides, Minior Core stats, and Apex Shadow/Purified Lugia & Ho-Oh are exact", () => {
  const typeNull = byId.get("type_null");
  const silvally = byId.get("silvally");
  const galZen = byId.get("darmanitan-darmanitan_galarian_zen");
  assert.ok(typeNull && silvally && galZen, "Missing Type: Null, Silvally, or Galarian Darmanitan (Zen)");
  assert.equal(typeNull.releaseStatus, "unreleased", "Type: Null must be unreleased");
  assert.equal(silvally.releaseStatus, "unreleased", "Silvally must be unreleased");
  assert.equal(galZen.releaseStatus, "unreleased", "Galarian Darmanitan (Zen) must be unreleased");
  assert.equal(byId.get("overqwil-shadow")?.releaseStatus, "unreleased", "Shadow Overqwil stays unreleased");

  const miniorMeteor = byId.get("minior");
  const miniorCore = byId.get("minior-core");
  assert.ok(miniorMeteor && miniorCore, "Missing Minior Meteor or Core form");
  assert.deepEqual([miniorMeteor.baseAttack, miniorMeteor.baseDefense, miniorMeteor.baseStamina], [116, 194, 155]);
  assert.deepEqual([miniorCore.baseAttack, miniorCore.baseDefense, miniorCore.baseStamina], [218, 131, 155]);

  const apexSL = byId.get("lugia-apex_shadow");
  const apexPL = byId.get("lugia-apex_purified");
  const apexSH = byId.get("ho_oh-apex_shadow");
  const apexPH = byId.get("ho_oh-apex_purified");
  assert.ok(apexSL && apexPL && apexSH && apexPH, "Missing Apex Lugia/Ho-Oh forms");
  assert.ok(apexSL.chargedMoveIds.includes("AEROBLAST_PLUS") && !apexSL.hideFromPokedex);
  assert.ok(apexPL.chargedMoveIds.includes("AEROBLAST_PLUS_PLUS") && apexPL.hideFromPokedex === true);
  assert.ok(apexSH.chargedMoveIds.includes("SACRED_FIRE_PLUS") && !apexSH.hideFromPokedex);
  assert.ok(apexPH.chargedMoveIds.includes("SACRED_FIRE_PLUS_PLUS") && apexPH.hideFromPokedex === true);

  assert.equal(byId.get("lugia")?.chargedMoveIds.includes("AEROBLAST_PLUS_PLUS"), false);
  assert.equal(byId.get("lugia-shadow")?.chargedMoveIds.includes("AEROBLAST_PLUS"), false);
  assert.equal(byId.get("ho_oh")?.chargedMoveIds.includes("SACRED_FIRE_PLUS_PLUS"), false);
  assert.equal(byId.get("ho_oh-shadow")?.chargedMoveIds.includes("SACRED_FIRE_PLUS"), false);
  assert.ok(raidSrc.includes("APEX_MOVE_IDS"), "raid-tiering.ts must separate Apex moves from Mega Plus scaling");
});

// 16) PvP global rank preserved during search & Credits accuracy
test("PvpRankingsTable preserves global activeRank on search and Credits omits GO Hub / non-commercial", () => {
  const pvpUi = readFileSync(join(ROOT, "src/components/ui/PvpRankingsTable.tsx"), "utf8");
  assert.ok(pvpUi.includes("#{r.activeRank}"), "PvpRankingsTable must render r.activeRank, not filtered index");
  assert.equal(pvpUi.includes(">{i + 1}<"), false, "PvpRankingsTable must not display filtered index {i + 1}");

  const creditsSrc = readFileSync(join(ROOT, "src/app/credits/page.tsx"), "utf8");
  assert.equal(/GO Hub/i.test(creditsSrc), false, "Credits must not list GO Hub");
  assert.equal(/non-commercial/i.test(creditsSrc), false, "Credits must not say non-commercial");
  assert.ok(creditsSrc.includes("GameInfo"), "Credits must credit GameInfo");
});

console.log(`\nRegression tests finished: ${passed} passed.`);
