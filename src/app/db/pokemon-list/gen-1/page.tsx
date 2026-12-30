import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Generation 1 (Kanto) - Pokémon GO Database",
  description: "All Generation 1 Pokémon from the Kanto region. Browse stats, moves, evolutions, and max CP for Gen 1 Pokémon.",
};

export default function Gen1Page() {
  const allPokemon = getAllPokemon();
  const gen1Pokemon = allPokemon.filter(p => p.generation === 1 && p.pokedexNumber >= 1 && p.pokedexNumber <= 151);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/30 text-yellow-400 text-sm font-bold">Gen 1</span>
                  Generation 1 (Kanto)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #1–151 · {gen1Pokemon.length} Pokémon</p>
              </div>
              <Link href="/pokedex?gen=1" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {gen1Pokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}