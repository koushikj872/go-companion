import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Generation 6 (Kalos) - Pokémon GO Database",
  description: "All Generation 6 Pokémon from the Kalos region. Browse stats, moves, evolutions, and max CP for Gen 6 Pokémon.",
};

export default function Gen6Page() {
  const allPokemon = getAllPokemon();
  const gen6Pokemon = allPokemon.filter(p => p.generation === 6 && p.pokedexNumber >= 650 && p.pokedexNumber <= 721);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/30 text-yellow-400 text-sm font-bold">Gen 6</span>
                  Generation 6 (Kalos)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #650–721 · {gen6Pokemon.length} Pokémon</p>
              </div>
              <Link href="/pokedex?gen=6" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {gen6Pokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}