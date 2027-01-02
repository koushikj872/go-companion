import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { join } from "path";
import https from "https";
import { MOVE_ACQUISITION, GLOBAL_MOVE_LEARN_METHODS, getChargeBars, calculateDPS, calculateEPS, calculateDPE } from "../src/lib/data/move-acquisition.mjs";
import {
  loadLiveMoveSources,
  syncBaseMovesFromGameInfo,
  syncRegularLearnsets,
  syncMegaPlusMovesFromGameInfo,
} from "./lib/live-move-sync.mjs";

// Pokémon GO type effectiveness multipliers (matches POGO_TYPE_CHART in src/lib/data/raid-tiering.ts)
const TYPE_CHART = {
  normal: { normal: 1, fire: 1, water: 1, electric: 1, grass: 1, ice: 1, fighting: 1, poison: 1, ground: 1, flying: 1, psychic: 1, bug: 1, rock: 0.625, ghost: 0.390625, dragon: 1, dark: 1, steel: 0.625, fairy: 1 },
  fire: { normal: 1, fire: 0.625, water: 0.625, electric: 1, grass: 1.6, ice: 1.6, fighting: 1, poison: 1, ground: 1, flying: 1, psychic: 1, bug: 1.6, rock: 0.625, ghost: 1, dragon: 0.625, dark: 1, steel: 1.6, fairy: 1 },
  water: { normal: 1, fire: 1.6, water: 0.625, electric: 1, grass: 0.625, ice: 1, fighting: 1, poison: 1, ground: 1.6, flying: 1, psychic: 1, bug: 1, rock: 1.6, ghost: 1, dragon: 0.625, dark: 1, steel: 1, fairy: 1 },
  electric: { normal: 1, fire: 1, water: 1.6, electric: 0.625, grass: 0.625, ice: 1, fighting: 1, poison: 1, ground: 0.390625, flying: 1.6, psychic: 1, bug: 1, rock: 1, ghost: 1, dragon: 0.625, dark: 1, steel: 1, fairy: 1 },
  grass: { normal: 1, fire: 0.625, water: 1.6, electric: 1, grass: 0.625, ice: 1, fighting: 1, poison: 0.625, ground: 1.6, flying: 0.625, psychic: 1, bug: 0.625, rock: 1.6, ghost: 1, dragon: 0.625, dark: 1, steel: 0.625, fairy: 1 },
  ice: { normal: 1, fire: 0.625, water: 0.625, electric: 1, grass: 1.6, ice: 0.625, fighting: 1, poison: 1, ground: 1.6, flying: 1.6, psychic: 1, bug: 1, rock: 1, ghost: 1, dragon: 1.6, dark: 1, steel: 0.625, fairy: 1 },
  fighting: { normal: 1.6, fire: 1, water: 1, electric: 1, grass: 1, ice: 1.6, fighting: 1, poison: 0.625, ground: 1, flying: 0.625, psychic: 0.625, bug: 0.625, rock: 1.6, ghost: 0.390625, dragon: 1, dark: 1.6, steel: 1.6, fairy: 0.625 },
  poison: { normal: 1, fire: 1, water: 1, electric: 1, grass: 1.6, ice: 1, fighting: 1, poison: 0.625, ground: 0.625, flying: 1, psychic: 1, bug: 1, rock: 0.625, ghost: 0.625, dragon: 1, dark: 1, steel: 0.390625, fairy: 1.6 },
  ground: { normal: 1, fire: 1.6, water: 1, electric: 1.6, grass: 0.625, ice: 1, fighting: 1, poison: 1.6, ground: 1, flying: 0.390625, psychic: 1, bug: 0.625, rock: 1.6, ghost: 1, dragon: 1, dark: 1, steel: 1.6, fairy: 1 },
  flying: { normal: 1, fire: 1, water: 1, electric: 0.625, grass: 1.6, ice: 1, fighting: 1.6, poison: 1, ground: 1, flying: 1, psychic: 1, bug: 1.6, rock: 0.625, ghost: 1, dragon: 1, dark: 1, steel: 0.625, fairy: 1 },
  psychic: { normal: 1, fire: 1, water: 1, electric: 1, grass: 1, ice: 1, fighting: 1.6, poison: 1.6, ground: 1, flying: 1, psychic: 0.625, bug: 1, rock: 1, ghost: 1, dragon: 1, dark: 0.390625, steel: 0.625, fairy: 1 },
  bug: { normal: 1, fire: 0.625, water: 1, electric: 1, grass: 1.6, ice: 1, fighting: 0.625, poison: 0.625, ground: 1, flying: 0.625, psychic: 1.6, bug: 1, rock: 1, ghost: 0.625, dragon: 1, dark: 1.6, steel: 0.625, fairy: 0.625 },
  rock: { normal: 1, fire: 1.6, water: 1, electric: 1, grass: 1, ice: 1.6, fighting: 0.625, poison: 1, ground: 0.625, flying: 1.6, psychic: 1, bug: 1.6, rock: 1, ghost: 1, dragon: 1, dark: 1, steel: 0.625, fairy: 1 },
  ghost: { normal: 0.390625, fire: 1, water: 1, electric: 1, grass: 1, ice: 1, fighting: 1, poison: 1, ground: 1, flying: 1, psychic: 1.6, bug: 1, rock: 1, ghost: 1.6, dragon: 1, dark: 0.625, steel: 1, fairy: 1 },
  dragon: { normal: 1, fire: 1, water: 1, electric: 1, grass: 1, ice: 1, fighting: 1, poison: 1, ground: 1, flying: 1, psychic: 1, bug: 1, rock: 1, ghost: 1, dragon: 1.6, dark: 1, steel: 0.625, fairy: 0.390625 },
  dark: { normal: 1, fire: 1, water: 1, electric: 1, grass: 1, ice: 1, fighting: 0.625, poison: 1, ground: 1, flying: 1, psychic: 1.6, bug: 1, rock: 1, ghost: 1.6, dragon: 1, dark: 0.625, steel: 1, fairy: 0.625 },
  steel: { normal: 1, fire: 0.625, water: 0.625, electric: 0.625, grass: 1, ice: 1.6, fighting: 1, poison: 1, ground: 1, flying: 1, psychic: 1, bug: 1, rock: 1.6, ghost: 1, dragon: 1, dark: 1, steel: 0.625, fairy: 1.6 },
  fairy: { normal: 1, fire: 0.625, water: 1, electric: 1, grass: 1, ice: 1, fighting: 1.6, poison: 0.625, ground: 1, flying: 1, psychic: 1, bug: 1, rock: 1, ghost: 1, dragon: 1.6, dark: 1.6, steel: 0.625, fairy: 1 }
};

const ALL_TYPES = Object.keys(TYPE_CHART);

function roundMultiplier(mult) {
  return Math.round(mult * 1000000) / 1000000;
}

function getDualTypeEffectiveness(attackerType, defenderTypes) {
  if (defenderTypes.length === 0) return 1;
  if (defenderTypes.length === 1) return roundMultiplier(TYPE_CHART[attackerType][defenderTypes[0]]);
  return roundMultiplier(TYPE_CHART[attackerType][defenderTypes[0]] * TYPE_CHART[attackerType][defenderTypes[1]]);
}

function computeTypeMatchups(types) {
  const weaknesses = [];
  const resistances = [];
  const immunities = [];
  let defensiveScore = 0;

  for (const attackerType of ALL_TYPES) {
    const mult = getDualTypeEffectiveness(attackerType, types);
    if (mult < 1) {
      resistances.push({ type: attackerType, multiplier: mult });
      defensiveScore += (1 - mult) * 2;
    } else if (mult > 1) {
      weaknesses.push({ type: attackerType, multiplier: mult });
      defensiveScore -= (mult - 1) * 2;
    }
  }

  weaknesses.sort((a, b) => b.multiplier - a.multiplier);
  resistances.sort((a, b) => a.multiplier - b.multiplier);

  return {
    weaknesses,
    resistances,
    immunities,
    defensiveScore: Math.round(defensiveScore * 100) / 100
  };
}

const GM_PATH = join(process.cwd(), "src", "data", "GAME_MASTER.json");
const OUTPUT_DIR = join(process.cwd(), "src", "data", "processed");
const PUBLIC_DIR = join(process.cwd(), "public", "data", "processed");
const POKEMON_OUTPUT = join(OUTPUT_DIR, "pokemon.json");
const MOVES_OUTPUT = join(OUTPUT_DIR, "moves.json");
const PUBLIC_POKEMON_OUTPUT = join(PUBLIC_DIR, "pokemon.json");
const PUBLIC_MOVES_OUTPUT = join(PUBLIC_DIR, "moves.json");
const DEX_CACHE_PATH = join(OUTPUT_DIR, "national-dex-cache.json");
const POKE_FORMS_PATH = join(OUTPUT_DIR, "pokeapi-forms-list.json");

function loadNationalDexMap() {
  const map = {};
  const csvPath = join(OUTPUT_DIR, "pokeapi-pokemon.csv");
  if (existsSync(csvPath)) {
    const lines = readFileSync(csvPath, "utf-8").split("\n");
    for (let i = 1; i <= 1025 && i < lines.length; i++) {
      const parts = lines[i].split(",");
      if (parts.length >= 2) {
        const id = Number(parts[0]);
        const identifier = parts[1].trim();
        const upper = identifier.replace(/-/g, "_").toUpperCase();
        map[upper] = id;
        map[upper.replace(/_/g, "")] = id;
        if (identifier.includes("-")) {
          const basePart = identifier.split("-")[0].toUpperCase();
          if (!map[basePart]) {
            map[basePart] = id;
          }
        }
      }
    }
  }

  const aliases = {
    "NIDORAN_F": 29, "NIDORANF": 29, "NIDORAN_FEMALE": 29, "NIDORAN_M": 32, "NIDORANM": 32, "NIDORAN_MALE": 32,
    "MR_MIME": 122, "MRMIME": 122, "HO_OH": 250, "HOOH": 250,
    "MIME_JR": 439, "MIMEJR": 439, "PORYGON_Z": 474, "PORYGONZ": 474,
    "TYPE_NULL": 772, "TYPENULL": 772, "JANGMO_O": 782, "HAKAMO_O": 783, "KOMMO_O": 784,
    "TAPU_KOKO": 785, "TAPU_LELE": 786, "TAPU_BULU": 787, "TAPU_FINI": 788,
    "MR_RIME": 866, "MRRIME": 866,
    "GREAT_TUSK": 984, "SCREAM_TAIL": 985, "BRUTE_BONNET": 986, "FLUTTER_MANE": 987,
    "SLITHER_WING": 988, "SANDY_SHOCKS": 989, "IRON_TREADS": 990, "IRON_BUNDLE": 991,
    "IRON_HANDS": 992, "IRON_JUGULIS": 993, "IRON_MOTH": 994, "IRON_THORNS": 995,
    "WO_CHIEN": 1001, "CHIEN_PAO": 1002, "TING_LU": 1003, "CHI_YU": 1004,
    "ROARING_MOON": 1005, "IRON_VALIANT": 1006, "WALKING_WAKE": 1009, "IRON_LEAVES": 1010,
    "GOUGING_FIRE": 1020, "RAGING_BOLT": 1021, "IRON_BOULDER": 1022, "IRON_CROWN": 1023,
    "ZYGARDE": 718, "HOOPA": 720, "TOXTRICITY": 849, "URSHIFU": 892, "BASCULEGION": 902, "ENAMORUS": 905,
    "FLABEBE": 669, "FLOETTE": 670, "FLORGES": 671, "SIRFETCHD": 865
  };
  Object.assign(map, aliases);
  return map;
}

function normalizeType(raw) {
  const typeMap = {
    POKEMON_TYPE_NORMAL: "normal", POKEMON_TYPE_FIRE: "fire", POKEMON_TYPE_WATER: "water",
    POKEMON_TYPE_ELECTRIC: "electric", POKEMON_TYPE_GRASS: "grass", POKEMON_TYPE_ICE: "ice",
    POKEMON_TYPE_FIGHTING: "fighting", POKEMON_TYPE_POISON: "poison", POKEMON_TYPE_GROUND: "ground",
    POKEMON_TYPE_FLYING: "flying", POKEMON_TYPE_PSYCHIC: "psychic", POKEMON_TYPE_BUG: "bug",
    POKEMON_TYPE_ROCK: "rock", POKEMON_TYPE_GHOST: "ghost", POKEMON_TYPE_DRAGON: "dragon",
    POKEMON_TYPE_DARK: "dark", POKEMON_TYPE_STEEL: "steel", POKEMON_TYPE_FAIRY: "fairy",
  };
  return typeMap[raw] ?? "normal";
}

const SPECIES_NAME_FIXES = {
  NIDORAN_F: "Nidoran♀",
  NIDORAN_FEMALE: "Nidoran♀",
  NIDORAN_M: "Nidoran♂",
  NIDORAN_MALE: "Nidoran♂",
  FARFETCHD: "Farfetch'd",
  SIRFETCHD: "Sirfetch'd",
  MR_MIME: "Mr. Mime",
  MIME_JR: "Mime Jr.",
  MR_RIME: "Mr. Rime",
  HO_OH: "Ho-Oh",
  PORYGON_Z: "Porygon-Z",
  PORYGON2: "Porygon2",
  FLABEBE: "Flabébé",
  TYPE_NULL: "Type: Null",
  JANGMO_O: "Jangmo-o",
  HAKAMO_O: "Hakamo-o",
  KOMMO_O: "Kommo-o",
  WO_CHIEN: "Wo-Chien",
  CHIEN_PAO: "Chien-Pao",
  TING_LU: "Ting-Lu",
  CHI_YU: "Chi-Yu",
};

