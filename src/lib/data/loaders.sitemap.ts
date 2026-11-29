import 'server-only';
import { readFileSync } from "fs";
import { join } from "path";
import { Pokemon } from "./types";

const POKEMON_PATH = join(process.cwd(), "public", "data", "processed", "pokemon.json");

let _pokemonCache: Pokemon[] | null = null;

export function getAllPokemon(): Pokemon[] {
  if (_pokemonCache) return _pokemonCache;
  const raw = readFileSync(POKEMON_PATH, "utf-8");
  _pokemonCache = JSON.parse(raw) as Pokemon[];
  return _pokemonCache;
}