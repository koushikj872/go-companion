export type PokemonType =
  | "normal"
  | "fire"
  | "water"
  | "electric"
  | "grass"
  | "ice"
  | "fighting"
  | "poison"
  | "ground"
  | "flying"
  | "psychic"
  | "bug"
  | "rock"
  | "ghost"
  | "dragon"
  | "dark"
  | "steel"
  | "fairy";

export const ALL_TYPES: PokemonType[] = [
  "normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison",
  "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

export const TYPE_COLORS: Record<PokemonType, { bg: string; text: string; ring: string; hex: string }> = {
  normal:   { bg: "bg-stone-400",   text: "text-stone-50",   ring: "ring-stone-400",   hex: "#A8A77A" },
  fire:     { bg: "bg-orange-500",  text: "text-orange-50",  ring: "ring-orange-500",  hex: "#EE8130" },
  water:    { bg: "bg-sky-500",     text: "text-sky-50",     ring: "ring-sky-500",     hex: "#6390F0" },
  electric: { bg: "bg-yellow-400",  text: "text-yellow-950", ring: "ring-yellow-400",  hex: "#F7D02C" },
  grass:    { bg: "bg-green-500",   text: "text-green-50",   ring: "ring-green-500",   hex: "#7AC74C" },
  ice:      { bg: "bg-cyan-400",    text: "text-cyan-950",   ring: "ring-cyan-400",    hex: "#96D9D6" },
  fighting: { bg: "bg-red-700",     text: "text-red-50",     ring: "ring-red-700",     hex: "#C22E28" },
  poison:   { bg: "bg-purple-500",  text: "text-purple-50",  ring: "ring-purple-500",  hex: "#A33EA1" },
  ground:   { bg: "bg-amber-600",   text: "text-amber-50",   ring: "ring-amber-600",   hex: "#E2BF65" },
  flying:   { bg: "bg-indigo-400",  text: "text-indigo-50",  ring: "ring-indigo-400",  hex: "#A98FF3" },
  psychic:  { bg: "bg-pink-500",    text: "text-pink-50",    ring: "ring-pink-500",    hex: "#F95587" },
  bug:      { bg: "bg-lime-500",    text: "text-lime-50",    ring: "ring-lime-500",    hex: "#A6B91A" },
  rock:     { bg: "bg-stone-600",   text: "text-stone-50",   ring: "ring-stone-600",   hex: "#B6A136" },
  ghost:    { bg: "bg-indigo-700",  text: "text-indigo-50",  ring: "ring-indigo-700",   hex: "#735797" },
  dragon:   { bg: "bg-violet-700",  text: "text-violet-50",  ring: "ring-violet-700",   hex: "#6F35FC" },
  dark:     { bg: "bg-zinc-700",    text: "text-zinc-50",    ring: "ring-zinc-700",    hex: "#705746" },
  steel:    { bg: "bg-slate-500",   text: "text-slate-50",   ring: "ring-slate-500",   hex: "#B7B7CE" },
  fairy:    { bg: "bg-rose-400",    text: "text-rose-50",    ring: "ring-rose-400",    hex: "#D685AD" },
};

export const TYPE_HEX: Record<PokemonType, string> = Object.fromEntries(
  ALL_TYPES.map((t) => [t, TYPE_COLORS[t].hex])
) as Record<PokemonType, string>;

export type WeatherCondition =
  | "clear" | "rainy" | "partly_cloudy" | "cloudy" | "windy" | "snow" | "fog";

export const WEATHER_LABELS: Record<WeatherCondition, string> = {
  clear: "Clear", rainy: "Rainy", partly_cloudy: "Partly Cloudy", cloudy: "Cloudy",
  windy: "Windy", snow: "Snow", fog: "Fog",
};

export const GAME_TYPE_MAP: Record<string, PokemonType> = {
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

export function gameTypeToPokemonType(s: string | undefined | null): PokemonType | null {
  if (!s) return null;
  return GAME_TYPE_MAP[s] ?? null;
}

export interface PokemonBase {
  id: string;
  pokedexNumber: number;
  name: string;
  generation: number;
  types: PokemonType[];
  baseAttack: number;
  baseDefense: number;
  baseStamina: number;
  shinyAvailable: boolean;
  buddyDistanceKm: number;
  heightM: number;
  weightKg: number;
  captureRate: number;
  fleeRate: number;
  fastMoveIds: string[];
  chargedMoveIds: string[];
  eliteMoveIds: string[];
  evolvesFrom?: string;
  evolvesTo: string[];
  candyToEvolve?: number;
  familyId: string;
}

export interface MoveData {
  id: string;
  name: string;
  type: PokemonType;
  power: number;
  energyDelta: number;
  durationMs: number;
  damageWindowStartMs: number;
  damageWindowEndMs: number;
  moveType: "fast" | "charged";
}