function formatName(raw) {
  if (!raw || typeof raw !== "string") return "";
  const upper = raw.toUpperCase();
  if (SPECIES_NAME_FIXES[upper]) return SPECIES_NAME_FIXES[upper];
  return raw.toLowerCase().split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

const GMAX_MOVE_NAME_FIXES = {
  gmax_wildfire: "G-Max Wildfire",
  gmax_befuddle: "G-Max Befuddle",
  gmax_voltcrash: "G-Max Volt Crash",
  gmax_goldrush: "G-Max Gold Rush",
  gmax_chistrike: "G-Max Chi Strike",
  gmax_terror: "G-Max Terror",
  gmax_foamburst: "G-Max Foam Burst",
  gmax_resonance: "G-Max Resonance",
  gmax_cuddle: "G-Max Cuddle",
  gmax_replenish: "G-Max Replenish",
  gmax_malodor: "G-Max Malodor",
  gmax_meltdown: "G-Max Meltdown",
  gmax_windrage: "G-Max Wind Rage",
  gmax_gravitas: "G-Max Gravitas",
  gmax_stonesurge: "G-Max Stonesurge",
  gmax_volcalith: "G-Max Volcalith",
  gmax_tartness: "G-Max Tartness",
  gmax_sweetness: "G-Max Sweetness",
  gmax_sandblast: "G-Max Sandblast",
  gmax_stun_shock: "G-Max Stun Shock",
  gmax_centiferno: "G-Max Centiferno",
  gmax_smite: "G-Max Smite",
  gmax_snooze: "G-Max Snooze",
  gmax_finale: "G-Max Finale",
  gmax_steelsurge: "G-Max Steelsurge",
  gmax_depletion: "G-Max Depletion",
  gmax_vinelash: "G-Max Vine Lash",
  gmax_cannonade: "G-Max Cannonade",
  gmax_drumsolo: "G-Max Drum Solo",
  gmax_fireball: "G-Max Fireball",
  gmax_hydrosnipe: "G-Max Hydrosnipe",
  gmax_oneblow: "G-Max One Blow",
  gmax_rapidflow: "G-Max Rapid Flow",
  max_shield: "Max Guard",
  max_heal: "Max Spirit",
  max_behemoth_blade: "Behemoth Blade (Max)",
  max_behemoth_bash: "Behemoth Bash (Max)",
  max_dynamax_cannon: "Dynamax Cannon (Max)",
};

function formatVariantDisplayName(baseName, form, id, flags = {}) {
  if (flags.isGigantamax) {
    if (form.includes("LOW_KEY")) return `Gigantamax Toxtricity (Low Key)`;
    if (form.includes("AMPED")) return `Gigantamax Toxtricity (Amped)`;
    if (form.includes("SINGLE_STRIKE")) return `Gigantamax Urshifu (Single Strike)`;
    if (form.includes("RAPID_STRIKE")) return `Gigantamax Urshifu (Rapid Strike)`;
    return `Gigantamax ${baseName}`;
  }

  const upper = (form || "").toUpperCase();
  const lowerId = (id || "").toLowerCase();

  let display = baseName;
  if (lowerId.includes("-mega_x") || upper.endsWith("_MEGA_X")) display = `Mega ${baseName} X`;
  else if (lowerId.includes("-mega_y") || upper.endsWith("_MEGA_Y")) display = `Mega ${baseName} Y`;
  else if (lowerId.includes("-mega_z") || upper.endsWith("_MEGA_Z")) display = `Mega ${baseName} Z`;
  else if (flags.isMega || lowerId.includes("-mega") || upper.endsWith("_MEGA")) display = `Mega ${baseName}`;
  else if (lowerId.includes("-primal") || upper.includes("PRIMAL")) display = `Primal ${baseName}`;
  else if (upper.includes("ALOLA")) display = `Alolan ${baseName}`;
  else if (upper.includes("GALARIAN") || upper.includes("_GALAR")) {
    display = upper.includes("ZEN") ? `Galarian ${baseName} (Zen)` : `Galarian ${baseName}`;
  } else if (upper.includes("HISUIAN") || upper.includes("_HISUI")) display = `Hisuian ${baseName}`;
  else if (upper.includes("PALDEA")) {
    if (upper.includes("COMBAT")) display = `Paldean ${baseName} (Combat)`;
    else if (upper.includes("BLAZE")) display = `Paldean ${baseName} (Blaze)`;
    else if (upper.includes("AQUA")) display = `Paldean ${baseName} (Aqua)`;
    else display = `Paldean ${baseName}`;
  } else if (upper === "MEWTWO_A") display = `Armored ${baseName}`;
  else if (upper.includes("ORIGIN")) display = `${baseName} (Origin)`;
  else if (upper.includes("ALTERED")) display = `${baseName} (Altered)`;
  else if (upper.includes("THERIAN")) display = `${baseName} (Therian)`;
  else if (upper.includes("INCARNATE")) display = `${baseName} (Incarnate)`;
  else if (upper.includes("DUSK_MANE")) display = `Dusk Mane ${baseName}`;
  else if (upper.includes("DAWN_WINGS")) display = `Dawn Wings ${baseName}`;
  else if (upper.includes("ULTRA")) display = `Ultra ${baseName}`;
  else if (upper.includes("BLACK")) display = `Black ${baseName}`;
  else if (upper.includes("WHITE") && baseName === "Kyurem") display = `White ${baseName}`;
  else if (upper.includes("CROWNED_SWORD")) display = `Crowned Sword ${baseName}`;
  else if (upper.includes("CROWNED_SHIELD")) display = `Crowned Shield ${baseName}`;
  else if (upper.includes("RAPID_STRIKE")) display = `Urshifu (Rapid Strike)`;
  else if (upper.includes("SINGLE_STRIKE")) display = `Urshifu (Single Strike)`;
  else if (upper.includes("ICE_RIDER")) display = `Ice Rider ${baseName}`;
  else if (upper.includes("SHADOW_RIDER")) display = `Shadow Rider ${baseName}`;
  else if (upper.includes("ETERNAMAX")) display = `Eternamax ${baseName}`;
  else if (upper.includes("UNBOUND")) display = `${baseName} (Unbound)`;
  else if (upper.includes("CONFINED")) display = `${baseName} (Confined)`;
  else if (upper.includes("SKY")) display = `${baseName} (Sky)`;
  else if (upper.includes("LAND")) display = `${baseName} (Land)`;
  else if (upper.includes("ATTACK")) display = `${baseName} (Attack)`;
  else if (upper.includes("DEFENSE")) display = `${baseName} (Defense)`;
  else if (upper.includes("SPEED")) display = `${baseName} (Speed)`;
  else if (upper.includes("ZEN")) display = `${baseName} (Zen)`;
  else if (upper.includes("STANDARD")) display = `${baseName} (Standard)`;
  else if (upper.includes("PIROUETTE")) display = `${baseName} (Pirouette)`;
  else if (upper.includes("ARIA")) display = `${baseName} (Aria)`;
  else if (upper.includes("RESOLUTE")) display = `${baseName} (Resolute)`;
  else if (upper.includes("ORDINARY")) display = `${baseName} (Ordinary)`;
  else if (upper.includes("BLADE")) display = `${baseName} (Blade)`;
  else if (upper.includes("SHIELD")) display = `${baseName} (Shield)`;
  else if (upper.includes("SCHOOL")) display = `${baseName} (School)`;
  else if (upper.includes("SOLO")) display = `${baseName} (Solo)`;
  else if (upper.includes("HANGRY")) display = `${baseName} (Hangry)`;
  else if (upper.includes("FULL_BELLY")) display = `${baseName} (Full Belly)`;
  else if (upper.includes("NOICE")) display = `${baseName} (Noice Face)`;
  else if (upper.includes("EISCUE_ICE")) display = `${baseName} (Ice Face)`;
  else if (upper.includes("LOW_KEY")) display = `${baseName} (Low Key)`;
  else if (upper.includes("AMPED")) display = `${baseName} (Amped)`;
  else if (upper.includes("POMPOM") || upper.includes("POM_POM")) display = `${baseName} (Pom-Pom)`;
  else if (upper.includes("PAU")) display = `${baseName} (Pa'u)`;
  else if (upper.includes("SENSU")) display = `${baseName} (Sensu)`;
  else if (upper.includes("BAILE")) display = `${baseName} (Baile)`;
  else if (upper.includes("MIDNIGHT")) display = `${baseName} (Midnight)`;
  else if (upper.includes("DUSK") && baseName === "Lycanroc") display = `${baseName} (Dusk)`;
  else if (upper.includes("MIDDAY")) display = `${baseName} (Midday)`;
  else if (upper.includes("ROTOM_HEAT")) display = `Heat ${baseName}`;
  else if (upper.includes("ROTOM_WASH")) display = `Wash ${baseName}`;
  else if (upper.includes("ROTOM_FROST")) display = `Frost ${baseName}`;
  else if (upper.includes("ROTOM_FAN")) display = `Fan ${baseName}`;
  else if (upper.includes("ROTOM_MOW")) display = `Mow ${baseName}`;
  else if (upper.includes("SUNNY")) display = `${baseName} (Sunny)`;
  else if (upper.includes("RAINY")) display = `${baseName} (Rainy)`;
  else if (upper.includes("SNOWY")) display = `${baseName} (Snowy)`;
  else if (upper.includes("OVERCAST")) display = `${baseName} (Overcast)`;
  else if (upper.includes("EAST_SEA")) display = `${baseName} (East Sea)`;
  else if (upper.includes("WEST_SEA")) display = `${baseName} (West Sea)`;
  else if (upper.includes("FEMALE")) display = `${baseName} (Female)`;
  else if (upper.includes("MALE") && baseName === "Indeedee") display = `${baseName} (Male)`;
  else if (upper.includes("COMPLETE") && baseName === "Zygarde") display = `${baseName} (Complete)`;
  else if (upper.includes("TEN_PERCENT")) display = `${baseName} (10%)`;
  else if (upper.includes("FIFTY_PERCENT")) display = `${baseName} (50%)`;
  else if (upper.includes("HERO") && baseName === "Palafin") display = `${baseName} (Hero)`;
  else if (upper.includes("ZERO") && baseName === "Palafin") display = `${baseName} (Zero)`;
  else if (upper.includes("HERO")) display = `${baseName} (Hero)`;
  else if (upper.includes("BLOODMOON")) display = `Bloodmoon ${baseName}`;
  else if (upper.includes("FAMILY_OF_THREE")) display = `${baseName} (Family of Three)`;
  else if (upper.includes("FAMILY_OF_FOUR")) display = `${baseName} (Family of Four)`;
  else if (upper.includes("DUDUNSPARCE_THREE")) display = `${baseName} (Three-Segment)`;
  else if (upper.includes("DUDUNSPARCE_TWO")) display = `${baseName} (Two-Segment)`;
  else if (upper.includes("DROOPY")) display = `${baseName} (Droopy)`;
  else if (upper.includes("STRETCHY")) display = `${baseName} (Stretchy)`;
  else if (upper.includes("CURLY")) display = `${baseName} (Curly)`;
  else if (upper.includes("BLUE") && baseName === "Squawkabilly") display = `${baseName} (Blue)`;
  else if (upper.includes("YELLOW") && baseName === "Squawkabilly") display = `${baseName} (Yellow)`;
  else if (upper.includes("WHITE") && baseName === "Squawkabilly") display = `${baseName} (White)`;
  else if (upper.includes("GREEN") && baseName === "Squawkabilly") display = `${baseName} (Green)`;
  else if (upper.includes("BLUE_STRIPED")) display = `${baseName} (Blue-Striped)`;
  else if (upper.includes("RED_STRIPED")) display = `${baseName} (Red-Striped)`;
  else if (upper.includes("WHITE_STRIPED")) display = `${baseName} (White-Striped)`;
  else if (upper.includes("SMALL") && (baseName === "Pumpkaboo" || baseName === "Gourgeist")) display = `${baseName} (Small)`;
  else if (upper.includes("LARGE") && (baseName === "Pumpkaboo" || baseName === "Gourgeist")) display = `${baseName} (Large)`;
  else if (upper.includes("SUPER") && (baseName === "Pumpkaboo" || baseName === "Gourgeist")) display = `${baseName} (Super)`;
  else if (upper.includes("AVERAGE") && (baseName === "Pumpkaboo" || baseName === "Gourgeist")) display = `${baseName} (Average)`;
  else if (upper.includes("PLANT")) display = `${baseName} (Plant)`;
  else if (upper.includes("SANDY")) display = `${baseName} (Sandy)`;
  else if (upper.includes("TRASH")) display = `${baseName} (Trash)`;
  else if (upper.includes("BURN") && baseName === "Genesect") display = `${baseName} (Burn Drive)`;
  else if (upper.includes("CHILL") && baseName === "Genesect") display = `${baseName} (Chill Drive)`;
  else if (upper.includes("DOUSE") && baseName === "Genesect") display = `${baseName} (Douse Drive)`;
  else if (upper.includes("SHOCK") && baseName === "Genesect") display = `${baseName} (Shock Drive)`;
  else if (upper.includes("MASTERPIECE") && baseName === "Sinistcha") display = `${baseName} (Masterpiece)`;
  else if (upper.includes("UNREMARKABLE") && baseName === "Sinistcha") display = `${baseName} (Unremarkable)`;
  else if (upper.includes("COIN_A1") && baseName === "Gimmighoul") display = `${baseName} (Roaming)`;
  else if (upper.includes("DISGUISED") && baseName === "Mimikyu") display = `${baseName} (Disguised)`;

  if (flags.isDynamax && !upper.includes("ETERNAMAX")) return `Dynamax ${display}`;
  if (flags.isShadow) return `Shadow ${display}`;
  return display;
}

function getGenerationFromNumber(pokedexNumber) {
  if (pokedexNumber <= 151) return 1;
  if (pokedexNumber <= 251) return 2;
  if (pokedexNumber <= 386) return 3;
  if (pokedexNumber <= 493) return 4;
  if (pokedexNumber <= 649) return 5;
  if (pokedexNumber <= 721) return 6;
  if (pokedexNumber <= 809) return 7;
  if (pokedexNumber <= 905) return 8;
  if (pokedexNumber <= 1025) return 9;
  return 9;
}

function parseMoveSettings(data, templateId) {
  const ms = data.moveSettings;
  if (!ms || ms.movementId === undefined || ms.movementId === null) return null;

  const isBreadMove = String(templateId).startsWith("VN_BM_");
  // Ignore placeholder zero-power SFX/VFX-only templates like Gulp Missile (keep Transform Fast)
  if (ms.power === undefined && ms.energyDelta === undefined && !isBreadMove && ms.movementId !== "TRANSFORM_FAST") {
    return null;
  }

  let moveId = ms.movementId;
  let numericId = null;
  if (typeof moveId === "number") {
    numericId = moveId;
    const stripped = String(templateId || "").replace(/^V\d+_MOVE_/, "");
    if (!stripped || stripped === templateId) return null;
    moveId = stripped;
  } else if (typeof templateId === "string") {
    const numMatch = templateId.match(/^V(\d+)_MOVE_/);
    if (numMatch) numericId = parseInt(numMatch[1], 10);
  }
  if (typeof moveId !== "string") return null;

  const type = normalizeType(ms.pokemonType);
  if (isBreadMove) {
    const vfx = String(ms.vfxName || "").toLowerCase();
    // Deduplicate duplicate Max Guard / Max Spirit slots (keep VN_BM_052 & VN_BM_053)
    if ((moveId === "VN_BM_054" || moveId === "VN_BM_056" || moveId === "VN_BM_058" || moveId === "VN_BM_055" || moveId === "VN_BM_057" || moveId === "VN_BM_059")) {
      return null;
    }
    const isGmaxMove = vfx.startsWith("gmax_");
    const isSupportMax = vfx === "max_shield" || vfx === "max_heal";
    const isLegendaryMax = vfx === "max_behemoth_blade" || vfx === "max_behemoth_bash" || vfx === "max_dynamax_cannon";
    const maxPowers = isSupportMax
      ? { 1: 0, 2: 0, 3: 0 }
      : (isGmaxMove || isLegendaryMax)
        ? { 1: 350, 2: 400, 3: 450 }
        : { 1: 250, 2: 300, 3: 350 };
    const cleanName = GMAX_MOVE_NAME_FIXES[vfx] || formatName(vfx);
    const durationMs = ms.durationMs ?? 2500;
    return {
      id: moveId,
      name: cleanName,
      vfxName: vfx,
      type,
      power: maxPowers[1],
      maxPowers,
      energyDelta: 0,
      durationMs,
      damageWindowStartMs: ms.damageWindowStartMs ?? 2000,
      damageWindowEndMs: ms.damageWindowEndMs ?? 3400,
      chargeBars: 1,
      dps: calculateDPS(maxPowers[1], durationMs),
      eps: 0,
      dpe: 0,
      moveType: "charged",
      isElite: false,
      isLegacy: false,
      isSpecial: isGmaxMove || isLegendaryMax,
      isMaxMove: true,
      isGmaxMove: isGmaxMove,
      learnMethods: isGmaxMove ? ["Gigantamax"] : ["Dynamax"],
    };
  }

  let power = ms.power ?? 0;
  let energyDelta = ms.energyDelta ?? 0;
  const durationMs = ms.durationMs ?? 1000;
  // Live PoGO balance override for Psycho Boost (Deoxys signature move)
  if (moveId === "PSYCHO_BOOST") {
    power = 130;
    energyDelta = -33;
  }
  const isFast = moveId.endsWith("_FAST") || (energyDelta >= 0 && !isBreadMove);
  const name = formatName(moveId.replace("_FAST", "").replace("_CHARGED", ""));
  
  // Elite TM status is per-Pokemon (Game Master eliteQuickMoves / eliteCinematicMoves),
  // captured on each Pokemon entry as eliteFastMoveIds / eliteChargedMoveIds. It is NOT
  // an intrinsic property of a move, so never derive it from move stats here. Doing so
  // wrongly flags regular TM moves like Moonblast (power 130) and Close Combat (power 105)
  // as Elite just because they are high-power charged moves.
  const isElite = false;
  const isLegacy = moveId.includes("LEGACY") || 
                   moveId.includes("_SHADOW") || 
                   moveId.includes("_PURIFIED") ||
                   (durationMs === 0 && power === 0);
  const isSpecial = moveId.includes("DRAGON_ASCENT") || 
                    moveId.includes("FRENZY_PLANT") ||
                    moveId.includes("BLAST_BURN") ||
                    moveId.includes("HYDRO_CANNON") ||
                    moveId.includes("DYNAMAX_CANNON") ||
                    moveId.includes("BEHEMOTH_") ||
                    moveId.includes("SECRET_SWORD") ||
                    moveId.includes("SUNSTEEL_") ||
                    moveId.includes("MOONGEIST_") ||
                    moveId.includes("FREEZE_SHOCK") ||
                    moveId.includes("ICE_BURN");
  
  const chargeBars = getChargeBars(energyDelta);
  const dps = calculateDPS(power, durationMs);
  const eps = calculateEPS(energyDelta, durationMs);
  const dpe = calculateDPE(power, energyDelta);

  const globalMethods = GLOBAL_MOVE_LEARN_METHODS[moveId] || [];
  const learnMethods = globalMethods.length > 0 ? globalMethods : ["TM"];

  return { 
    id: moveId, 
    numericId,
    name, 
    type, 
    power, 
    energyDelta, 
    durationMs, 
    damageWindowStartMs: ms.damageWindowStartMs ?? 0, 
    damageWindowEndMs: ms.damageWindowEndMs ?? durationMs, 
    chargeBars,
    dps,
    eps,
    dpe,
    moveType: isFast ? "fast" : "charged", 
    isElite: isElite || false,
    isLegacy: isLegacy || false,
    isSpecial: isSpecial || false,
    learnMethods
  };
}

// -----------------------------------------------------------------------
// Official Artwork Mapping System
// -----------------------------------------------------------------------
const POKEAPI_BASE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";
const POKEAPI_HOME_FEMALE_URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/female";

const FEMALE_HOME_ARTWORK = new Set([
  "592:frillish_female",
  "593:jellicent_female",
  "668:pyroar_female",
]);

// Explicit mappings for all regional variants, Megas, Primals, Gigantamax, and battle forms
const EXPLICIT_ARTWORK_MAP = new Map([
  // === Alolan Forms ===
  ["19:rattata_alola", 10091],
  ["20:raticate_alola", 10092],
  ["26:raichu_alola", 10100],
  ["27:sandshrew_alola", 10101],
  ["28:sandslash_alola", 10102],
  ["37:vulpix_alola", 10103],
  ["38:ninetales_alola", 10104],
  ["50:diglett_alola", 10105],
  ["51:dugtrio_alola", 10106],
  ["52:meowth_alola", 10107],
  ["53:persian_alola", 10108],
  ["74:geodude_alola", 10109],
  ["75:graveler_alola", 10110],
  ["76:golem_alola", 10111],
  ["88:grimer_alola", 10112],
  ["89:muk_alola", 10113],
  ["103:exeggutor_alola", 10114],
  ["105:marowak_alola", 10115],

  // === Galarian Forms ===
  ["52:meowth_galarian", 10161],
  ["77:ponyta_galarian", 10162],
  ["78:rapidash_galarian", 10163],
  ["79:slowpoke_galarian", 10164],
  ["80:slowbro_galarian", 10165],
  ["83:farfetchd_galarian", 10166],
  ["110:weezing_galarian", 10167],
  ["122:mr_mime_galarian", 10168],
  ["144:articuno_galarian", 10169],
  ["145:zapdos_galarian", 10170],
  ["146:moltres_galarian", 10171],
  ["199:slowking_galarian", 10172],
  ["222:corsola_galarian", 10173],
  ["263:zigzagoon_galarian", 10174],
  ["264:linoone_galarian", 10175],
  ["554:darumaka_galarian", 10176],
  ["555:darmanitan_galarian_standard", 10177],
  ["555:darmanitan_galarian_zen", 10178],
  ["562:yamask_galarian", 10179],
  ["618:stunfisk_galarian", 10180],

  // === Hisuian Forms ===
  ["58:growlithe_hisuian", 10229],
  ["59:arcanine_hisuian", 10230],
  ["100:voltorb_hisuian", 10231],
  ["101:electrode_hisuian", 10232],
  ["157:typhlosion_hisuian", 10233],
  ["211:qwilfish_hisuian", 10234],
  ["215:sneasel_hisuian", 10235],
  ["503:samurott_hisuian", 10236],
  ["549:lilligant_hisuian", 10237],
  ["570:zorua_hisuian", 10238],
  ["571:zoroark_hisuian", 10239],
  ["628:braviary_hisuian", 10240],
  ["705:sliggoo_hisuian", 10241],
  ["706:goodra_hisuian", 10242],
  ["713:avalugg_hisuian", 10243],
  ["724:decidueye_hisuian", 10244],

  // === Paldean Forms ===
  ["128:tauros_paldea_combat", 10250],
  ["128:tauros_paldea_combat_breed", 10250],
  ["128:tauros_paldea_blaze", 10251],
  ["128:tauros_paldea_blaze_breed", 10251],
  ["128:tauros_paldea_aqua", 10252],
  ["128:tauros_paldea_aqua_breed", 10252],
  ["194:wooper_paldea", 10253],

  // === Alternate & Battle Formes (using true National Dex numbers!) ===
  ["351:castform_sunny", 10013],
  ["351:castform_rainy", 10014],
  ["351:castform_snowy", 10015],
  ["386:deoxys_attack", 10001],
  ["386:deoxys_defense", 10002],
  ["386:deoxys_speed", 10003],
  ["413:wormadam_sandy", 10004],
  ["413:wormadam_trash", 10005],
  ["479:rotom_heat", 10008],
  ["479:rotom_wash", 10009],
  ["479:rotom_frost", 10010],
  ["479:rotom_fan", 10011],
  ["479:rotom_mow", 10012],
  ["483:dialga_origin", 10245],
  ["484:palkia_origin", 10246],
  ["487:giratina_origin", 10007],
  ["492:shaymin_sky", 10006],
  ["550:basculin_blue_striped", 10016],
  ["550:basculin_white_striped", 10247],
  ["555:darmanitan_zen", 10017],
  ["641:tornadus_therian", 10019],
  ["642:thundurus_therian", 10020],
  ["645:landorus_therian", 10021],
  ["646:kyurem_black", 10022],
  ["646:kyurem_white", 10023],
  ["647:keldeo_resolute", 10024],
  ["648:meloetta_pirouette", 10018],
  ["678:meowstic_female", 10025],
  ["681:aegislash_blade", 10026],
  ["710:pumpkaboo_small", 10027],
  ["710:pumpkaboo_large", 10028],
  ["710:pumpkaboo_super", 10029],
  ["711:gourgeist_small", 10030],
  ["711:gourgeist_large", 10031],
  ["711:gourgeist_super", 10032],
  ["718:zygarde_ten_percent", 10181],
  ["718:zygarde_complete_ten_percent", 10181],
  ["718:zygarde_10", 10181],
  ["718:zygarde_complete", 10120],
  ["720:hoopa_unbound", 10086],
  ["741:oricorio_pompom", 10123],
  ["741:oricorio_pom_pom", 10123],
  ["741:oricorio_pau", 10124],
  ["741:oricorio_sensu", 10125],
  ["744:rockruff_dusk", 10151],
  ["745:lycanroc_midnight", 10126],
  ["745:lycanroc_dusk", 10152],
  ["746:wishiwashi_school", 10127],
  ["800:necrozma_dusk_mane", 10155],
  ["800:necrozma_dawn_wings", 10156],
  ["800:necrozma_ultra", 10157],
  ["845:cramorant_gulping", 10182],
  ["845:cramorant_gorging", 10183],
  ["849:toxtricity_low_key", 10184],
  ["875:eiscue_noice", 10185],
  ["876:indeedee_female", 10186],
  ["877:morpeko_hangry", 10187],
  ["888:zacian_crowned_sword", 10188],
  ["889:zamazenta_crowned_shield", 10189],
  ["890:eternatus_eternamax", 10190],
  ["892:urshifu_rapid_strike", 10191],
  ["898:calyrex_ice_rider", 10193],
  ["898:calyrex_shadow_rider", 10194],
  ["901:ursaluna_bloodmoon", 10272],
  ["905:enamorus_therian", 10249],
  ["916:oinkologne_female", 10254],
  ["925:maushold_family_of_three", 10257],
  ["931:squawkabilly_blue", 10260],
  ["931:squawkabilly_yellow", 10261],
  ["931:squawkabilly_white", 10262],
  ["964:palafin_hero", 10256],
  ["978:tatsugiri_droopy", 10258],
  ["978:tatsugiri_stretchy", 10259],
  ["982:dudunsparce_three", 10255],
  ["982:dudunsparce_three_segment", 10255],
  ["999:gimmighoul_coin_a1", 10263],

  // === Mega Evolutions & Primals ===
  ["3:venusaur_mega", 10033],
  ["6:charizard_mega_x", 10034],
  ["6:charizard_mega_y", 10035],
  ["9:blastoise_mega", 10036],
  ["15:beedrill_mega", 10090],
  ["18:pidgeot_mega", 10073],
  ["26:raichu_mega_x", 10304],
  ["26:raichu_mega_y", 10305],
  ["65:alakazam_mega", 10037],
  ["71:victreebel_mega", 10279],
  ["80:slowbro_mega", 10071],
  ["94:gengar_mega", 10038],
  ["115:kangaskhan_mega", 10039],
  ["121:starmie_mega", 10280],
  ["127:pinsir_mega", 10040],
  ["130:gyarados_mega", 10041],
  ["142:aerodactyl_mega", 10042],
  ["149:dragonite_mega", 10281],
  ["150:mewtwo_mega_x", 10043],
  ["150:mewtwo_mega_y", 10044],
  ["181:ampharos_mega", 10045],
  ["208:steelix_mega", 10072],
  ["212:scizor_mega", 10046],
  ["214:heracross_mega", 10047],
  ["227:skarmory_mega", 10284],
  ["229:houndoom_mega", 10048],
  ["248:tyranitar_mega", 10049],
  ["254:sceptile_mega", 10065],
  ["257:blaziken_mega", 10050],
  ["260:swampert_mega", 10064],
  ["282:gardevoir_mega", 10051],
  ["302:sableye_mega", 10066],
  ["303:mawile_mega", 10052],
  ["306:aggron_mega", 10053],
  ["308:medicham_mega", 10054],
  ["310:manectric_mega", 10055],
  ["319:sharpedo_mega", 10070],
  ["323:camerupt_mega", 10087],
  ["334:altaria_mega", 10067],
  ["354:banette_mega", 10056],
  ["359:absol_mega", 10057],
  ["362:glalie_mega", 10074],
  ["373:salamence_mega", 10089],
  ["376:metagross_mega", 10076],
  ["380:latias_mega", 10062],
  ["381:latios_mega", 10063],
  ["382:kyogre_primal", 10077],
  ["383:groudon_primal", 10078],
  ["384:rayquaza_mega", 10079],
  ["428:lopunny_mega", 10088],
  ["445:garchomp_mega", 10058],
  ["448:lucario_mega", 10059],
  ["460:abomasnow_mega", 10060],
  ["475:gallade_mega", 10068],
  ["478:froslass_mega", 10285],
  ["531:audino_mega", 10069],
  ["652:chesnaught_mega", 10292],
  ["655:delphox_mega", 10293],
  ["658:greninja_mega", 10294],
  ["687:malamar_mega", 10297],
  ["719:diancie_mega", 10075],
  ["870:falinks_mega", 10303],
]);

let _pokeFormsList = null;
function getPokeFormsList() {
  if (_pokeFormsList) return _pokeFormsList;
  if (existsSync(POKE_FORMS_PATH)) {
    try {
      _pokeFormsList = JSON.parse(readFileSync(POKE_FORMS_PATH, "utf-8"));
    } catch {
      _pokeFormsList = [];
    }
  } else {
    _pokeFormsList = [];
  }
  return _pokeFormsList;
}

let _pokeCsvVariants = null;
function getPokeCsvVariants() {
  if (_pokeCsvVariants) return _pokeCsvVariants;
  const csvPath = join(OUTPUT_DIR, "pokeapi-pokemon.csv");
  _pokeCsvVariants = [];
  if (existsSync(csvPath)) {
    const lines = readFileSync(csvPath, "utf-8").split("\n").slice(1);
    for (const line of lines) {
      if (!line.trim()) continue;
      const parts = line.split(",");
      if (parts.length < 3) continue;
      const id = Number(parts[0]);
      const identifier = parts[1].trim().toLowerCase();
      const speciesId = Number(parts[2]);
      if (id >= 10000 && !Number.isNaN(speciesId)) {
        _pokeCsvVariants.push({ id, identifier, speciesId });
      }
    }
  }
  return _pokeCsvVariants;
}

function getArtworkUrl(pokedexNumber, form, pokemonId) {
  if (!form || form === "NORMAL" || form.endsWith("_NORMAL")) {
    return `${POKEAPI_BASE_URL}/${pokedexNumber}.png`;
  }

  const f = form.toLowerCase();
  const pid = (pokemonId || "").toLowerCase();

  // 0. Female-only regional/gender home sprites without official-artwork variant IDs
  const femaleKey = `${pokedexNumber}:${f}`;
  if (FEMALE_HOME_ARTWORK.has(femaleKey)) {
    return `${POKEAPI_HOME_FEMALE_URL}/${pokedexNumber}.png`;
  }

  // 1. Direct explicit map check
  const exactKey = `${pokedexNumber}:${f}`;
  if (EXPLICIT_ARTWORK_MAP.has(exactKey)) {
    return `${POKEAPI_BASE_URL}/${EXPLICIT_ARTWORK_MAP.get(exactKey)}.png`;
  }

  // Also check without species prefix (e.g. "charizard_mega_x" vs "mega_x")
  if (pid && f.startsWith(pid + "_")) {
    const strippedKey = `${pokedexNumber}:${f.substring(pid.length + 1)}`;
    if (EXPLICIT_ARTWORK_MAP.has(strippedKey)) {
      return `${POKEAPI_BASE_URL}/${EXPLICIT_ARTWORK_MAP.get(strippedKey)}.png`;
    }
  }

  // 2. Dynamic lookup from PokeAPI CSV (includes all Gigantamax 10195..10228 & Z-A Megas 10278..10326) and forms list
  const csvCandidates = getPokeCsvVariants().filter(v => v.speciesId === pokedexNumber);
  const jsonCandidates = getPokeFormsList()
    .filter(pf => parseInt(pf.speciesId, 10) === pokedexNumber)
    .map(pf => ({ id: Number(pf.id), identifier: String(pf.identifier || "").toLowerCase(), speciesId: pokedexNumber }));

  const seenIds = new Set();
  const candidates = [];
  for (const c of [...csvCandidates, ...jsonCandidates]) {
    if (!c.id || seenIds.has(c.id)) continue;
    // Skip broken Koraidon/Miraidon ride-build / Pikachu cap / Totem placeholders
    if (/-totem$|-cap$|-starter$|-(limited|sprinting|swimming|gliding)-build$|-(low-power|drive|aquatic|glide)-mode$/.test(c.identifier)) continue;
    seenIds.add(c.id);
    candidates.push(c);
  }

  // 2a. Gigantamax matching
  if (f.includes("gigantamax") || f.endsWith("_gmax") || f === "gmax") {
    for (const c of candidates) {
      if (!c.identifier.endsWith("-gmax")) continue;
      if (f.includes("low_key") && !c.identifier.includes("low-key")) continue;
      if (f.includes("amped") && !c.identifier.includes("amped")) continue;
      if (f.includes("single_strike") && !c.identifier.includes("single-strike")) continue;
      if (f.includes("rapid_strike") && !c.identifier.includes("rapid-strike")) continue;
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
  }

  for (const c of candidates) {
    const ident = c.identifier;
    if (ident.endsWith("-gmax")) continue;
    if ((f.includes("alola") || f.includes("alolan")) && ident.includes("alola")) {
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if ((f.includes("galar") || f.includes("galarian")) && ident.includes("galar")) {
      if (f.includes("zen") && !ident.includes("zen")) continue;
      if (f.includes("standard") && !ident.includes("standard")) continue;
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if ((f.includes("hisui") || f.includes("hisuian")) && ident.includes("hisui")) {
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if (f.includes("paldea") && ident.includes("paldea")) {
      if (f.includes("combat") && !ident.includes("combat")) continue;
      if (f.includes("blaze") && !ident.includes("blaze")) continue;
      if (f.includes("aqua") && !ident.includes("aqua")) continue;
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if (f.includes("mega") || f.includes("primal")) {
      if (f.includes("_x") && ident.includes("-mega-x")) return `${POKEAPI_BASE_URL}/${c.id}.png`;
      if (f.includes("_y") && ident.includes("-mega-y")) return `${POKEAPI_BASE_URL}/${c.id}.png`;
      if (f.includes("_z") && ident.includes("-mega-z")) return `${POKEAPI_BASE_URL}/${c.id}.png`;
      if (f.includes("primal") && ident.includes("primal")) return `${POKEAPI_BASE_URL}/${c.id}.png`;
      if (ident.endsWith("-mega") && !f.includes("_x") && !f.includes("_y") && !f.includes("_z")) {
        return `${POKEAPI_BASE_URL}/${c.id}.png`;
      }
    }
    if (f.includes("origin") && ident.includes("origin")) {
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if (f.includes("therian") && ident.includes("therian")) {
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
    if (f.includes("bloodmoon") && ident.includes("bloodmoon")) {
      return `${POKEAPI_BASE_URL}/${c.id}.png`;
    }
  }

  // 3. Fallback to base official artwork (canonical form in PokeAPI uses base dex ID)
  return `${POKEAPI_BASE_URL}/${pokedexNumber}.png`;
}

function extractFormFromTemplate(templateId, pokemonId) {
  if (pokemonId) {
    const prefix = `POKEMON_${pokemonId}_`;
    const idx = templateId.indexOf(prefix);
    if (idx !== -1) {
      return templateId.substring(idx + prefix.length);
    }
    if (templateId.endsWith(`POKEMON_${pokemonId}`)) {
      return "NORMAL";
    }
  }
  const match = templateId.match(/POKEMON_[^_]+_(.+)$/);
  if (match) return match[1];
  return "NORMAL";
}

function parsePokemonSettings(data, nationalDexMap, existing, templateId, numericMoveIdToString) {
  const ps = data.pokemonSettings;
  if (!ps || !ps.stats || !ps.stats.baseAttack) return null;
  
  const pokemonId = ps.pokemonId;
  let form = ps.form ?? "NORMAL";
  if (!form || form === "NORMAL" || form === "undefined") {
    form = extractFormFromTemplate(templateId, pokemonId);
  }
  
  const formUpper = form.toUpperCase();
  const templateUpper = templateId.toUpperCase();

  // Exclude costume forms and internal transformation placeholders (use token boundaries so _HATTERENE/_HATENNA aren't skipped!)
  const costumePattern = /_20(19|20|21|22|23|24|25|26)|_COSTUME|_ANNIVERSARY|(?:_HAT$|_HAT_)|(?:_CAP$|_CAP_)|_FALL_|_WINTER_|_SPRING_|_SUMMER_|_GOFEST|_GOTOUR|_WCS|_TSHIRT|_FLYING_|_VS_|_HORIZONS|_KARIYUSHI|_JEJU|_KURTA|_DIWALI|_COPY_|_FOSSIL_|_PXP_|_VISOR_|_SWIM_|_WILDAREA_|_ANTIQUE|_PHONY|_ARTISAN|_COUNTERFEIT|_BUSTED|_DOCTOR|_POP_STAR|_ROCK_STAR|_LIBRE|_PH_D|_PARTNER|_ORIGINAL_CAP|_HOENN_CAP|_SINNOH_CAP|_UNOVA_CAP|_KALOS_CAP|_ALOLA_CAP|_GALAR_CAP|_HOME_REVERSION|_PURIFIED$/;
  if (costumePattern.test(formUpper) || costumePattern.test(templateUpper)) {
    return existing;
  }
  
  const isVariant = form !== "NORMAL" && !form.endsWith("_NORMAL") && !form.endsWith("_PURIFIED");
  if (isVariant && existing) return existing;

  const resolveMoveId = (m) => {
    if (typeof m === "number") return numericMoveIdToString.get(m) || String(m);
    return String(m);
  };
  
  const types = [normalizeType(ps.type)];
  if (ps.type2) types.push(normalizeType(ps.type2));
  const fastMoves = (ps.quickMoves ?? []).map(resolveMoveId);
  const chargedMoves = (ps.cinematicMoves ?? []).map(resolveMoveId);
  const eliteFastMoves = (ps.eliteQuickMoves ?? []).map(resolveMoveId);
  const eliteChargedMoves = (ps.eliteCinematicMoves ?? []).map(resolveMoveId);
  
  let pokedexNumber = nationalDexMap[pokemonId] || nationalDexMap[pokemonId.replace(/_/g, "")] || 0;
  const generation = getGenerationFromNumber(pokedexNumber);
  const baseAttack = ps.stats.baseAttack;
  const baseDefense = ps.stats.baseDefense;
  const baseStamina = ps.stats.baseStamina;
  const maxCP = Math.floor((baseAttack + 15) * Math.sqrt(baseDefense + 15) * Math.sqrt(baseStamina + 15) * 0.84029999 * 0.84029999 / 10);
  
  const formSuffix = formUpper.startsWith(pokemonId + "_") ? formUpper.slice(pokemonId.length + 1) : formUpper;
  const isShadow = formSuffix === "SHADOW" || formSuffix.endsWith("_SHADOW") || templateUpper.endsWith("_SHADOW");
  const isMega = /(?:^|_)MEGA(?:$|_[XYZ]$|_EVOLUTION)/.test(formSuffix) || /_TEMP_EVOLUTION_MEGA/.test(templateUpper);
  const isGigantamax = formUpper.includes("GIGANTAMAX") || templateUpper.includes("GIGANTAMAX") || formUpper.endsWith("_GMAX");
  const isDynamax = formUpper.includes("DYNAMAX") || templateUpper.includes("DYNAMAX") || formUpper.includes("ETERNAMAX") || isGigantamax;
  
  const isMegaFinal = isMega;
  const isDynamaxFinal = isDynamax || isGigantamax;

  const id = form === "NORMAL" || form.endsWith("_NORMAL") ? pokemonId.toLowerCase() : `${pokemonId.toLowerCase()}-${form.toLowerCase()}`;
  const baseName = formatName(pokemonId);
  const name = formatVariantDisplayName(baseName, form, id, {
    isMega: isMegaFinal,
    isShadow,
    isDynamax: isDynamaxFinal,
    isGigantamax,
  });
  const customSpriteUrl = getArtworkUrl(pokedexNumber, form, pokemonId);

  return { 
    id, 
    pokedexNumber, 
    name,
    baseName,
    form, 
    generation, 
    types, 
    baseAttack, 
    baseDefense, 
    baseStamina, 
    height: ps.pokedexHeightM ?? 0, 
    weight: ps.pokedexWeightKg ?? 0, 
    buddyDistanceKm: ps.kmBuddyDistance ?? 3, 
    candyToEvolve: ps.candyToEvolve, 
    evolutionIds: (ps.evolutionIds ?? []).map(e => nationalDexMap[e] || nationalDexMap[e.replace(/_/g, "")] || 0).filter(Boolean), 
    familyId: ps.familyId, 
    shinyAvailable: true, 
    customSpriteUrl,
    fastMoveIds: fastMoves, 
    chargedMoveIds: chargedMoves, 
    eliteFastMoveIds: eliteFastMoves, 
    eliteChargedMoveIds: eliteChargedMoves, 
    releaseStatus: "released",
    releaseDate: undefined,
    isShadowEligible: !!ps.shadow, 
    isMegaEligible: isMegaFinal || !!(ps.tempEvoOverrides && ps.tempEvoOverrides.length > 0), 
    isDynamaxEligible: isDynamaxFinal, 
    isShadow: isShadow, 
    isMega: isMegaFinal, 
    isDynamax: isDynamaxFinal, 
    isGigantamax: isGigantamax,
    maxCP,
    maxCPLevel51: Math.floor((baseAttack + 15) * Math.sqrt(baseDefense + 15) * Math.sqrt(baseStamina + 15) * 0.84570001 * 0.84570001 / 10),
    moveAcquisition: (() => {
      const acq = MOVE_ACQUISITION[pokemonId];
      if (!acq) return null;
      return {
        fastMoves: acq.fastMoves || null,
        chargedMoves: acq.chargedMoves || null,
        legacyMoves: acq.legacyMoves || [],
        eventOnlyMoves: acq.eventOnlyMoves || []
      };
    })(),
    typeMatchups: computeTypeMatchups(types)
  };
}

if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
if (!existsSync(PUBLIC_DIR)) mkdirSync(PUBLIC_DIR, { recursive: true });

async function main() {
  console.log("Loading GameMaster...");
  const raw = readFileSync(GM_PATH, "utf-8");
  const gm = JSON.parse(raw);

  const nationalDexMap = loadNationalDexMap();

  const pokemonMap = new Map();
  const movesMap = new Map();
  const numericMoveIdToString = new Map();
  const vfxToMaxMove = new Map();
  const seenPokemonKeys = new Set();
  const breadMappingsByType = new Map();
  const breadEligibleForms = new Set(); // "SPECIES::FORM_OR_BASE"
  const breadEligibleSpecies = new Set();

  // Pass 1: Collect ALL moves (regular + Max/G-Max VN_BM_*) and Dynamax/G-Max metadata
  for (const entry of gm) {
    if ((entry.templateId.startsWith("V") && entry.templateId.includes("_MOVE_")) || entry.templateId.startsWith("VN_BM_")) {
      const m = parseMoveSettings(entry.data, entry.templateId);
      if (m) {
        if (m.numericId !== null && m.numericId !== undefined) {
          numericMoveIdToString.set(m.numericId, m.id);
        }
        if (m.isMaxMove && m.vfxName) {
          vfxToMaxMove.set(m.vfxName, m);
        }
        delete m.numericId;
        delete m.vfxName;
        movesMap.set(m.id, m);
      }
    }
    if (entry.templateId === "BREAD_MOVE_MAPPING_SETTINGS") {
      for (const mp of entry.data?.breadMoveMappings?.mappings || []) {
        breadMappingsByType.set(normalizeType(mp.type), mp.move);
      }
    }
    if (entry.data?.pokemonExtendedSettings?.breadOverrides) {
      const ext = entry.data.pokemonExtendedSettings;
      const uid = String(ext.uniqueId || "").toUpperCase();
      const form = ext.form ? String(ext.form).toUpperCase() : "";
      const tplUp = entry.templateId.toUpperCase();
      const isCostume = /_20(19|20|21|22|23|24|25|26)|_COSTUME|_ANNIVERSARY|_HAT|_CAP|_FALL_|_WINTER_|_SPRING_|_SUMMER_|_GOFEST|_GOTOUR|_WCS|_TSHIRT|_FLYING_|_VS_|_HORIZONS|_KARIYUSHI|_JEJU|_KURTA|_DIWALI|_COPY_|_FOSSIL_|_PXP_|_VISOR_|_SWIM_|_WILDAREA_|_PH_D|_LIBRE|_ROCK_STAR|_POP_STAR|_DOCTOR/.test(form || tplUp);
      if (!isCostume && uid) {
        breadEligibleSpecies.add(uid);
        breadEligibleForms.add(`${uid}::${form || "BASE"}`);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Custom Moves Override (Day-Zero Moves)
  // -----------------------------------------------------------------------
  const CUSTOM_MOVES_PATH = join(process.cwd(), "src", "data", "custom-moves.json");
  let customMovesData = null;
  if (existsSync(CUSTOM_MOVES_PATH)) {
    try {
      customMovesData = JSON.parse(readFileSync(CUSTOM_MOVES_PATH, "utf8"));
      console.log(`Loaded custom moves override: ${customMovesData.moves?.length ?? 0} moves, ${customMovesData.pokemonOverrides?.length ?? 0} pokemon overrides`);
    } catch {
      customMovesData = null;
      console.warn("Failed to parse custom-moves.json, skipping custom moves override");
    }
  }

  // Merge custom moves into movesMap (custom moves take precedence)
  if (customMovesData?.moves) {
    for (const cm of customMovesData.moves) {
      const moveObj = {
        id: cm.id,
        name: cm.name,
        type: cm.type,
        power: cm.power ?? 0,
        energyDelta: cm.energyDelta ?? 0,
        durationMs: cm.durationMs ?? 1000,
        damageWindowStartMs: cm.damageWindowStartMs ?? 0,
        damageWindowEndMs: cm.damageWindowEndMs ?? cm.durationMs ?? 1000,
        chargeBars: cm.chargeBars ?? 1,
        dps: calculateDPS(cm.power ?? 0, cm.durationMs ?? 1000),
        eps: calculateEPS(cm.energyDelta ?? 0, cm.durationMs ?? 1000),
        dpe: calculateDPE(cm.power ?? 0, cm.energyDelta ?? 0),
        moveType: cm.moveType ?? "charged",
        isElite: cm.isElite ?? false,
        isLegacy: cm.isLegacy ?? false,
        isSpecial: cm.isSpecial ?? false,
        learnMethods: cm.learnMethods ?? ["Custom"],
        specialCondition: cm.specialCondition ?? undefined,
      };
      movesMap.set(cm.id, moveObj);
      console.log(`  Custom move added: ${cm.id} (${cm.name})`);
    }
  }

  // Purely cosmetic patterns to avoid duplicate stat rows
  const cosmeticPatternForms = [
    "SPINDA_", "VIVILLON_", "SCATTERBUG_", "SPEWPA_", "FLABEBE_",
    "FLOETTE_", "FLORGES_", "ALCREMIE_", "UNOWN_", "MINIOR_",
    "FURFROU_", "DEERLING_", "SAWSBUCK_"
  ];
  const shadowSuffix = /_S$/;

  // Pass 2: Parse Pokémon entries
  for (const entry of gm) {
    if (entry.templateId.startsWith("V") && entry.templateId.includes("_POKEMON_")) {
      const templateUpper = entry.templateId.toUpperCase();
      
      // Skip purely cosmetic sub-patterns
      const isCosmeticPattern = cosmeticPatternForms.some(
        (pf) => templateUpper.includes(pf) && !templateUpper.endsWith("_NORMAL")
      );
      if (isCosmeticPattern) continue;

      const p = parsePokemonSettings(entry.data, nationalDexMap, null, entry.templateId, numericMoveIdToString);
      if (p && p.pokedexNumber > 0) {
        // Skip shadow suffix clone templates (LATIAS_S, etc.)
        if (shadowSuffix.test(p.form) && !p.form.endsWith("_NORMAL")) continue;
        
        // Dedup by pokedexNumber + form - keep each variant as separate entry
        const dedupKey = `${p.pokedexNumber}-${p.form}`;
        if (seenPokemonKeys.has(dedupKey)) continue;
        seenPokemonKeys.add(dedupKey);
        pokemonMap.set(p.id, p);
      }
    }
  }

  // Deduplicate GM placeholder "NORMAL" rows when a named form with identical stats exists
  // (e.g. V0487_POKEMON_GIRATINA placeholder vs GIRATINA_ALTERED, LANDORUS vs LANDORUS_INCARNATE, etc.)
  const namedByDex = new Map();
  for (const p of pokemonMap.values()) {
    if (p.form !== "NORMAL" && !p.form.endsWith("_NORMAL") && !p.isMega && !p.isShadow) {
      if (!namedByDex.has(p.pokedexNumber)) namedByDex.set(p.pokedexNumber, []);
      namedByDex.get(p.pokedexNumber).push(p);
    }
  }
  for (const [id, p] of Array.from(pokemonMap.entries())) {
    if (p.form === "NORMAL" && !p.isMega && !p.isShadow) {
      const named = namedByDex.get(p.pokedexNumber) || [];
      const matchingNamed = named.find(n =>
        n.baseAttack === p.baseAttack &&
        n.baseDefense === p.baseDefense &&
        n.baseStamina === p.baseStamina
      );
      if (matchingNamed) {
        if (p.isShadowEligible) matchingNamed.isShadowEligible = true;
        if (p.isMegaEligible) matchingNamed.isMegaEligible = true;
        pokemonMap.delete(id);
      }
    }
  }
  // Drop Zygarde internal transformation duplicates
  pokemonMap.delete("zygarde-zygarde_complete_fifty_percent");
  pokemonMap.delete("zygarde-zygarde_complete_ten_percent");

  // 2. Extract Mega Evolutions and Primals from tempEvoOverrides
  for (const entry of gm) {
    if (entry.templateId.startsWith("V") && entry.templateId.includes("_POKEMON_")) {
      const ps = entry.data?.pokemonSettings;
      if (!ps || !ps.tempEvoOverrides) continue;
      
      const pokemonId = ps.pokemonId;
      const pokedexNumber = nationalDexMap[pokemonId] || nationalDexMap[pokemonId.replace(/_/g, "")] || 0;
      if (pokedexNumber === 0) continue;

      const resolveMoveId = (m) => (typeof m === "number" ? (numericMoveIdToString.get(m) || String(m)) : String(m));

      for (const te of ps.tempEvoOverrides) {
        if (!te.tempEvoId) continue;
        const evoSuffix = te.tempEvoId.replace("TEMP_EVOLUTION_", ""); // "MEGA", "MEGA_X", "MEGA_Y", "PRIMAL"
        const formName = `${pokemonId}_${evoSuffix}`;
        const formId = `${pokemonId.toLowerCase()}-${evoSuffix.toLowerCase()}`;
        const dedupKey = `${pokedexNumber}-${formName}`;
        if (seenPokemonKeys.has(dedupKey)) continue;
        seenPokemonKeys.add(dedupKey);

        const types = [normalizeType(te.typeOverride1 || ps.type)];
        if (te.typeOverride2 || (te.typeOverride1 ? null : ps.type2)) {
          types.push(normalizeType(te.typeOverride2 || (te.typeOverride1 ? null : ps.type2)));
        }
        const baseAttack = te.stats?.baseAttack || ps.stats.baseAttack;
        const baseDefense = te.stats?.baseDefense || ps.stats.baseDefense;
        const baseStamina = te.stats?.baseStamina || ps.stats.baseStamina;
        const maxCP = Math.floor((baseAttack + 15) * Math.sqrt(baseDefense + 15) * Math.sqrt(baseStamina + 15) * 0.84029999 * 0.84029999 / 10);
        const maxCPLevel51 = Math.floor((baseAttack + 15) * Math.sqrt(baseDefense + 15) * Math.sqrt(baseStamina + 15) * 0.84570001 * 0.84570001 / 10);
        const isMega = evoSuffix.includes("MEGA");
        const baseName = formatName(pokemonId);
        const displayName = formatVariantDisplayName(baseName, formName, formId, { isMega });
        const customSpriteUrl = getArtworkUrl(pokedexNumber, formName, pokemonId);

        pokemonMap.set(formId, {
          id: formId,
          pokedexNumber,
          name: displayName,
          baseName,
          form: formName,
          generation: getGenerationFromNumber(pokedexNumber),
          types,
          baseAttack,
          baseDefense,
          baseStamina,
          height: te.averageHeightM ?? ps.pokedexHeightM ?? 0,
          weight: te.averageWeightKg ?? ps.pokedexWeightKg ?? 0,
          buddyDistanceKm: ps.kmBuddyDistance ?? 3,
          candyToEvolve: undefined,
          evolutionIds: [],
          familyId: ps.familyId,
          shinyAvailable: true,
          customSpriteUrl,
          fastMoveIds: (ps.quickMoves ?? []).map(resolveMoveId),
          chargedMoveIds: (ps.cinematicMoves ?? []).map(resolveMoveId),
          eliteFastMoveIds: (ps.eliteQuickMoves ?? []).map(resolveMoveId),
          eliteChargedMoveIds: (ps.eliteCinematicMoves ?? []).map(resolveMoveId),
          releaseStatus: "released",
          releaseDate: undefined,
          isShadowEligible: false,
          isMegaEligible: isMega || evoSuffix === "PRIMAL",
          isDynamaxEligible: false,
          isShadow: false,
          isMega: isMega,
          isDynamax: false,
          isGigantamax: false,
          maxCP,
          maxCPLevel51,
          moveAcquisition: (() => {
            const acq = MOVE_ACQUISITION[pokemonId];
            if (!acq) return null;
            return {
              fastMoves: acq.fastMoves || null,
              chargedMoves: acq.chargedMoves || null,
              legacyMoves: acq.legacyMoves || [],
              eventOnlyMoves: acq.eventOnlyMoves || []
            };
          })(),
          typeMatchups: computeTypeMatchups(types)
        });
      }
    }
  }

  // 2a. Auto-ingest post-GM Megas discovered from GameInfo, LeekDuck & PvPoke
  // (src/data/gameinfo-megas.json), with static fallback entries below.
  const GI_MEGAS_PATH = join(process.cwd(), "src", "data", "gameinfo-megas.json");
  let autoIngestedMegas = [];
  if (existsSync(GI_MEGAS_PATH)) {
    try {
      const parsedGiMegas = JSON.parse(readFileSync(GI_MEGAS_PATH, "utf8"));
      if (Array.isArray(parsedGiMegas?.megas)) {
        autoIngestedMegas = parsedGiMegas.megas;
        for (const am of autoIngestedMegas) {
          if (am?.pokedexNumber && am?.slug && am?.formSuffix && Number.isFinite(am?.artworkId)) {
            const artKey = `${am.pokedexNumber}:${am.slug.replace(/-/g, "_")}_${am.formSuffix.toLowerCase()}`;
            if (!EXPLICIT_ARTWORK_MAP.has(artKey)) {
              EXPLICIT_ARTWORK_MAP.set(artKey, am.artworkId);
            }
          }
        }
        console.log(`Loaded ${autoIngestedMegas.length} auto-ingested post-GM Mega(s) from gameinfo-megas.json`);
      }
    } catch (err) {
      console.warn("Could not parse gameinfo-megas.json:", err instanceof Error ? err.message : String(err));
    }
  }

  // Fallback static list (only used if absent from both GAME_MASTER.json and gameinfo-megas.json)
  const POST_GM_RELEASED_MEGAS = [
    {
      pokemonId: "CHANDELURE",
      baseId: "chandelure",
      pokedexNumber: 609,
      formSuffix: "MEGA",
      types: ["ghost", "fire"],
      baseAttack: 335,
      baseDefense: 227,
      baseStamina: 155,
      height: 1.0,
      weight: 34.3,
    },
    {
      pokemonId: "STARAPTOR",
      baseId: "staraptor",
      pokedexNumber: 398,
      formSuffix: "MEGA",
      types: ["fighting", "flying"],
      baseAttack: 278,
      baseDefense: 207,
      baseStamina: 198,
      height: 1.2,
      weight: 24.9,
    },
    {
      pokemonId: "CLEFABLE",
      baseId: "clefable",
      pokedexNumber: 36,
      formSuffix: "MEGA",
      types: ["fairy", "flying"],
      baseAttack: 253,
      baseDefense: 205,
      baseStamina: 216,
      height: 1.7,
      weight: 42.3,
      // Custom moves for Mega Clefable (just released, not yet in Game Master)
      customFastMoveIds: ["CHARGE_BEAM_FAST", "CHARM_FAST", "FAIRY_WIND_FAST", "POUND_FAST", "ZEN_HEADBUTT_FAST"],
      customChargedMoveIds: ["DAZZLING_GLEAM", "DRAINING_KISS", "METEOR_MASH", "MOONBLAST", "MOONBLAST_PLUS", "PSYCHIC", "SWIFT"],
      customEliteFastMoveIds: ["POUND_FAST"],
      customSpecialMoveIds: ["MOONBLAST_PLUS"],
      customPlusMove: {
        moveId: "MOONBLAST_PLUS",
        name: "Moonblast +",
        type: "fairy",
        basePower: 160,
        combatPower: 160,
        energyDelta: -100,
        durationMs: 4000,
        damageWindowStartMs: 2300,
        damageWindowEndMs: 3800,
        baseMoveName: "Moonblast",
        baseMovePower: 160,
        adventureEffect: "Mega Evolution exclusive. Scales in power from 160 to 208 across Mega Levels 1–4.",
        raidEffect: "Massive Fairy-type burst making Mega Clefable a premier Fairy attacker",
        powersByLevel: { 1: 160, 2: 176, 3: 192, 4: 208 },
        specialCondition: {
          badge: "Plus Move (+)",
          condition: "Mega Evolution exclusive. Scales in power from 160 to 208 across Mega Levels 1–4.",
          isAdventureEffect: true
        }
      }
    },
    {
      pokemonId: "FROSLASS",
      baseId: "froslass",
      pokedexNumber: 478,
      formSuffix: "MEGA",
      types: ["ice", "ghost"],
      baseAttack: 289,
      baseDefense: 194,
      baseStamina: 172,
      height: 2.6,
      weight: 29.6,
      customFastMoveIds: ["POWDER_SNOW_FAST", "HEX_FAST"],
      customChargedMoveIds: ["AVALANCHE", "CRUNCH", "SHADOW_BALL", "TRIPLE_AXEL", "WEATHER_BALL_PLUS"],
      customSpecialMoveIds: ["WEATHER_BALL_PLUS"],
      customPlusMove: {
        moveId: "WEATHER_BALL_PLUS",
        name: "Weather Ball +",
        type: "ice",
        basePower: 125,
        combatPower: 50,
        energyDelta: -100,
        durationMs: 1500,
        damageWindowStartMs: 1250,
        damageWindowEndMs: 1500,
        baseMoveName: "Weather Ball",
        baseMovePower: 55,
        adventureEffect: "Mega Evolution exclusive. Scales in power from 125 to 162.5 across Mega Levels 1–4.",
        raidEffect: "Super Mega Raid Ice-type Plus Move (125 to 162.5 power).",
        powersByLevel: { 1: 125, 2: 137.5, 3: 150, 4: 162.5 },
        specialCondition: {
          badge: "Plus Move (+)",
          condition: "Mega Evolution exclusive. Scales in power from 125 to 162.5 across Mega Levels 1–4.",
          isAdventureEffect: true
        }
      }
    },
  ];
  const mergedPostGmMegas = [
    ...autoIngestedMegas.map((am) => ({
      pokemonId: am.pokemonId,
      baseId: am.baseId,
      pokedexNumber: am.pokedexNumber,
      formSuffix: am.formSuffix,
      types: am.types,
      baseAttack: am.baseAttack,
      baseDefense: am.baseDefense,
      baseStamina: am.baseStamina,
      height: am.height || 0,
      weight: am.weight || 0,
      customFastMoveIds: Array.isArray(am.fastMoveIds) && am.fastMoveIds.length > 0 ? am.fastMoveIds : undefined,
      // Exclude raw *_PLUS IDs so plusMovesCatalog / syncMegaPlusMovesFromGameInfo attach the single canonical ID.
      customChargedMoveIds: Array.isArray(am.chargedMoveIds) && am.chargedMoveIds.length > 0
        ? am.chargedMoveIds.filter((id) => !id.endsWith("_PLUS"))
        : undefined,
    })),
    ...POST_GM_RELEASED_MEGAS,
  ];

  for (const rm of mergedPostGmMegas) {
    const formName = `${rm.pokemonId}_${rm.formSuffix}`;
    const formId = `${rm.pokemonId.toLowerCase()}-${rm.formSuffix.toLowerCase()}`;
    if (pokemonMap.has(formId)) continue;
    const baseEntry = pokemonMap.get(rm.baseId);
    if (!baseEntry) continue;
    baseEntry.isMegaEligible = true;
    const baseName = formatName(rm.pokemonId);
    const displayName = formatVariantDisplayName(baseName, formName, formId, { isMega: true });
    const maxCP = Math.floor((rm.baseAttack + 15) * Math.sqrt(rm.baseDefense + 15) * Math.sqrt(rm.baseStamina + 15) * 0.84029999 * 0.84029999 / 10);
    const maxCPLevel51 = Math.floor((rm.baseAttack + 15) * Math.sqrt(rm.baseDefense + 15) * Math.sqrt(rm.baseStamina + 15) * 0.84570001 * 0.84570001 / 10);
    pokemonMap.set(formId, {
      id: formId,
      pokedexNumber: rm.pokedexNumber,
      name: displayName,
      baseName,
      form: formName,
      generation: getGenerationFromNumber(rm.pokedexNumber),
      types: rm.types,
      baseAttack: rm.baseAttack,
      baseDefense: rm.baseDefense,
      baseStamina: rm.baseStamina,
      height: rm.height,
      weight: rm.weight,
      buddyDistanceKm: baseEntry.buddyDistanceKm ?? 3,
      candyToEvolve: undefined,
      evolutionIds: [],
      familyId: baseEntry.familyId,
      shinyAvailable: true,
      customSpriteUrl: getArtworkUrl(rm.pokedexNumber, formName, rm.pokemonId),
      fastMoveIds: [...(baseEntry.fastMoveIds || [])],
      chargedMoveIds: [...(baseEntry.chargedMoveIds || [])],
      eliteFastMoveIds: [...(baseEntry.eliteFastMoveIds || [])],
      eliteChargedMoveIds: [...(baseEntry.eliteChargedMoveIds || [])],
      // Apply custom moves for post-GM Megas not yet in Game Master
      ...(rm.customFastMoveIds ? { fastMoveIds: [...rm.customFastMoveIds] } : {}),
      ...(rm.customChargedMoveIds ? { chargedMoveIds: [...rm.customChargedMoveIds] } : {}),
      ...(rm.customEliteFastMoveIds ? { eliteFastMoveIds: [...rm.customEliteFastMoveIds] } : {}),
      ...(rm.customEliteChargedMoveIds ? { eliteChargedMoveIds: [...rm.customEliteChargedMoveIds] } : {}),
      // Add specialMoveIds and megaData for post-GM Megas with Plus Moves
      ...(rm.customSpecialMoveIds ? { specialMoveIds: [...rm.customSpecialMoveIds] } : {}),
      ...(rm.customPlusMove ? {
        megaData: {
          hasSuperMax: true,
          maxMegaLevel: 4,
          levels: getMegaLevels(false),
          plusMove: rm.customPlusMove,
        }
      } : {}),
      releaseStatus: "released",
      releaseDate: undefined,
      isShadowEligible: false,
      isMegaEligible: true,
      isDynamaxEligible: false,
      isShadow: false,
      isMega: true,
      isDynamax: false,
      isGigantamax: false,
      maxCP,
      maxCPLevel51,
      moveAcquisition: baseEntry.moveAcquisition || null,
      typeMatchups: computeTypeMatchups(rm.types),
    });
  }

  // -----------------------------------------------------------------------
  // Inject missing unreleased National Dex species without V*_POKEMON_* base stats in GameMaster
  const MISSING_UNRELEASED_SPECIES = [
    {
      id: "basculegion",
      pokedexNumber: 902,
      name: "Basculegion (Male)",
      baseName: "Basculegion",
      form: "BASCULEGION_MALE",
      types: ["water", "ghost"],
      baseAttack: 217,
      baseDefense: 144,
      baseStamina: 260,
      height: 3.0,
      weight: 110.0,
      artworkDex: 902,
    },
    {
      id: "basculegion-female",
      pokedexNumber: 902,
      name: "Basculegion (Female)",
      baseName: "Basculegion",
      form: "BASCULEGION_FEMALE",
      types: ["water", "ghost"],
      baseAttack: 199,
      baseDefense: 144,
      baseStamina: 260,
      height: 3.0,
      weight: 110.0,
      artworkDex: 10248,
    },
  ];
  for (const ms of MISSING_UNRELEASED_SPECIES) {
    if (pokemonMap.has(ms.id)) continue;
    const maxCP = Math.floor((ms.baseAttack + 15) * Math.sqrt(ms.baseDefense + 15) * Math.sqrt(ms.baseStamina + 15) * 0.84029999 * 0.84029999 / 10);
    const maxCPLevel51 = Math.floor((ms.baseAttack + 15) * Math.sqrt(ms.baseDefense + 15) * Math.sqrt(ms.baseStamina + 15) * 0.84570001 * 0.84570001 / 10);
    pokemonMap.set(ms.id, {
      id: ms.id,
      pokedexNumber: ms.pokedexNumber,
      name: ms.name,
      baseName: ms.baseName,
      form: ms.form,
      generation: getGenerationFromNumber(ms.pokedexNumber),
      types: ms.types,
      baseAttack: ms.baseAttack,
      baseDefense: ms.baseDefense,
      baseStamina: ms.baseStamina,
      height: ms.height,
      weight: ms.weight,
      buddyDistanceKm: 3,
      candyToEvolve: undefined,
      evolutionIds: [],
      familyId: "FAMILY_BASCULIN",
      shinyAvailable: false,
      customSpriteUrl: `${POKEAPI_BASE_URL}/${ms.artworkDex}.png`,
      fastMoveIds: [],
      chargedMoveIds: [],
      eliteFastMoveIds: [],
      eliteChargedMoveIds: [],
      releaseStatus: "unreleased",
      releaseDate: undefined,
      isShadowEligible: false,
      isMegaEligible: false,
      isDynamaxEligible: false,
      isShadow: false,
      isMega: false,
      isDynamax: false,
      isGigantamax: false,
      maxCP,
      maxCPLevel51,
      moveAcquisition: null,
      typeMatchups: computeTypeMatchups(ms.types),
    });
  }

  // Apply Custom Pokemon Overrides (from custom-moves.json)
  // -----------------------------------------------------------------------
  if (customMovesData?.pokemonOverrides) {
    for (const override of customMovesData.pokemonOverrides) {
      const pokeIdUpper = override.pokemonId?.toUpperCase() ?? "";
      const formUpper = override.form?.toUpperCase() ?? "";

      // Find matching pokemon in the map
      const matches = [];
      for (const [id, p] of pokemonMap.entries()) {
        const idUpper = id.toUpperCase();
        const pokeMatch = idUpper.includes(pokeIdUpper) || pokeIdUpper.includes(idUpper.split("-")[0] ?? "");
        const formMatch = !formUpper || p.form.toUpperCase().includes(formUpper) || p.form.toUpperCase() === formUpper;
        if (pokeMatch && formMatch) matches.push(p);
      }

      for (const p of matches) {
        if (override.chargedMoveIds) {
          for (const mv of override.chargedMoveIds) {
            if (!p.chargedMoveIds.includes(mv)) p.chargedMoveIds.push(mv);
          }
        }
        if (override.fastMoveIds) {
          p.eliteFastMoveIds = [...new Set([...(p.eliteFastMoveIds ?? []), ...override.fastMoveIds])];
          for (const mv of override.fastMoveIds) {
            if (!p.fastMoveIds.includes(mv)) p.fastMoveIds.push(mv);
          }
        }
        if (override.specialMoveIds) {
          if (!p.specialMoveIds) p.specialMoveIds = [];
          for (const mv of override.specialMoveIds) {
            if (!p.specialMoveIds.includes(mv)) p.specialMoveIds.push(mv);
            if (!p.chargedMoveIds.includes(mv) && !mv.endsWith("_FAST")) p.chargedMoveIds.push(mv);
            if (!p.fastMoveIds.includes(mv) && mv.endsWith("_FAST")) p.fastMoveIds.push(mv);
          }
        }
        if (override.customPlusMove && p.isMega) {
          if (!p.megaData) p.megaData = {};
          p.megaData.hasSuperMax = true;
          p.megaData.maxMegaLevel = 4;
          // The Mega Level perks are required by the UI. Custom overrides create
          // a partial megaData object, so make sure the levels array is present.
          if (!p.megaData.levels || p.megaData.levels.length === 0) {
            const isLegendaryOverride = [150, 380, 381, 382, 383, 384, 719].includes(p.pokedexNumber);
            p.megaData.levels = getMegaLevels(isLegendaryOverride);
          }
          p.megaData.plusMove = override.customPlusMove;
          if (!p.specialMoveIds) p.specialMoveIds = [];
          if (!p.specialMoveIds.includes(override.customPlusMove.moveId)) p.specialMoveIds.push(override.customPlusMove.moveId);
          if (!p.chargedMoveIds.includes(override.customPlusMove.moveId)) p.chargedMoveIds.push(override.customPlusMove.moveId);
        }
        console.log(`  Custom override applied: ${p.id} (${p.name})`);
      }

      if (matches.length === 0) {
        console.warn(`  Custom override not found for: ${override.pokemonId}${override.form ? " (" + override.form + ")" : ""}`);
      }
    }
  }

  const liveMoveSources = loadLiveMoveSources(process.cwd());
  const moveCalcHelpers = { getChargeBars, calculateDPS, calculateEPS, calculateDPE };
  syncBaseMovesFromGameInfo({ movesMap, sources: liveMoveSources, helpers: moveCalcHelpers });

  // Sort: by pokedexNumber first, base forms first, then variants
  const pokemon = Array.from(pokemonMap.values()).sort((a, b) => {
    if (a.pokedexNumber !== b.pokedexNumber) return a.pokedexNumber - b.pokedexNumber;
    const aNormal = a.form === "NORMAL" || a.form.endsWith("_NORMAL");
    const bNormal = b.form === "NORMAL" || b.form.endsWith("_NORMAL");
    if (aNormal && !bNormal) return -1;
    if (!aNormal && bNormal) return 1;
    return a.id.localeCompare(b.id);
  });
  const moves = Array.from(movesMap.values());

  // Integrate PoGoAPI move data for elite moves
  const POGO_PATH = join(OUTPUT_DIR, "pogo-moves.json");
  let pogoData = null;
  if (existsSync(POGO_PATH)) {
    pogoData = JSON.parse(readFileSync(POGO_PATH, "utf-8"));
  }

  const moveNameToId = {};
  for (const m of moves) {
    moveNameToId[m.name] = m.id;
  }

  function mapMoveName(name) {
    if (moveNameToId[name]) return moveNameToId[name];
    if (moveNameToId[name + "_FAST"]) return moveNameToId[name + "_FAST"];
    if (moveNameToId[name + "_CHARGED"]) return moveNameToId[name + "_CHARGED"];
    return null;
  }

  function normalizeOurForm(form) {
    if (!form || form === "NORMAL" || form.endsWith("_NORMAL")) return "Normal";
    const upper = form.toUpperCase();
    if (upper.includes("ALOLA")) return "Alola";
    if (upper.includes("GALARIAN") || upper.endsWith("_GALAR")) {
      if (upper.includes("ZEN")) return "Galarian_zen";
      return "Galarian";
    }
    if (upper.includes("HISUIAN") || upper.endsWith("_HISUI")) return "Hisuian";
    if (upper.includes("PALDEA")) return "Paldea";
    if (upper === "MEWTWO_A") return "A";
    const parts = upper.split("_");
    if (parts.length > 1) {
      const suffix = parts[parts.length - 1];
      const formMap = {
        "X": "X",
        "Y": "Y",
        "ORIGIN": "Origin",
        "ALTERED": "Altered",
        "THERIAN": "Therian",
        "INCARNATE": "Incarnate",
        "SHADOW": "Shadow",
        "UNBOUND": "Unbound",
        "CONFINED": "Confined",
        "RESOLUTE": "Resolute",
        "ORDINARY": "Ordinary",
        "ARIA": "Aria",
        "PIROUETTE": "Pirouette",
        "SKY": "Sky",
        "LAND": "Land",
        "BLACK": "Black",
        "WHITE": "White",
        "ATTACK": "Attack",
        "DEFENSE": "Defense",
        "SPEED": "Speed",
      };
      return formMap[suffix] || suffix;
    }
    return "Normal";
  }

  function formsMatch(poGoForm, ourForm) {
    const normalizedOur = normalizeOurForm(ourForm).toLowerCase();
    if (!poGoForm) return normalizedOur === "normal";
    const pForm = poGoForm.toLowerCase();
    if (pForm === normalizedOur) return true;
    if ((pForm === "alola" || pForm === "alolan") && (normalizedOur === "alola" || normalizedOur === "alolan")) return true;
    if ((pForm === "galarian" || pForm === "galar") && (normalizedOur === "galarian" || normalizedOur === "galar")) return true;
    if ((pForm === "hisuian" || pForm === "hisui") && (normalizedOur === "hisuian" || normalizedOur === "hisui")) return true;
    if ((pForm === "paldea" || pForm === "paldean") && (normalizedOur === "paldea" || normalizedOur === "paldean")) return true;
    return false;
  }

  // Merge PoGoAPI elite moves into Pokemon entries (skip shadow/mega/dynamax clones here; they inherit cleanly)
  for (const p of pokemon) {
    if (!pogoData || p.isMega || p.isShadow || p.isDynamax) continue;
    const matchName = (p.baseName || p.name).toLowerCase();
    const pogoEntry = pogoData.find(po =>
      po.pokemon_name?.toLowerCase() === matchName &&
      formsMatch(po.form, p.form)
    );
    if (!pogoEntry) continue;

    const pogoEliteFast = (pogoEntry.elite_fast_moves || []).map(m => mapMoveName(m)).filter(Boolean);
    const existingEliteFast = new Set(p.eliteFastMoveIds || []);
    for (const id of pogoEliteFast) {
      if (!existingEliteFast.has(id)) {
        existingEliteFast.add(id);
        p.eliteFastMoveIds.push(id);
      }
    }

    const pogoEliteCharged = (pogoEntry.elite_charged_moves || []).map(m => mapMoveName(m)).filter(Boolean);
    const existingEliteCharged = new Set(p.eliteChargedMoveIds || []);
    for (const id of pogoEliteCharged) {
      if (!existingEliteCharged.has(id)) {
        existingEliteCharged.add(id);
        p.eliteChargedMoveIds.push(id);
      }
    }

    const pogoFast = (pogoEntry.fast_moves || []).map(m => mapMoveName(m)).filter(Boolean);
    const existingFast = new Set(p.fastMoveIds || []);
    for (const id of pogoFast) {
      if (!existingFast.has(id)) {
        existingFast.add(id);
        p.fastMoveIds.push(id);
      }
    }

    const pogoCharged = (pogoEntry.charged_moves || []).map(m => mapMoveName(m)).filter(Boolean);
    const existingCharged = new Set(p.chargedMoveIds || []);
    for (const id of pogoCharged) {
      if (!existingCharged.has(id)) {
        existingCharged.add(id);
        p.chargedMoveIds.push(id);
      }
    }
  }

  // Manual elite & post-GM move overrides
  const MANUAL_ELITE_OVERRIDES = {
    mewtwo: { eliteFast: ["COUNTER_FAST"], eliteCharged: [] },
    ninetales: { eliteCharged: ["ENERGY_BALL"] },
    "ninetales-ninetales_alola": { eliteCharged: ["CHILLING_WATER"] },
    flareon: { eliteCharged: ["SUPER_POWER"] },
    florges: { eliteCharged: ["CHILLING_WATER"] },
    toucannon: { eliteCharged: ["BEAK_BLAST"] },
    tapu_koko: { eliteCharged: ["NATURES_MADNESS"] },
    tapu_lele: { eliteCharged: ["NATURES_MADNESS"] },
    tapu_bulu: { eliteCharged: ["NATURES_MADNESS"] },
    tapu_fini: { eliteCharged: ["NATURES_MADNESS"] },
    blacephalon: { eliteCharged: ["MIND_BLOWN"] },
    rillaboom: { eliteCharged: ["FRENZY_PLANT"] },
    cinderace: { eliteCharged: ["BLAST_BURN"] },
    inteleon: { eliteCharged: ["HYDRO_CANNON"] },
    obstagoon: { eliteCharged: ["OBSTRUCT"] },
    tinkaton: { eliteCharged: ["GIGATON_HAMMER"] },
    baxcalibur: { eliteCharged: ["GLAIVE_RUSH"] },
  };
  for (const [pokemonId, overrides] of Object.entries(MANUAL_ELITE_OVERRIDES)) {
    const p = pokemon.find(x => x.id === pokemonId);
    if (!p) continue;
    if (overrides.eliteFast) {
      const existing = new Set(p.eliteFastMoveIds || []);
      for (const id of overrides.eliteFast) {
        if (movesMap.has(id) && !existing.has(id)) {
          existing.add(id);
          p.eliteFastMoveIds.push(id);
        }
      }
    }
    if (overrides.eliteCharged) {
      const existing = new Set(p.eliteChargedMoveIds || []);
      for (const id of overrides.eliteCharged) {
        if (movesMap.has(id) && !existing.has(id)) {
          existing.add(id);
          p.eliteChargedMoveIds.push(id);
        }
      }
    }
  }

  // Apply post-GM live learnsets from GameInfo & PvPoke BEFORE Mega and Dynamax inheritance
  syncRegularLearnsets({ pokemon, moves, movesMap, sources: liveMoveSources });

  // Ensure Mega forms inherit full movepools (including elite moves like Blast Burn) from base form
  for (const p of pokemon) {
    if (p.isMega) {
      const basePokemon = pokemon.find(x => x.pokedexNumber === p.pokedexNumber && !x.isMega && !x.isShadow);
      if (basePokemon) {
        const fastSet = new Set(p.fastMoveIds || []);
        (basePokemon.fastMoveIds || []).forEach(m => fastSet.add(m));
        p.fastMoveIds = Array.from(fastSet);

        const chargedSet = new Set(p.chargedMoveIds || []);
        (basePokemon.chargedMoveIds || []).forEach(m => chargedSet.add(m));
        p.chargedMoveIds = Array.from(chargedSet);

        const eliteFastSet = new Set(p.eliteFastMoveIds || []);
        (basePokemon.eliteFastMoveIds || []).forEach(m => eliteFastSet.add(m));
        p.eliteFastMoveIds = Array.from(eliteFastSet);

        const eliteChargedSet = new Set(p.eliteChargedMoveIds || []);
        (basePokemon.eliteChargedMoveIds || []).forEach(m => eliteChargedSet.add(m));
        p.eliteChargedMoveIds = Array.from(eliteChargedSet);
      }
    }
  }

  // Special condition / Signature / Adventure effect moves
  const SPECIAL_CONDITION_MOVES = {
    "DRAGON_ASCENT": {
      name: "Dragon Ascent",
      badge: "Meteorite",
      condition: "Requires Meteorite to teach; enables Mega Evolution.",
      isAdventureEffect: false,
      pokemon: ["rayquaza", "rayquaza-mega"]
    },
    "ROAR_OF_TIME": {
      name: "Roar of Time",
      badge: "Adventure Effect",
      condition: "Pauses Incense, Daily Incense, Star Piece, Lucky Egg timers (5,000 Stardust + 5 Candy / 6 min). Event exclusive.",
      isAdventureEffect: true,
      pokemon: ["dialga-dialga_origin"]
    },
    "SPACIAL_REND": {
      name: "Spacial Rend",
      badge: "Adventure Effect",
      condition: "Expands wild Pokémon spawn/visible range from 40m to 90m (5,000 Stardust + 5 Candy / 10 min). Event exclusive.",
      isAdventureEffect: true,
      pokemon: ["palkia-palkia_origin"]
    },
    "SUNSTEEL_STRIKE": {
      name: "Sunsteel Strike",
      badge: "Solar Fusion",
      condition: "Solar Fusion exclusive: Necrozma fused with Solgaleo using 1,000 Solar Fusion Energy.",
      isAdventureEffect: true,
      pokemon: ["necrozma-necrozma_dusk_mane"]
    },
    "MOONGEIST_BEAM": {
      name: "Moongeist Beam",
      badge: "Lunar Fusion",
      condition: "Lunar Fusion exclusive: Necrozma fused with Lunala using 1,000 Lunar Fusion Energy.",
      isAdventureEffect: true,
      pokemon: ["necrozma-necrozma_dawn_wings"]
    },
    "FREEZE_SHOCK": {
      name: "Freeze Shock",
      badge: "DNA Fusion",
      condition: "DNA Splicer fusion exclusive: Kyurem fused with Zekrom.",
      isAdventureEffect: true,
      pokemon: ["kyurem-kyurem_black"]
    },
    "ICE_BURN": {
      name: "Ice Burn",
      badge: "DNA Fusion",
      condition: "DNA Splicer fusion exclusive: Kyurem fused with Reshiram.",
      isAdventureEffect: true,
      pokemon: ["kyurem-kyurem_white"]
    },
    "BEHEMOTH_BLADE": {
      name: "Behemoth Blade",
      badge: "Crowned Sword",
      condition: "Zacian (Crowned Sword) signature move. Also unusable as an Elite TM move on Hero of Many Battles.",
      isAdventureEffect: true,
      pokemon: ["zacian-zacian_crowned_sword"]
    },
    "BEHEMOTH_BASH": {
      name: "Behemoth Bash",
      badge: "Crowned Shield",
      condition: "Zamazenta (Crowned Shield) signature move.",
      isAdventureEffect: true,
      pokemon: ["zamazenta-zamazenta_crowned_shield"]
    },
    "DYNAMAX_CANNON": {
      name: "Dynamax Cannon",
      badge: "Adventure Effect",
      condition: "Eternatus signature move; also boosts Max Battle Max Move level by +1 via Adventure Effect.",
      isAdventureEffect: true,
      pokemon: ["eternatus", "eternatus-eternatus_eternamax"]
    },
    "SECRET_SWORD": {
      name: "Secret Sword",
      badge: "Signature Move",
      condition: "Keldeo signature Fighting-type move.",
      isAdventureEffect: false,
      pokemon: ["keldeo-keldeo_ordinary", "keldeo-keldeo_resolute"]
    },
    "CRUSH_GRIP": {
      name: "Crush Grip",
      badge: "Signature Move",
      condition: "Regigigas signature move.",
      isAdventureEffect: false,
      pokemon: ["regigigas"]
    },
    "MAGMA_STORM": {
      name: "Magma Storm",
      badge: "Signature Move",
      condition: "Heatran signature Fire-type move.",
      isAdventureEffect: false,
      pokemon: ["heatran"]
    },
    "MIND_BLOWN": {
      name: "Mind Blown",
      badge: "Signature Move",
      condition: "Blacephalon signature Fire-type charged move (New Year's 2026 / Elite TM).",
      isAdventureEffect: false,
      pokemon: ["blacephalon"]
    },
    "NATURES_MADNESS": {
      name: "Nature's Madness",
      badge: "Signature Move",
      condition: "Guardian Deity (Tapu Koko/Lele/Bulu/Fini) signature Fairy-type move.",
      isAdventureEffect: false,
      pokemon: ["tapu_koko", "tapu_lele", "tapu_bulu", "tapu_fini"]
    },
    "GLAIVE_RUSH": {
      name: "Glaive Rush",
      badge: "Signature Move",
      condition: "Baxcalibur signature Dragon-type move.",
      isAdventureEffect: false,
      pokemon: ["baxcalibur"]
    },
    "GIGATON_HAMMER": {
      name: "Gigaton Hammer",
      badge: "Signature Move",
      condition: "Tinkaton signature Steel-type move.",
      isAdventureEffect: false,
      pokemon: ["tinkaton"]
    },
    "SACRED_FIRE_PLUS": {
      name: "Sacred Fire+",
      badge: "Apex Shadow",
      condition: "Apex Shadow Ho-Oh exclusive (Masterwork Research). 135 Power.",
      isAdventureEffect: false,
      shadowOnly: true,
      pokemon: ["ho_oh-apex_shadow"]
    },
    "SACRED_FIRE_PLUS_PLUS": {
      name: "Sacred Fire++",
      badge: "Apex Purified",
      condition: "Apex Purified Ho-Oh exclusive. 155 Power.",
      isAdventureEffect: false,
      excludeShadowInherit: true,
      pokemon: ["ho_oh-apex_purified"]
    },
    "AEROBLAST_PLUS": {
      name: "Aeroblast+",
      badge: "Apex Shadow",
      condition: "Apex Shadow Lugia exclusive (Masterwork Research). 200 Power.",
      isAdventureEffect: false,
      shadowOnly: true,
      pokemon: ["lugia-apex_shadow"]
    },
    "AEROBLAST_PLUS_PLUS": {
      name: "Aeroblast++",
      badge: "Apex Purified",
      condition: "Apex Purified Lugia exclusive. 225 Power.",
      isAdventureEffect: false,
      excludeShadowInherit: true,
      pokemon: ["lugia-apex_purified"]
    },
    "PRECIPICE_BLADES": {
      name: "Precipice Blades",
      badge: "Signature Move",
      condition: "Groudon / Primal Groudon signature move. Raid event / Elite TM.",
      isAdventureEffect: false,
      pokemon: ["groudon", "groudon-primal"]
    },
    "ORIGIN_PULSE": {
      name: "Origin Pulse",
      badge: "Signature Move",
      condition: "Kyogre / Primal Kyogre signature move. Raid event / Elite TM.",
      isAdventureEffect: false,
      pokemon: ["kyogre", "kyogre-primal"]
    },
    "DARK_VOID": {
      name: "Dark Void",
      badge: "Signature Move",
      condition: "Darkrai signature move. Raid event exclusive.",
      isAdventureEffect: false,
      pokemon: ["darkrai"]
    },
    "SEED_FLARE": {
      name: "Seed Flare",
      badge: "Signature Move",
      condition: "Shaymin signature move. Special Research exclusive.",
      isAdventureEffect: false,
      pokemon: ["shaymin-shaymin_land", "shaymin-shaymin_sky"]
    },
    "SHADOW_FORCE": {
      name: "Shadow Force",
      badge: "Signature Move",
      condition: "Giratina (Altered & Origin) signature move. Raid event / Elite TM.",
      isAdventureEffect: false,
      pokemon: ["giratina-giratina_altered", "giratina-giratina_origin"]
    },
    "OBLIVION_WING": {
      name: "Oblivion Wing",
      badge: "Signature Move",
      condition: "Yveltal signature move. Raid event / Elite TM.",
      isAdventureEffect: false,
      pokemon: ["yveltal"]
    },
    "GEOMANCY_FAST": {
      name: "Geomancy",
      badge: "Signature Move",
      condition: "Xerneas signature fast move. Raid event / Elite TM.",
      isAdventureEffect: false,
      pokemon: ["xerneas"]
    }
  };

  // Tag moves with specialCondition
  for (const m of moves) {
    if (SPECIAL_CONDITION_MOVES[m.id]) {
      m.specialCondition = {
        badge: SPECIAL_CONDITION_MOVES[m.id].badge,
        condition: SPECIAL_CONDITION_MOVES[m.id].condition,
        isAdventureEffect: SPECIAL_CONDITION_MOVES[m.id].isAdventureEffect
      };
    }
  }

  // Attach non-shadowOnly special condition moves before shadow generation
  for (const [moveId, spec] of Object.entries(SPECIAL_CONDITION_MOVES)) {
    if (spec.shadowOnly || !movesMap.has(moveId)) continue;
    for (const targetId of spec.pokemon) {
      const p = pokemon.find(x => x.id === targetId);
      if (!p) continue;
      if (!p.specialMoveIds) p.specialMoveIds = [];
      if (!p.specialMoveIds.includes(moveId)) p.specialMoveIds.push(moveId);
      if (moveId.endsWith("_FAST")) {
        if (!p.fastMoveIds.includes(moveId)) p.fastMoveIds.push(moveId);
      } else {
        if (!p.chargedMoveIds.includes(moveId)) p.chargedMoveIds.push(moveId);
      }
    }
  }

  // 2b. Extract Shadow Forms for all Shadow-eligible Pokemon (base + regional forms + canonical base formes)
  const NON_SHADOW_BATTLE_FORMS = /MEWTWO_A|ORIGIN$|THERIAN$|BLACK$|WHITE$|DUSK_MANE$|DAWN_WINGS$|ULTRA$|_ZEN$|BLADE$|_SKY$|UNBOUND$|PIROUETTE$|RESOLUTE$|CROWNED_|ICE_RIDER$|SHADOW_RIDER$|HERO$/;
  const shadowPokemon = [];
  for (const p of pokemon) {
    if (!p.isShadowEligible || p.isMega || p.isShadow || p.isDynamax) continue;
    const fUpper = (p.form || "").toUpperCase();
    if (NON_SHADOW_BATTLE_FORMS.test(fUpper)) continue;
    if ((p.pokedexNumber === 710 || p.pokedexNumber === 711) && !fUpper.includes("AVERAGE")) continue;

    const shadowId = `${p.id}-shadow`;
    if (pokemon.some(x => x.id === shadowId) || shadowPokemon.some(x => x.id === shadowId)) continue;

    const shadowForm = p.form.endsWith("_NORMAL")
      ? p.form.replace("_NORMAL", "_SHADOW")
      : `${p.form}_SHADOW`;

    const excludedForShadow = new Set(
      Object.entries(SPECIAL_CONDITION_MOVES)
        .filter(([, s]) => s.excludeShadowInherit)
        .map(([k]) => k)
    );

    const shadowEntry = {
      ...p,
      id: shadowId,
      name: `Shadow ${p.name}`,
      baseName: p.baseName,
      form: shadowForm,
      isShadow: true,
      isShadowEligible: true,
      isMega: false,
      isMegaEligible: false,
      isDynamax: false,
      isDynamaxEligible: false,
      isGigantamax: false,
      isGigantamaxEligible: false,
      // FRUSTRATION is always a default charged move for shadows; omit Apex Purified ++ moves
      chargedMoveIds: ["FRUSTRATION", ...p.chargedMoveIds.filter(m => m !== "FRUSTRATION" && !excludedForShadow.has(m))],
      eliteChargedMoveIds: p.eliteChargedMoveIds.filter(m => !excludedForShadow.has(m)),
      eliteFastMoveIds: [...p.eliteFastMoveIds],
      fastMoveIds: [...p.fastMoveIds],
      specialMoveIds: (p.specialMoveIds || []).filter(m => !excludedForShadow.has(m)),
      customSpriteUrl: p.customSpriteUrl,
    };
    shadowPokemon.push(shadowEntry);
  }
  pokemon.push(...shadowPokemon);
  console.log(`Generated ${shadowPokemon.length} Shadow Pokémon forms.`);

  // Attach shadowOnly signature moves (e.g. Apex Shadow Sacred Fire+ / Aeroblast+) after shadow generation
  for (const [moveId, spec] of Object.entries(SPECIAL_CONDITION_MOVES)) {
    if (!spec.shadowOnly || !movesMap.has(moveId)) continue;
    for (const targetId of spec.pokemon) {
      const p = pokemon.find(x => x.id === targetId);
      if (!p) continue;
      if (!p.specialMoveIds) p.specialMoveIds = [];
      if (!p.specialMoveIds.includes(moveId)) p.specialMoveIds.push(moveId);
      if (!p.chargedMoveIds.includes(moveId)) p.chargedMoveIds.push(moveId);
    }
  }

  // 2c. Extract Dynamax & Gigantamax Forms from Game Master (breadOverrides & allowedSourdoughPokemon)
  const GMAX_SPECIES_MOVES = [
    { pokemonId: "VENUSAUR", vfxName: "gmax_vinelash", csvId: 10195 },
    { pokemonId: "CHARIZARD", vfxName: "gmax_wildfire", csvId: 10196 },
    { pokemonId: "BLASTOISE", vfxName: "gmax_cannonade", csvId: 10197 },
    { pokemonId: "BUTTERFREE", vfxName: "gmax_befuddle", csvId: 10198 },
    { pokemonId: "PIKACHU", vfxName: "gmax_voltcrash", csvId: 10199 },
    { pokemonId: "MEOWTH", vfxName: "gmax_goldrush", csvId: 10200 },
    { pokemonId: "MACHAMP", vfxName: "gmax_chistrike", csvId: 10201 },
    { pokemonId: "GENGAR", vfxName: "gmax_terror", csvId: 10202 },
    { pokemonId: "KINGLER", vfxName: "gmax_foamburst", csvId: 10203 },
    { pokemonId: "LAPRAS", vfxName: "gmax_resonance", csvId: 10204 },
    { pokemonId: "EEVEE", vfxName: "gmax_cuddle", csvId: 10205 },
    { pokemonId: "SNORLAX", vfxName: "gmax_replenish", csvId: 10206 },
    { pokemonId: "GARBODOR", vfxName: "gmax_malodor", csvId: 10207 },
    { pokemonId: "MELMETAL", vfxName: "gmax_meltdown", csvId: 10208 },
    { pokemonId: "RILLABOOM", vfxName: "gmax_drumsolo", csvId: 10209 },
    { pokemonId: "CINDERACE", vfxName: "gmax_fireball", csvId: 10210 },
    { pokemonId: "INTELEON", vfxName: "gmax_hydrosnipe", csvId: 10211 },
    { pokemonId: "CORVIKNIGHT", vfxName: "gmax_windrage", csvId: 10212 },
    { pokemonId: "ORBEETLE", vfxName: "gmax_gravitas", csvId: 10213 },
    { pokemonId: "DREDNAW", vfxName: "gmax_stonesurge", csvId: 10214 },
    { pokemonId: "COALOSSAL", vfxName: "gmax_volcalith", csvId: 10215 },
    { pokemonId: "FLAPPLE", vfxName: "gmax_tartness", csvId: 10216 },
    { pokemonId: "APPLETUN", vfxName: "gmax_sweetness", csvId: 10217 },
    { pokemonId: "SANDACONDA", vfxName: "gmax_sandblast", csvId: 10218 },
    { pokemonId: "TOXTRICITY", formMatch: "AMPED", vfxName: "gmax_stun_shock", csvId: 10219 },
    { pokemonId: "TOXTRICITY", formMatch: "LOW_KEY", vfxName: "gmax_stun_shock", csvId: 10228 },
    { pokemonId: "CENTISKORCH", vfxName: "gmax_centiferno", csvId: 10220 },
    { pokemonId: "HATTERENE", vfxName: "gmax_smite", csvId: 10221 },
    { pokemonId: "GRIMMSNARL", vfxName: "gmax_snooze", csvId: 10222 },
    { pokemonId: "ALCREMIE", vfxName: "gmax_finale", csvId: 10223 },
    { pokemonId: "COPPERAJAH", vfxName: "gmax_steelsurge", csvId: 10224 },
    { pokemonId: "DURALUDON", vfxName: "gmax_depletion", csvId: 10225 },
    { pokemonId: "URSHIFU", formMatch: "SINGLE_STRIKE", vfxName: "gmax_oneblow", csvId: 10226 },
    { pokemonId: "URSHIFU", formMatch: "RAPID_STRIKE", vfxName: "gmax_rapidflow", csvId: 10227 },
  ];

  function computeMaxBattleData(p, gmaxMoveObj = null) {
    // Crowned Sword/Shield & Eternatus use dedicated signature Max Moves in Max Battles
    const fid = (p.id || "").toLowerCase();
    const allFast = [...(p.fastMoveIds || []), ...(p.eliteFastMoveIds || [])]
      .map(id => movesMap.get(id))
      .filter(Boolean);

    const fastTypes = Array.from(new Set(allFast.map(m => m.type)));
    const maxMovesFromFast = fastTypes.map(t => breadMappingsByType.get(t)).filter(Boolean);

    let maxAttackMoveId = maxMovesFromFast[0] || breadMappingsByType.get(p.types[0]) || "VN_BM_004";
    let maxAttackType = (movesMap.get(maxAttackMoveId)?.type) || p.types[0];

    if (fid.includes("zacian_crowned_sword") && movesMap.has("VN_BM_060")) {
      maxAttackMoveId = "VN_BM_060";
      maxAttackType = "steel";
    } else if (fid.includes("zamazenta_crowned_shield") && movesMap.has("VN_BM_061")) {
      maxAttackMoveId = "VN_BM_061";
      maxAttackType = "steel";
    } else if ((fid === "eternatus" || fid === "eternatus-eternatus_eternamax") && movesMap.has("VN_BM_062")) {
      maxAttackMoveId = "VN_BM_062";
      maxAttackType = "dragon";
    }

    // Max Move base power by level (from Bulbapedia Max Move (GO))
    const MAX_MOVE_POWER = { 1: 250, 2: 300, 3: 350 };
    const GMAX_MOVE_POWER = { 1: 350, 2: 400, 3: 450 };

    // Special Max Attackers: Crowned Zacian, Crowned Zamazenta, Eternatus
    // These use signature Max Moves only, NOT generic type-based Max Moves from fast moves.
    // Without this, they appear under wrong types (e.g. Zacian in Flying from Air Slash,
    // Eternatus in Poison from Poison Jab).
    const isSpecialMaxAttacker =
      fid.includes("zacian_crowned_sword") ||
      fid.includes("zamazenta_crowned_shield") ||
      fid === "eternatus" ||
      fid === "eternatus-eternatus_eternamax";

    if (isSpecialMaxAttacker) {
      return {
        maxAttackMoveId,
        maxAttackType,
        ...(fid === "eternatus" || fid === "eternatus-eternatus_eternamax"
          ? { gmaxMovePower: GMAX_MOVE_POWER, maxMovePower: null }
          : { maxMovePower: MAX_MOVE_POWER, gmaxMovePower: null }),
        availableMaxMoveIds: [maxAttackMoveId], // Only signature move
      };
    }

    if (gmaxMoveObj) {
      // Gigantamax: species-specific G-Max Move only, NO generic type-based Max Moves
      return {
        maxAttackMoveId: gmaxMoveObj.id,
        maxAttackType: gmaxMoveObj.type,
        gmaxMoveId: gmaxMoveObj.id,
        gmaxMoveName: gmaxMoveObj.name,
        gmaxMoveType: gmaxMoveObj.type,
        gmaxMovePower: GMAX_MOVE_POWER,
        maxMovePower: null, // Gigantamax does not use standard Max Moves
        availableMaxMoveIds: [gmaxMoveObj.id], // Only the G-Max move, not generic Max Moves
      };
    }

    return {
      maxAttackMoveId,
      maxAttackType,
      maxMovePower: MAX_MOVE_POWER,
      gmaxMovePower: null, // Dynamax does not use G-Max moves
      availableMaxMoveIds: Array.from(new Set([maxAttackMoveId, ...maxMovesFromFast])),
    };
  }

  const excludedForDynamax = new Set(
    Object.entries(SPECIAL_CONDITION_MOVES)
      .filter(([, s]) => s.excludeShadowInherit)
      .map(([k]) => k)
  );
  const dynamaxAndGmaxPokemon = [];
  for (const p of pokemon) {
    if (p.isMega || p.isShadow || p.isDynamax) continue;
    const speciesKey = p.id.split("-")[0].toUpperCase();
    const fUpper = (p.form || "").toUpperCase();
    const isFormMatchedBread =
      breadEligibleForms.has(`${speciesKey}::${fUpper}`) ||
      (breadEligibleForms.has(`${speciesKey}::BASE`) && (fUpper === "NORMAL" || fUpper.endsWith("_NORMAL") || ["TOXTRICITY_AMPED", "TOXTRICITY_LOW_KEY", "URSHIFU_SINGLE_STRIKE", "URSHIFU_RAPID_STRIKE", "DARMANITAN_STANDARD"].includes(fUpper)));

    if (isFormMatchedBread && speciesKey !== "ETERNATUS") {
      p.isDynamaxEligible = true;
      p.maxBattleData = computeMaxBattleData(p);
      const dmaxId = `${p.id}-dynamax`;
      if (!pokemonMap.has(dmaxId) && !dynamaxAndGmaxPokemon.some(x => x.id === dmaxId)) {
        const dmaxForm = p.form.endsWith("_NORMAL") ? p.form.replace("_NORMAL", "_DYNAMAX") : `${p.form}_DYNAMAX`;
        dynamaxAndGmaxPokemon.push({
          ...p,
          id: dmaxId,
          name: `Dynamax ${p.name}`,
          baseName: p.baseName,
          form: dmaxForm,
          isDynamax: true,
          isDynamaxEligible: true,
          isGigantamax: false,
          isGigantamaxEligible: false,
          isMega: false,
          isMegaEligible: false,
          isShadow: false,
          isShadowEligible: false,
          fastMoveIds: [...p.fastMoveIds],
          chargedMoveIds: p.chargedMoveIds.filter(m => !excludedForDynamax.has(m)),
          eliteFastMoveIds: [...p.eliteFastMoveIds],
          eliteChargedMoveIds: p.eliteChargedMoveIds.filter(m => !excludedForDynamax.has(m)),
          specialMoveIds: (p.specialMoveIds || []).filter(m => !excludedForDynamax.has(m)),
          maxBattleData: computeMaxBattleData(p),
        });
      }
    }

    // Crowned Zacian, Crowned Zamazenta & Eternatus Max Battle capability without Dynamax form clone
    if (p.id === "zacian-zacian_crowned_sword" || p.id === "zamazenta-zamazenta_crowned_shield" || p.id === "eternatus") {
      p.isDynamaxEligible = true;
      p.maxBattleData = computeMaxBattleData(p);
    }
  }

  for (const gmSpec of GMAX_SPECIES_MOVES) {
    const baseMatch = pokemon.find(p => {
      if (p.isMega || p.isShadow || p.isDynamax) return false;
      const speciesKey = p.id.split("-")[0].toUpperCase();
      if (speciesKey !== gmSpec.pokemonId) return false;
      const fUpper = (p.form || "").toUpperCase();
      if (gmSpec.formMatch) return fUpper.includes(gmSpec.formMatch);
      return fUpper === "NORMAL" || fUpper.endsWith("_NORMAL");
    });
    if (!baseMatch) continue;

    const gmaxMoveObj = vfxToMaxMove.get(gmSpec.vfxName) || null;
    baseMatch.isGigantamaxEligible = true;
    baseMatch.isDynamaxEligible = true;
    if (!baseMatch.maxBattleData) {
      baseMatch.maxBattleData = computeMaxBattleData(baseMatch, gmaxMoveObj);
    } else if (gmaxMoveObj) {
      baseMatch.maxBattleData = { ...baseMatch.maxBattleData, gmaxMoveId: gmaxMoveObj.id, gmaxMoveName: gmaxMoveObj.name, gmaxMoveType: gmaxMoveObj.type };
    }

    const gmaxId = gmSpec.formMatch
      ? `${gmSpec.pokemonId.toLowerCase()}-${gmSpec.formMatch.toLowerCase()}_gmax`
      : `${gmSpec.pokemonId.toLowerCase()}-gmax`;
    const gmaxForm = gmSpec.formMatch
      ? `${gmSpec.pokemonId}_${gmSpec.formMatch}_GIGANTAMAX`
      : `${gmSpec.pokemonId}_GIGANTAMAX`;

    if (dynamaxAndGmaxPokemon.some(x => x.id === gmaxId)) continue;

    dynamaxAndGmaxPokemon.push({
      ...baseMatch,
      id: gmaxId,
      name: formatVariantDisplayName(baseMatch.baseName, gmaxForm, gmaxId, { isGigantamax: true }),
      baseName: baseMatch.baseName,
      form: gmaxForm,
      customSpriteUrl: `${POKEAPI_BASE_URL}/${gmSpec.csvId}.png`,
      isDynamax: true,
      isDynamaxEligible: true,
      isGigantamax: true,
      isGigantamaxEligible: true,
      isMega: false,
      isMegaEligible: false,
      isShadow: false,
      isShadowEligible: false,
      fastMoveIds: [...baseMatch.fastMoveIds],
      chargedMoveIds: [...baseMatch.chargedMoveIds],
      eliteFastMoveIds: [...baseMatch.eliteFastMoveIds],
      eliteChargedMoveIds: [...baseMatch.eliteChargedMoveIds],
      specialMoveIds: baseMatch.specialMoveIds ? [...baseMatch.specialMoveIds] : [],
      maxBattleData: computeMaxBattleData(baseMatch, gmaxMoveObj),
    });
  }
  pokemon.push(...dynamaxAndGmaxPokemon);
  console.log(`Generated ${dynamaxAndGmaxPokemon.length} Dynamax & Gigantamax forms (${dynamaxAndGmaxPokemon.filter(x => x.isGigantamax).length} G-Max).`);

  // -----------------------------------------------------------------------
  // Release status overrides for known unreleased forms
  // -----------------------------------------------------------------------
  // Melmetal is released (evolve from Meltan via 400 candies from Mystery Box),
  // but G-Max Melmetal is NOT released in Pokémon GO.
  const UNRELEASED_FORMS = new Set([
    "melmetal-gmax",
    // Dynamax Toxel - Toxel base is released but Dynamax form is NOT in Pokemon GO
    "toxel-dynamax",
    // G-Max forms NOT yet released in Pokémon GO (per Bulbapedia availability)
    // Released G-Max: venusaur, charizard, blastoise, gengar, toxtricity, lapras, kingler,
    //   snorlax, machamp, rillaboom, cinderace, inteleon, grimmsnarl, garbodor, duraludon,
    //   butterfree, pikachu, meowth (18 total per Bulbapedia)
    "eevee-gmax",
    "corviknight-gmax",
    "orbeetle-gmax",
    "drednaw-gmax",
    "coalossal-gmax",
    "flapple-gmax",
    "appletun-gmax",
    "sandaconda-gmax",
    "centiskorch-gmax",
    "hatterene-gmax",
    "alcremie-gmax",
    "copperajah-gmax",
    "urshifu-rapid_strike_gmax",
    "urshifu-single_strike_gmax",
    // Add more unreleased form IDs here as discovered
  ]);
  // Merge live-verified unreleased species, special forms, future Megas & unobtainable Shadows
  // from src/data/gameinfo-unreleased.json
  const UNRELEASED_DEXES = new Set();
  const SHINY_DEXES = new Set();
  const FUTURE_RELEASE_DATES = new Map();
  const GI_UNRELEASED_PATH = join(process.cwd(), "src", "data", "gameinfo-unreleased.json");
  if (existsSync(GI_UNRELEASED_PATH)) {
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const giUnrel = JSON.parse(readFileSync(GI_UNRELEASED_PATH, "utf8"));
      for (const dex of giUnrel?.unreleasedDexes || []) {
        if (Number.isFinite(dex)) UNRELEASED_DEXES.add(dex);
      }
      for (const dex of giUnrel?.shinyDexes || []) {
        if (Number.isFinite(dex)) SHINY_DEXES.add(dex);
      }
      for (const fid of [
        ...(giUnrel?.unreleasedFormIds || []),
        ...(giUnrel?.unreleasedMegaIds || []),
        ...(giUnrel?.unreleasedShadowIds || []),
      ]) {
        if (typeof fid === "string" && fid) UNRELEASED_FORMS.add(fid);
      }
      // Also auto-enforce Mega release dates locally so future Megas unlock on their debut day
      for (const [megaId, relDate] of Object.entries(giUnrel?.megaReleaseDates || {})) {
        if (typeof relDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(relDate) && relDate > todayIso) {
          UNRELEASED_FORMS.add(megaId);
          FUTURE_RELEASE_DATES.set(megaId, relDate);
        }
      }
      console.log(
        `Loaded unreleased overrides: ${UNRELEASED_DEXES.size} base dexes, ` +
        `${giUnrel?.unreleasedFormIds?.length || 0} special forms, ` +
        `${giUnrel?.unreleasedMegaIds?.length || 0} Megas, ` +
        `${giUnrel?.unreleasedShadowIds?.length || 0} Shadows, ` +
        `${SHINY_DEXES.size} shiny dexes`
      );
    } catch (err) {
      console.warn("Could not parse gameinfo-unreleased.json:", err instanceof Error ? err.message : String(err));
    }
  }
  for (const p of pokemon) {
    if (UNRELEASED_FORMS.has(p.id) || UNRELEASED_DEXES.has(p.pokedexNumber)) {
      p.releaseStatus = "unreleased";
      p.releaseDate = FUTURE_RELEASE_DATES.get(p.id) || undefined;
    } else {
      // Mark shadow/dynamax/gmax clones of unreleased base species as unreleased too
      const baseId = p.id.split("-")[0];
      if (UNRELEASED_FORMS.has(baseId) && p.id !== baseId) {
        p.releaseStatus = "unreleased";
        p.releaseDate = undefined;
      }
    }
    // Scheduled debut: Pokémon GO Tour: Alola (Feb 19–21, 2027 in-person; Feb 27–28 global)
    const todayIsoTour = new Date().toISOString().slice(0, 10);
    if ((p.pokedexNumber === 772 || p.pokedexNumber === 773) && "2027-02-19" > todayIsoTour) {
      p.releaseStatus = "unreleased";
      p.releaseDate = "2027-02-19";
    }
    // Derive in-game shiny availability from live PoGoAPI shiny_pokemon.json + releaseStatus
    if (SHINY_DEXES.size >= 400) {
      p.shinyAvailable = p.releaseStatus === "released" && SHINY_DEXES.has(p.pokedexNumber);
    } else if (p.releaseStatus === "unreleased") {
      p.shinyAvailable = false;
    }
  }

  // 3. Build Mega Evolution & Super Max Level (Level 4) + Plus Moves System
  const MEGA_PLUS_MOVE_METADATA = {
    "VICTREEBEL_MEGA": {
      name: "Acid Spray +",
      baseMoveName: "Acid Spray",
      baseMovePower: 20,
      adventureEffect: "Guaranteed 2-stage opponent defense reduction in combat while dealing massive Poison DPS in raids.",
      raidEffect: "Rapid-charging shield destabilizer"
    },
    "STARMIE_MEGA": {
      name: "Liquidation +",
      baseMoveName: "Liquidation",
      baseMovePower: 70,
      adventureEffect: "High chance to decrease opponent defense; top-tier Water raid attack.",
      raidEffect: "Delivers a torrent of pressurized water that breaks barriers"
    },
    "DRAGONITE_MEGA": {
      name: "Outrage +",
      baseMoveName: "Outrage",
      baseMovePower: 110,
      adventureEffect: "Overwhelming draconic fury reaching 240+ power at Super Max.",
      raidEffect: "Shatters incoming dragon raid defenses"
    },
    "SKARMORY_MEGA": {
      name: "Drill Peck +",
      baseMoveName: "Drill Peck",
      baseMovePower: 60,
      adventureEffect: "High-speed piercing aerial maneuver with ultra-quick damage cycle.",
      raidEffect: "Sharp steel-tipped piercing strike"
    },
    "CHESNAUGHT_MEGA": {
      name: "Seed Bomb +",
      baseMoveName: "Seed Bomb",
      baseMovePower: 55,
      adventureEffect: "Rapid barrage of explosive spiky seeds reaching 195 power at Super Max.",
      raidEffect: "Fast-firing grass burst"
    },
    "DELPHOX_MEGA": {
      name: "Mystical Fire +",
      baseMoveName: "Mystical Fire",
      baseMovePower: 60,
      adventureEffect: "Guaranteed 1-stage opponent attack drop in combat with heavy Fire damage in raids.",
      raidEffect: "Mystical fire blast dealing up to 182 power"
    },
    "GRENINJA_MEGA": {
      name: "Surf +",
      baseMoveName: "Surf",
      baseMovePower: 65,
      adventureEffect: "Lightning-fast 1.5s tidal wave with exceptional energy cycle efficiency.",
      raidEffect: "High-velocity aqua torrent"
    },
    "MALAMAR_MEGA": {
      name: "Psybeam +",
      baseMoveName: "Psybeam",
      baseMovePower: 70,
      adventureEffect: "Hypnotic psychic wave with chance to confuse target.",
      raidEffect: "Mind-bending psychic beam scaling to 221 power"
    },
    "FALINKS_MEGA": {
      name: "Brick Break +",
      baseMoveName: "Brick Break",
      baseMovePower: 40,
      adventureEffect: "Smashes through opposing shields and defensive barriers with swift 1.5s execution.",
      raidEffect: "Formation barrier breaker"
    },
    "RAICHU_MEGA_X": {
      name: "Volt Tackle +",
      baseMoveName: "Volt Tackle",
      baseMovePower: 90,
      adventureEffect: "Electrifying high-voltage tackle guaranteed to drop opponent Defense.",
      raidEffect: "Overclocked thunder collision"
    },
    "RAICHU_MEGA_Y": {
      name: "Zap Cannon +",
      baseMoveName: "Zap Cannon",
      baseMovePower: 140,
      adventureEffect: "Guaranteed to sharply reduce opponent Attack in combat; devastating raid power.",
      raidEffect: "Concentrated ion beam"
    },
    "MEWTWO_MEGA_X": {
      name: "Dynamic Punch +",
      baseMoveName: "Dynamic Punch",
      baseMovePower: 90,
      adventureEffect: "Combat-focused physical blast with 130 PvP power and up to 169 raid power.",
      raidEffect: "Destroys two raid shields simultaneously during Super Mega Raids!"
    },
    "MEWTWO_MEGA_Y": {
      name: "Future Sight +",
      baseMoveName: "Future Sight",
      baseMovePower: 120,
      adventureEffect: "Overworld Adventure Effect aura: highlights and reveals wild Pokémon with 3★ and 4★ appraisals!",
      raidEffect: "High-yield psychic strike scaling up to 182 power at Super Max"
    },
    "CHANDELURE_MEGA": {
      name: "Ominous Wind +",
      baseMoveName: "Ominous Wind",
      baseMovePower: 55,
      adventureEffect: "Super Mega Raid Plus Move for Mega Chandelure (145 to 188.5 Ghost Power).",
      raidEffect: "Massive Ghost-type burst making Mega Chandelure a premier Ghost attacker"
    },
    "STARAPTOR_MEGA": {
      name: "Brave Bird +",
      baseMoveName: "Brave Bird",
      baseMovePower: 130,
      adventureEffect: "Super Mega Raid Plus Move for Mega Staraptor (150 to 195 Flying Power).",
      raidEffect: "High-speed aerial finisher in raids"
    },
    "BEEDRILL_MEGA": {
      name: "Fell Stinger +",
      baseMoveName: "Fell Stinger",
      baseMovePower: 140,
      adventureEffect: "Super Mega Raid Plus Move for Mega Beedrill (140 to 182 Bug Power).",
      raidEffect: "Massive Bug-type burst making Mega Beedrill a premier Bug attacker"
    }
  };

  const vmTemplates = gm.filter(t => t.templateId && t.templateId.startsWith("VM_MOVE_TEMP_EVOLUTION_"));
  const combatVmTemplates = gm.filter(t => t.templateId && t.templateId.startsWith("COMBAT_VM_MOVE_TEMP_EVOLUTION_"));

  const plusMovesCatalog = new Map();
  const registerPlusMove = (formKey, type, basePower, combatPower, energyDelta, durationMs, damageWindowStartMs, damageWindowEndMs, fallbackVfx = "") => {
    const meta = MEGA_PLUS_MOVE_METADATA[formKey] || {
      name: formatName(fallbackVfx) + " +",
      baseMoveName: formatName(fallbackVfx),
      baseMovePower: Math.round(basePower * 0.7)
    };
    const plusMoveObj = {
      moveId: formKey + "_PLUS",
      name: meta.name,
      type,
      basePower,
      combatPower: combatPower || basePower,
      energyDelta,
      durationMs,
      damageWindowStartMs,
      damageWindowEndMs,
      baseMoveName: meta.baseMoveName,
      baseMovePower: meta.baseMovePower,
      adventureEffect: meta.adventureEffect,
      raidEffect: meta.raidEffect,
      powersByLevel: {
        1: basePower,
        2: Math.round(basePower * 1.1 * 10) / 10,
        3: Math.round(basePower * 1.2 * 10) / 10,
        4: Math.round(basePower * 1.3 * 10) / 10,
      }
    };
    plusMovesCatalog.set(formKey, plusMoveObj);
    if (!moves.some(m => m.id === plusMoveObj.moveId)) {
      moves.push({
        id: plusMoveObj.moveId,
        name: plusMoveObj.name,
        type: plusMoveObj.type,
        power: plusMoveObj.basePower,
        energyDelta: plusMoveObj.energyDelta,
        durationMs: plusMoveObj.durationMs,
        damageWindowStartMs: plusMoveObj.damageWindowStartMs,
        damageWindowEndMs: plusMoveObj.damageWindowEndMs,
        moveType: "charged",
        isElite: false,
        isLegacy: false,
        isSpecial: true,
        specialCondition: {
          badge: "Plus Move (+)",
          condition: `Mega Evolution exclusive. Scales in power from ${plusMoveObj.basePower} to ${plusMoveObj.powersByLevel[4]} across Mega Levels 1–4.`,
          isAdventureEffect: !!plusMoveObj.adventureEffect
        }
      });
    }
  };

  for (const v of vmTemplates) {
    const combat = combatVmTemplates.find(c => c.templateId === "COMBAT_" + v.templateId);
    const ms = v.data.moveSettings;
    const cs = combat?.data?.combatMove;
    const match = v.templateId.match(/^VM_MOVE_TEMP_EVOLUTION_(MEGA(?:_[XY])?)_V\d+_POKEMON_([A-Z0-9_]+)$/);
    if (!match) continue;
    const evo = match[1];
    const poke = match[2];
    const formKey = `${poke}_${evo}`;
    registerPlusMove(
      formKey,
      normalizeType(ms.pokemonType),
      ms.power,
      cs?.power,
      ms.energyDelta,
      ms.durationMs,
      ms.damageWindowStartMs,
      ms.damageWindowEndMs,
      ms.vfxName
    );
  }

  // Register post-GM live Super Mega Plus Moves if absent from VM templates
  if (!plusMovesCatalog.has("CHANDELURE_MEGA")) {
    registerPlusMove("CHANDELURE_MEGA", "ghost", 145, 145, -100, 2500, 2050, 2300, "ominous_wind");
  }
  if (!plusMovesCatalog.has("STARAPTOR_MEGA")) {
    registerPlusMove("STARAPTOR_MEGA", "flying", 150, 150, -100, 2000, 1000, 1600, "brave_bird");
  }
  if (!plusMovesCatalog.has("BEEDRILL_MEGA")) {
    registerPlusMove("BEEDRILL_MEGA", "bug", 140, 140, -100, 2000, 1600, 1800, "fell_stinger");
  }

  function getMegaLevels(isLegendary) {
    return [
      {
        level: 1,
        name: "Base Level",
        evosRequired: 1,
        cooldownDays: 7,
        bypassEnergyCost: isLegendary ? 80 : 40,
        catchCandyBonus: 1,
        catchXpBonus: 0,
        xlCandyChanceBonus: 0,
        attackBoostSameType: 1.3,
        attackBoostOtherType: 1.1,
        plusMoveMultiplier: 1.0
      },
      {
        level: 2,
        name: "High Level",
        evosRequired: 7,
        cooldownDays: 5,
        bypassEnergyCost: isLegendary ? 40 : 20,
        catchCandyBonus: 1,
        catchXpBonus: 50,
        xlCandyChanceBonus: 10,
        attackBoostSameType: 1.3,
        attackBoostOtherType: 1.1,
        plusMoveMultiplier: 1.1
      },
      {
        level: 3,
        name: "Max Level",
        evosRequired: 30,
        cooldownDays: 3,
        bypassEnergyCost: isLegendary ? 20 : 10,
        catchCandyBonus: 2,
        catchXpBonus: 100,
        xlCandyChanceBonus: 25,
        attackBoostSameType: 1.3,
        attackBoostOtherType: 1.1,
        plusMoveMultiplier: 1.2
      },
      {
        level: 4,
        name: "Super Max Level 👑",
        evosRequired: 30,
        megaEnergyToUnlock: 5000,
        cooldownDays: 1,
        bypassEnergyCost: isLegendary ? 10 : 5,
        catchCandyBonus: 3,
        catchXpBonus: 200,
        xlCandyChanceBonus: 30,
        attackBoostSameType: 1.3,
        attackBoostOtherType: 1.1,
        cpBoostAdditionalLevel: 2,
        plusMoveMultiplier: 1.3
      }
    ];
  }

  // Attach megaData to Mega forms
  for (const p of pokemon) {
    if (p.isMega) {
      // Skip if megaData already set by post-GM injection (e.g. Mega Clefable not yet in Game Master)
      if (p.megaData) {
        // ...but guarantee the level perks exist, otherwise the Mega level UI breaks.
        if (!p.megaData.levels || p.megaData.levels.length === 0) {
          const isLegendaryExisting = [150, 380, 381, 382, 383, 384, 719].includes(p.pokedexNumber);
          p.megaData.levels = getMegaLevels(isLegendaryExisting);
        }
        continue;
      }
      const isLegendary = [150, 380, 381, 382, 383, 384, 719].includes(p.pokedexNumber);
      const plusMove = plusMovesCatalog.get(p.form);
      const hasSuperMax = !!plusMove;
      p.megaData = {
        hasSuperMax,
        maxMegaLevel: hasSuperMax ? 4 : 3,
        levels: getMegaLevels(isLegendary),
        plusMove: plusMove || undefined
      };
      if (plusMove) {
        if (!p.specialMoveIds) p.specialMoveIds = [];
        if (!p.specialMoveIds.includes(plusMove.moveId)) p.specialMoveIds.push(plusMove.moveId);
        if (!p.chargedMoveIds.includes(plusMove.moveId)) p.chargedMoveIds.push(plusMove.moveId);
      }
    }
  }

  // Merge post-GM GameInfo Mega Plus (+) moves and rebalances (e.g. Chilling Water+ on Mega Slowbro)
  syncMegaPlusMovesFromGameInfo({
    pokemon,
    moves,
    movesMap,
    sources: liveMoveSources,
    helpers: moveCalcHelpers,
    getMegaLevels,
  });

  // Also attach megaData to eligible base forms (never attach Mega-exclusive plusMove to non-Mega forms!)
  for (const p of pokemon) {
    if (!p.isMega && !p.isShadow && !p.isDynamax && (p.isMegaEligible || pokemon.some(x => x.pokedexNumber === p.pokedexNumber && (x.isMega || x.form.includes("PRIMAL"))))) {
      if (p.form === "MEWTWO_A") continue;
      p.isMegaEligible = true;
      const isLegendary = [150, 380, 381, 382, 383, 384, 719].includes(p.pokedexNumber);
      const megaForms = pokemon.filter(x => x.pokedexNumber === p.pokedexNumber && x.isMega);
      const hasSuperMax = megaForms.some(m => m.megaData?.hasSuperMax);
      p.megaData = {
        hasSuperMax,
        maxMegaLevel: hasSuperMax ? 4 : 3,
        levels: getMegaLevels(isLegendary),
      };
    }
  }

  // Clear candyToEvolve on Pokémon with no evolutions (e.g., Arceus, final stages, standalone Mythicals)
  for (const p of pokemon) {
    if (!p.evolutionIds || p.evolutionIds.length === 0) {
      p.candyToEvolve = undefined;
    }
  }

  // Minior (#774): rename Meteor base clearly and add Core Form (identical 218/131/155 stats across all 7 colors)
  const miniorMeteor = pokemon.find((p) => p.id === "minior");
  if (miniorMeteor) {
    miniorMeteor.name = "Minior (Meteor)";
    miniorMeteor.baseName = "Minior";
    miniorMeteor.form = "MINIOR_METEOR";
    if (!pokemon.some((p) => p.id === "minior-core")) {
      const coreAtk = 218;
      const coreDef = 131;
      const coreSta = 155;
      const coreCp50 = Math.max(
        10,
        Math.floor(((coreAtk + 15) * Math.sqrt(coreDef + 15) * Math.sqrt(coreSta + 15) * 0.84029999 * 0.84029999) / 10)
      );
      const coreCp51 = Math.max(
        10,
        Math.floor(((coreAtk + 15) * Math.sqrt(coreDef + 15) * Math.sqrt(coreSta + 15) * 0.84570001 * 0.84570001) / 10)
      );
      pokemon.push({
        ...miniorMeteor,
        id: "minior-core",
        name: "Minior (Core)",
        baseName: "Minior",
        form: "MINIOR_CORE",
        baseAttack: coreAtk,
        baseDefense: coreDef,
        baseStamina: coreSta,
        maxCP: coreCp50,
        maxCPLevel51: coreCp51,
        customSpriteUrl: `${POKEAPI_BASE_URL}/10136.png`,
        releaseStatus: "released",
      });
    }
  }

  // Apex Shadow & Apex Purified Lugia (#249) and Ho-Oh (#250):
  // - Strip Apex +/++ moves from regular forms so base/regular Shadow aren't overstated.
  // - Apex Shadow forms appear in Shadow Pokédex entries AND rankings.
  // - Apex Purified forms set hideFromPokedex: true so they appear in rankings & form switcher only.
  const APEX_MOVE_LIST = new Set([
    "AEROBLAST_PLUS",
    "AEROBLAST_PLUS_PLUS",
    "SACRED_FIRE_PLUS",
    "SACRED_FIRE_PLUS_PLUS",
  ]);
  for (const p of pokemon) {
    if (p.pokedexNumber === 249 || p.pokedexNumber === 250) {
      p.chargedMoveIds = (p.chargedMoveIds || []).filter((id) => !APEX_MOVE_LIST.has(id));
      p.eliteChargedMoveIds = (p.eliteChargedMoveIds || []).filter((id) => !APEX_MOVE_LIST.has(id));
      if (p.specialMoveIds) {
        p.specialMoveIds = p.specialMoveIds.filter((id) => !APEX_MOVE_LIST.has(id));
      }
    }
  }
  const APEX_DEFS = [
    {
      baseId: "lugia-shadow",
      id: "lugia-apex_shadow",
      name: "Apex Shadow Lugia",
      form: "LUGIA_APEX_SHADOW",
      isShadow: true,
      hideFromPokedex: false,
      apexMove: "AEROBLAST_PLUS",
      replaceMove: "AEROBLAST",
    },
    {
      baseId: "lugia",
      id: "lugia-apex_purified",
      name: "Apex Purified Lugia",
      form: "LUGIA_APEX_PURIFIED",
      isShadow: false,
      hideFromPokedex: true,
      apexMove: "AEROBLAST_PLUS_PLUS",
      replaceMove: "AEROBLAST",
    },
    {
      baseId: "ho_oh-shadow",
      id: "ho_oh-apex_shadow",
      name: "Apex Shadow Ho-Oh",
      form: "HO_OH_APEX_SHADOW",
      isShadow: true,
      hideFromPokedex: false,
      apexMove: "SACRED_FIRE_PLUS",
      replaceMove: "SACRED_FIRE",
    },
    {
      baseId: "ho_oh",
      id: "ho_oh-apex_purified",
      name: "Apex Purified Ho-Oh",
      form: "HO_OH_APEX_PURIFIED",
      isShadow: false,
      hideFromPokedex: true,
      apexMove: "SACRED_FIRE_PLUS_PLUS",
      replaceMove: "SACRED_FIRE",
    },
  ];
  for (const def of APEX_DEFS) {
    if (pokemon.some((p) => p.id === def.id)) continue;
    const base = pokemon.find((p) => p.id === def.baseId);
    if (!base) continue;
    const charged = Array.from(new Set([...(base.chargedMoveIds || []), def.apexMove]));
    const special = Array.from(new Set([...(base.specialMoveIds || []), def.apexMove]));
    pokemon.push({
      ...base,
      id: def.id,
      name: def.name,
      form: def.form,
      isShadow: def.isShadow,
      isApex: true,
      hideFromPokedex: def.hideFromPokedex || undefined,
      releaseStatus: "released",
      chargedMoveIds: charged,
      specialMoveIds: special,
      eliteChargedMoveIds: (base.eliteChargedMoveIds || []).filter((id) => id !== def.apexMove),
    });
  }

  // Sort: by pokedexNumber first, base forms first, megas second, dynamax/gmax third, shadows last
  pokemon.sort((a, b) => {
    if (a.pokedexNumber !== b.pokedexNumber) return a.pokedexNumber - b.pokedexNumber;
    const aNormal = a.form === "NORMAL" || a.form.endsWith("_NORMAL");
    const bNormal = b.form === "NORMAL" || b.form.endsWith("_NORMAL");
    if (aNormal && !bNormal) return -1;
    if (!aNormal && bNormal) return 1;
    if (a.isMega && !b.isMega) return -1;
    if (!a.isMega && b.isMega) return 1;
    if (a.isGigantamax && !b.isGigantamax) return -1;
    if (!a.isGigantamax && b.isGigantamax) return 1;
    if (a.isDynamax && !b.isDynamax) return 1;
    if (!a.isDynamax && b.isDynamax) return -1;
    if (a.isShadow && !b.isShadow) return 1;
    if (!a.isShadow && b.isShadow) return -1;
    return a.id.localeCompare(b.id);
  });

  // Write minified JSON to keep client downloads fast
  const pokemonJson = JSON.stringify(pokemon);
  const movesJson = JSON.stringify(moves);

  writeFileSync(POKEMON_OUTPUT, pokemonJson);
  writeFileSync(MOVES_OUTPUT, movesJson);
  writeFileSync(PUBLIC_POKEMON_OUTPUT, pokemonJson);
  writeFileSync(PUBLIC_MOVES_OUTPUT, movesJson);

  const metaJson = JSON.stringify(
    {
      updatedAt: new Date().toISOString(),
      status: "ok",
      source: "GameMaster + PoGoAPI + GameInfo + Bulbapedia",
      pokemonCount: pokemon.length,
      movesCount: moves.length,
    },
    null,
    2
  );
  writeFileSync(join(OUTPUT_DIR, "metadata.json"), metaJson);
  writeFileSync(join(PUBLIC_DIR, "metadata.json"), metaJson);

  console.log(`Generated ${pokemon.length} Pokemon -> ${POKEMON_OUTPUT} & ${PUBLIC_POKEMON_OUTPUT}`);
  console.log(`Generated ${moves.length} Moves -> ${MOVES_OUTPUT} & ${PUBLIC_MOVES_OUTPUT}`);
}

main();
