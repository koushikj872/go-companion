import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";

export const metadata: Metadata = {
  title: "Fire-type Pokémon - Pokémon GO Database",
  description: "All Fire-type Pokémon in Pokémon GO. Browse stats, moves, evolutions, and max CP for Fire-type Pokémon.",
};

export default function FireTypePage() {
  const allPokemon = getAllPokemon();
  const firePokemon = allPokemon.filter(p => p.types.includes("fire") && p.pokedexNumber > 0);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <span className="px-3 py-1 bg-orange-500 text-orange-50 rounded text-sm font-medium">Fire</span>
                  Fire-type Pokémon
                </h1>
                <p className="text-gray-400 mt-2">{firePokemon.length} Fire-type Pokémon</p>
              </div>
              <Link href="/pokedex?type=fire" className="btn-secondary">Filter in Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
              {firePokemon.map((p) => (
                <PokemonCard key={p.id} pokemon={p} variant="compact" />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}