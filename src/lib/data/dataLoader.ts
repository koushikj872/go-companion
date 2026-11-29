import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { PokemonType } from "@/lib/types/game";

/** -----------------------------------------------------------------------
 * Types
 * ----------------------------------------------------------------------- */

export interface MoveData {
  moveId: string;
  name: string;
  type: PokemonType;
  power: number;
  energyDelta: number;
  durationMs: number;
  damageWindowStartMs: number;
  damageWindowEndMs: number;
  moveType: "fast" | "charged";
  isElite: boolean;
  isLegacy: boolean;
  isSpecial: boolean;
  isPlusMove: boolean;
  learnMethods?: string[];
  specialCondition?: {
    badge: string;
    condition: string;
    isAdventureEffect: boolean;
  };
}

export interface PokemonData {
  id: string;
  pokedexNumber: number;
  name: string;
  baseName?: string;
  form: string;
  generation: number;
  types: PokemonType[];
  baseAttack: number;
  baseDefense: number;
  baseStamina: number;
  height: number;
  weight: number;
  buddyDistanceKm: number;
  candyToEvolve?: number;
  evolutionIds: number[];
  familyId: string;
  shinyAvailable: boolean;
  fastMoveIds: string[];
  chargedMoveIds: string[];
  eliteFastMoveIds: string[];
  eliteChargedMoveIds: string[];
  isShadowEligible: boolean;
  isMegaEligible: boolean;
  isDynamaxEligible: boolean;
  isShadow: boolean;
  isMega: boolean;
  isDynamax: boolean;
  isGigantamax?: boolean;
  isGigantamaxEligible?: boolean;
  maxCP: number;
  maxCPLevel51?: number;
  customSpriteUrl: string | null;
  specialMoveIds?: string[];
  moveAcquisition?: any;
  typeMatchups?: any;
  megaData?: any;
}

interface DataLoaderOptions {
  localOverrides?: {
    moves?: MoveData[];
    pokemon?: PokemonData[];
  };
  fallbackGmPath?: string;
}

interface LoadResult {
  movesMap: Map<string, MoveData>;
  pokemonMap: Map<string, PokemonData>;
  source: "upstream" | "fallback";
}

/** -----------------------------------------------------------------------
 * Constants
 * ----------------------------------------------------------------------- */

const PVPOKE_GM_URL =
  "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster.json";

const DATA_DIR = join(process.cwd(), "src", "data");
const FALLBACK_GM_PATH = join(DATA_DIR, "GAME_MASTER.fallback.json");
const CUSTOM_MOVES_PATH = join(DATA_DIR, "custom-moves.json");

/** -----------------------------------------------------------------------
 * Helpers
 * ----------------------------------------------------------------------- */

