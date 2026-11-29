"use client";

import { useEffect, useState } from "react";
import { Pokemon, Move } from "@/lib/data/types";
import { getAllPokemon, getAllMoves } from "@/lib/data/loaders";

/**
 * Loads the full Pokémon + move dataset in the browser.
 *
 * The site is exported as a static bundle, so the heavy datasets are fetched
 * from the static `/data/processed/*.json` assets instead of being embedded in
 * the React Server Component payload of every page. The fetchers in
 * `@/lib/data/loaders` cache the result, so navigating between pages only
 * downloads the data once.
 */
export function useGameData() {
  const [pokemon, setPokemon] = useState<Pokemon[] | null>(null);
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAllPokemon(), getAllMoves()])
      .then(([pokemonList, moveList]) => {
        if (cancelled) return;
        setPokemon(pokemonList);
        setMoves(moveList);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { pokemon, moves, error, loading: pokemon === null || moves === null };
}
