import { Pokemon, Move } from "@/lib/data/types";
import { BASE_PATH } from "@/lib/base-path";

let _pokemonCache: Pokemon[] | null = null;
let _movesCache: Move[] | null = null;
let _pokemonById: Map<string, Pokemon> | null = null;
let _movesById: Map<string, Move> | null = null;

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_ID || "1";

async function loadJson<T>(path: string): Promise<T> {
  // `path` is relative to the site root, so it must include the base path
  // (e.g. "/go-companion/data/processed/pokemon.json"). Append build version
  // and use `no-cache` so deployments never serve stale cached datasets.
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${BASE_PATH}${path}${sep}v=${encodeURIComponent(BUILD_VERSION)}`, {
    cache: "no-cache",
  });
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

export async function getAllPokemon(): Promise<Pokemon[]> {
  if (_pokemonCache) return _pokemonCache;
  _pokemonCache = await loadJson<Pokemon[]>("/data/processed/pokemon.json");
  _pokemonById = new Map(_pokemonCache.map(p => [p.id, p]));
  return _pokemonCache;
}

export async function getPokemonById(id: string): Promise<Pokemon | undefined> {
  if (!_pokemonById) await getAllPokemon();
  const lower = id.toLowerCase();
  if (_pokemonById!.has(lower)) return _pokemonById!.get(lower);

  // Match with hyphens/underscores normalized
  const normalized = lower.replace(/-/g, "_");
  for (const [key, p] of _pokemonById!) {
    if (key.replace(/-/g, "_") === normalized) return p;
  }

  // Try matching suffix (e.g. "vulpix-alola" matches "vulpix-vulpix_alola")
  for (const [key, p] of _pokemonById!) {
    if (key.endsWith("-" + normalized) || key.endsWith("-" + lower)) return p;
  }

  // Canonical species slug fallback
  const prefixMatches = _pokemonCache!.filter((p) => p.id.startsWith(lower + "-"));
  if (prefixMatches.length > 0) {
    const preferred =
      prefixMatches.find((p) => !p.isShadow && !p.isMega && !p.isDynamax && !p.form.includes("ORIGIN") && !p.form.includes("THERIAN")) ||
      prefixMatches.find((p) => !p.isShadow && !p.isMega && !p.isDynamax) ||
      prefixMatches[0];
    if (preferred) return preferred;
  }

  // Match by pokedex number if numeric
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

export async function getAllMoves(): Promise<Move[]> {
  if (_movesCache) return _movesCache;
  _movesCache = await loadJson<Move[]>("/data/processed/moves.json");
  _movesById = new Map(_movesCache.map(m => [m.id, m]));
  return _movesCache;
}

export async function getMoveById(id: string): Promise<Move | undefined> {
  if (!_movesById) await getAllMoves();
  return _movesById!.get(id);
}

export async function getMovesByIds(ids: string[]): Promise<Move[]> {
  const moves = await getAllMoves();
  const map = new Map(moves.map(m => [m.id, m]));
  return ids.map(id => map.get(id)).filter((m): m is Move => m !== undefined);
}