function formatMoveId(id: string): string {
  return id
    .replace(/_FAST$/, "")
    .replace(/_CHARGED$/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function toMoveData(move: any): MoveData {
  const moveId = move.moveId || move.id || "";
  const isPlus = moveId.endsWith("_PLUS");
  return {
    moveId,
    name: move.name || formatMoveId(moveId),
    type: (move.type || "normal") as PokemonType,
    power: move.power ?? 0,
    energyDelta: move.energyDelta ?? move.energyGain ?? 0,
    durationMs: move.durationMs ?? move.cooldown ?? 1000,
    damageWindowStartMs: move.damageWindowStartMs ?? 0,
    damageWindowEndMs: move.damageWindowEndMs ?? (move.durationMs ?? move.cooldown ?? 1000),
    moveType: move.moveType || (moveId.endsWith("_FAST") ? "fast" : "charged"),
    isElite: move.isElite ?? false,
    isLegacy: move.isLegacy ?? false,
    isSpecial: move.isSpecial ?? false,
    isPlusMove: isPlus,
    learnMethods: move.learnMethods,
    specialCondition: move.specialCondition,
  };
}

async function fetchUpstreamGameMaster(): Promise<any> {
  const res = await fetch(PVPOKE_GM_URL, {
    next: { revalidate: 86400 },
  } as RequestInit);

  if (!res.ok) {
    throw new Error(`Failed to fetch upstream Game Master: ${res.status}`);
  }

  return res.json();
}

function loadLocalFallback(): any {
  const path = FALLBACK_GM_PATH;
  if (existsSync(path)) {
    return JSON.parse(readFileSync(path, "utf-8"));
  }
  return null;
}

function loadCustomOverrides(): { moves: MoveData[]; pokemon: PokemonData[] } {
  if (existsSync(CUSTOM_MOVES_PATH)) {
    try {
      const custom = JSON.parse(readFileSync(CUSTOM_MOVES_PATH, "utf-8"));
      const moves: MoveData[] = (custom.moves || []).map(toMoveData);
      const pokemon: PokemonData[] = (custom.pokemon || []).map((p: any) => ({
        ...p,
        fastMoveIds: p.fastMoveIds || [],
        chargedMoveIds: p.chargedMoveIds || [],
        eliteFastMoveIds: p.eliteFastMoveIds || [],
        eliteChargedMoveIds: p.eliteChargedMoveIds || [],
        specialMoveIds: p.specialMoveIds || [],
      }));
      return { moves, pokemon };
    } catch {
      // Ignore parse errors, use empty overrides
    }
  }
  return { moves: [], pokemon: [] };
}

/** -----------------------------------------------------------------------
 * Main pipeline
 * ----------------------------------------------------------------------- */

export async function loadGameMaster(
  options: DataLoaderOptions = {},
): Promise<LoadResult> {
  const {
    localOverrides = { moves: [], pokemon: [] },
    fallbackGmPath,
  } = options;

  let rawData: any = null;
  let source: "upstream" | "fallback" = "fallback";

  // 1. Try upstream PvPoke Game Master
  try {
    rawData = await fetchUpstreamGameMaster();
    source = "upstream";
  } catch (err) {
    console.warn("Failed to fetch upstream Game Master, using local fallback:", err);
  }

  // 2. Fallback to local snapshot
  if (!rawData) {
    const fallbackPath = fallbackGmPath || FALLBACK_GM_PATH;
    rawData = loadLocalFallback();
    if (!rawData) {
      throw new Error("No Game Master data available: upstream failed and no local fallback");
    }
  }

  // 3. Merge local overrides on top
  const overrides = loadCustomOverrides();
  const allMoves = [...(localOverrides.moves || []), ...overrides.moves];
  const allPokemon = [...(localOverrides.pokemon || []), ...overrides.pokemon];

  // 4. Index moves into Map (O(1) lookup)
  const movesMap = new Map<string, MoveData>();
  const upstreamMoves = rawData.moves || [];
  for (const move of upstreamMoves) {
    const md = toMoveData(move);
    movesMap.set(md.moveId, md);
  }
  for (const move of allMoves) {
    movesMap.set(move.moveId, move); // overrides take precedence
  }

  // 5. Index pokemon into Map (O(1) lookup)
  const pokemonMap = new Map<string, PokemonData>();
  const upstreamPokemon = rawData.pokemon || [];
  for (const mon of upstreamPokemon) {
    const p: PokemonData = {
      id: mon.speciesId || mon.id || "",
      pokedexNumber: mon.dex ?? 0,
      name: mon.speciesName || mon.name || "",
      baseName: mon.speciesName || mon.name || "",
      form: mon.form || "NORMAL",
      generation: mon.generation ?? 1,
      types: mon.types || ["normal"],
      baseAttack: mon.baseStats?.atk ?? 0,
      baseDefense: mon.baseStats?.def ?? 0,
      baseStamina: mon.baseStats?.hp ?? 0,
      height: mon.height ?? 0,
      weight: mon.weight ?? 0,
      buddyDistanceKm: mon.buddyDistanceKm ?? 3,
      candyToEvolve: mon.candyToEvolve,
      evolutionIds: mon.evolutionIds ?? [],
      familyId: mon.family?.id ?? "",
      shinyAvailable: true,
      fastMoveIds: mon.fastMoves ?? [],
      chargedMoveIds: mon.chargedMoves ?? [],
      eliteFastMoveIds: [],
      eliteChargedMoveIds: mon.eliteMoves ?? [],
      isShadowEligible: false,
      isMegaEligible: false,
      isDynamaxEligible: false,
      isShadow: false,
      isMega: false,
      isDynamax: false,
      maxCP: mon.cp2500?.[0] ?? 0,
      customSpriteUrl: null,
      specialMoveIds: [],
      moveAcquisition: null,
      typeMatchups: null,
      megaData: null,
    };
    pokemonMap.set(p.id, p);
  }
  for (const mon of allPokemon) {
    pokemonMap.set(mon.id, mon); // overrides take precedence
  }

  return { movesMap, pokemonMap, source };
}

/** -----------------------------------------------------------------------
 * Safe UI helper
 * ----------------------------------------------------------------------- */

export function getMoveDisplay(
  moveId: string,
  movesMap: Map<string, MoveData>,
): MoveData {
  if (movesMap.has(moveId)) {
    return movesMap.get(moveId)!;
  }

  // Format raw ID for graceful fallback (e.g., "MOONBLAST_PLUS" -> "Moonblast +")
  const formattedName = moveId
    .replace(/_PLUS$/, "+")
    .replace(/_FAST$/, "")
    .replace(/_CHARGED$/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return {
    moveId,
    name: formattedName,
    type: "normal",
    power: 0,
    energyDelta: 0,
    durationMs: 1000,
    damageWindowStartMs: 0,
    damageWindowEndMs: 1000,
    moveType: moveId.endsWith("_FAST") ? "fast" : "charged",
    isElite: false,
    isLegacy: false,
    isSpecial: false,
    isPlusMove: moveId.endsWith("_PLUS"),
  };
}
