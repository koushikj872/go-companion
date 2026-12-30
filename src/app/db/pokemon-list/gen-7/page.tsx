import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Generation 7 (Alola) - Pokémon GO Database",
  description: "All Generation 7 Pokémon from the Alola region. Browse stats, moves, evolutions, and max CP for Gen 7 Pokémon.",
};

export default function Gen7Page() {
  const allPokemon = getAllPokemon();
  const gen7Pokemon = allPokemon.filter(p => p.generation === 7 && p.pokedexNumber >= 722 && p.pokedexNumber <= 809);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/30 text-yellow-400 text-sm font-bold">Gen 7</span>
                  Generation 7 (Alola)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #722–809 · {gen7Pokemon.length} Pokémon</p>
              </div>
              <Link href="/pokedex?gen=7" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {gen7Pokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}