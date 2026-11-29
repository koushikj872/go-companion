import 'server-only';
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { Pokemon, Move } from "./types";
import { loadGameMaster, getMoveDisplay as _getMoveDisplay, type MoveData, type PokemonData } from "./dataLoader";

const POKEMON_PATH = join(process.cwd(), "public", "data", "processed", "pokemon.json");
const MOVES_PATH = join(process.cwd(), "public", "data", "processed", "moves.json");
const FALLBACK_GM_PATH = join(process.cwd(), "src", "data", "GAME_MASTER.fallback.json");

let _pokemonCache: Pokemon[] | null = null;
let _movesCache: Move[] | null = null;
let _pokemonById: Map<string, Pokemon> | null = null;
let _movesById: Map<string, Move> | null = null;
let _movesMap: Map<string, MoveData> | null = null;

/** -----------------------------------------------------------------------
 * Format a raw move ID (e.g. "MOONBLAST_PLUS") into a readable name
 * ----------------------------------------------------------------------- */
function formatMoveId(id: string): string {
  return id
    .replace(/_FAST$/, "")
    .replace(/_CHARGED$/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** -----------------------------------------------------------------------
 * Load resilient data pipeline (upstream PvPoke + local fallback + overrides)
 * ----------------------------------------------------------------------- */
async function loadResilientData() {
  const { movesMap, pokemonMap } = await loadGameMaster({
    fallbackGmPath: FALLBACK_GM_PATH,
  });
  _movesMap = movesMap;
  return { movesMap, pokemonMap };
}

/** -----------------------------------------------------------------------
 * Safe UI helper: get move display data with graceful fallback
 * ----------------------------------------------------------------------- */
export function getMoveDisplay(moveId: string, movesMap?: Map<string, MoveData>): MoveData {
  const map = movesMap || _movesMap;
  if (!map) {
    // Fallback if data not yet loaded
    return {
      moveId,
      name: formatMoveId(moveId),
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
  return _getMoveDisplay(moveId, map);
}

/** -----------------------------------------------------------------------
 * Legacy-compatible APIs (return arrays for existing UI components)
 * ----------------------------------------------------------------------- */

export function getAllPokemon(): Pokemon[] {
  if (_pokemonCache) return _pokemonCache;
  const raw = readFileSync(POKEMON_PATH, "utf-8");
  _pokemonCache = JSON.parse(raw) as Pokemon[];
  _pokemonById = new Map(_pokemonCache.map(p => [p.id, p]));
  return _pokemonCache;
}

export function getPokemonById(id: string): Pokemon | undefined {
  if (!_pokemonById) getAllPokemon();
  const lower = id.toLowerCase();
  if (_pokemonById!.has(lower)) return _pokemonById!.get(lower);

  const normalized = lower.replace(/-/g, "_");
  for (const [key, p] of _pokemonById!) {
    if (key.replace(/-/g, "_") === normalized) return p;
  }

  for (const [key, p] of _pokemonById!) {
    if (key.endsWith("-" + normalized) || key.endsWith("-" + lower)) return p;
  }

  const prefixMatches = _pokemonCache!.filter((p) => p.id.startsWith(lower + "-"));
  if (prefixMatches.length > 0) {
    const preferred =
      prefixMatches.find((p) => !p.isShadow && !p.isMega && !p.isDynamax && !p.form.includes("ORIGIN") && !p.form.includes("THERIAN")) ||
      prefixMatches.find((p) => !p.isShadow && !p.isMega && !p.isDynamax) ||
      prefixMatches[0];
    if (preferred) return preferred;
  }

  const num = parseInt(id, 10);
  if (!isNaN(num) && String(num) === id) {
    for (const p of _pokemonCache!) {
      if (p.pokedexNumber === num && (p.form === "NORMAL" || p.form.endsWith("_NORMAL"))) return p;
    }
    for (const p of _pokemonCache!) {
      if (p.pokedexNumber === num) return p;
    }
  }

  return undefined;
}

export function getAllMoves(): Move[] {
  if (_movesCache) return _movesCache;
  const raw = readFileSync(MOVES_PATH, "utf-8");
  _movesCache = JSON.parse(raw) as Move[];
  _movesById = new Map(_movesCache.map(m => [m.id, m]));
  return _movesCache;
}

export function getMoveById(id: string): Move | undefined {
  if (!_movesById) getAllMoves();
  return _movesById!.get(id);
}

export function getMovesByIds(ids: string[]): Move[] {
  const moves = getAllMoves();
  const map = new Map(moves.map(m => [m.id, m]));
  return ids.map((id) => {
    const m = map.get(id);
    if (m) return m;
    // Fallback for moves not yet in moves.json (day-zero / custom moves)
    return {
      id,
      name: formatMoveId(id),
      type: "normal",
      power: 0,
      energyDelta: 0,
      durationMs: 1000,
      damageWindowStartMs: 0,
      damageWindowEndMs: 1000,
      moveType: id.endsWith("_FAST") ? "fast" : "charged",
      isElite: false,
      isLegacy: false,
      isSpecial: false,
    };
  });
}

export { loadResilientData };
