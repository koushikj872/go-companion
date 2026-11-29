import "server-only";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { PokemonType } from "@/lib/types/game";

export type PvpLeagueKey = "great" | "ultra" | "master";

export type PvpCategoryKey =
  | "overall"
  | "leads"
  | "closers"
  | "switches"
  | "chargers"
  | "attackers"
  | "consistency";

export interface PvpMatchupEntry {
  opponent: string;
  rating: number;
}

export interface PvpCategoryScore {
  rank: number;
  score: number;
}

export interface PvpPokemonEntry {
  rank: number;
  id: string;
  speciesId: string;
  pokedexId: string | null;
  pokedexNumber: number | null;
  name: string;
  spriteUrl: string | null;
  types: PokemonType[];
  isShadow: boolean;
  isMega: boolean;
  isXL: boolean;
  isLegendary: boolean;
  rating: number;
  score: number;
  editorScore: number | null;
  editorNotes: string | null;
  fastMove: string | null;
  fastMoveId: string | null;
  fastMoveType: PokemonType | null;
  fastMoveElite: boolean;
  chargedMove: string | null;
  chargedMoveId: string | null;
  chargedMoveType: PokemonType | null;
  chargedMoveElite: boolean;
  chargedMove2: string | null;
  chargedMove2Id: string | null;
  chargedMove2Type: PokemonType | null;
  chargedMove2Elite: boolean;
  matchups: PvpMatchupEntry[];
  counters: PvpMatchupEntry[];
  stats: {
    product?: number;
    atk?: number;
    def?: number;
    hp?: number;
  };
  cp: number | null;
  level: number | null;
  ivs: { atk: number; def: number; sta: number } | null;
  maxCP: number | null;
  categoryScores?: Partial<Record<Exclude<PvpCategoryKey, "overall">, PvpCategoryScore>>;
}

export interface PvpLeagueData {
  leagueKey: PvpLeagueKey;
  leagueName: string;
  cpCap: number | null;
  generatedAt: string;
  source: string;
  pokemon: PvpPokemonEntry[];
}

export const PVP_LEAGUE_CONFIG: Record<
  PvpLeagueKey,
  { key: PvpLeagueKey; name: string; cpCap: number | null; badge: string; accent: string }
> = {
  great: {
    key: "great",
    name: "Great League",
    cpCap: 1500,
    badge: "1,500 CP Cap",
    accent: "text-sky-400",
  },
  ultra: {
    key: "ultra",
    name: "Ultra League",
    cpCap: 2500,
    badge: "2,500 CP Cap",
    accent: "text-purple-400",
  },
  master: {
    key: "master",
    name: "Master League",
    cpCap: null,
    badge: "No CP Cap (Level 50)",
    accent: "text-yellow-400",
  },
};

const _cache = new Map<string, PvpLeagueData>();

export function isValidPvpLeague(league: string): league is PvpLeagueKey {
  return league === "great" || league === "ultra" || league === "master";
}

export function getPvpLeagueData(leagueKey: string): PvpLeagueData | null {
  const key = leagueKey.toLowerCase();
  if (!isValidPvpLeague(key)) return null;
  if (_cache.has(key)) return _cache.get(key)!;

  const filePath = join(process.cwd(), "scripts", "out", "pvpoke", key, "overall.json");
  if (!existsSync(filePath)) return null;

  const raw = JSON.parse(readFileSync(filePath, "utf8")) as PvpLeagueData;
  _cache.set(key, raw);
  return raw;
}
