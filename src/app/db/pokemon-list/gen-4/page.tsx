import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Generation 4 (Sinnoh) - Pokémon GO Database",
  description: "All Generation 4 Pokémon from the Sinnoh region. Browse stats, moves, evolutions, and max CP for Gen 4 Pokémon.",
};

export default function Gen4Page() {
  const allPokemon = getAllPokemon();
  const gen4Pokemon = allPokemon.filter(p => p.generation === 4 && p.pokedexNumber >= 387 && p.pokedexNumber <= 493);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/30 text-yellow-400 text-sm font-bold">Gen 4</span>
                  Generation 4 (Sinnoh)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #387–493 · {gen4Pokemon.length} Pokémon</p>
              </div>
              <Link href="/pokedex?gen=4" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {gen4Pokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}