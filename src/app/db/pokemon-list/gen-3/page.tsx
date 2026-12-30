import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Generation 3 (Hoenn) - Pokémon GO Database",
  description: "All Generation 3 Pokémon from the Hoenn region. Browse stats, moves, evolutions, and max CP for Gen 3 Pokémon.",
};

export default function Gen3Page() {
  const allPokemon = getAllPokemon();
  const gen3Pokemon = allPokemon.filter(p => p.generation === 3 && p.pokedexNumber >= 252 && p.pokedexNumber <= 386);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/30 text-yellow-400 text-sm font-bold">Gen 3</span>
                  Generation 3 (Hoenn)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #252–386 · {gen3Pokemon.length} Pokémon</p>
              </div>
              <Link href="/pokedex?gen=3" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {gen3Pokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}