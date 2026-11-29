import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { SearchInput, LanguageSelector } from "@/components/ui/SharedComponents";

export const metadata: Metadata = {
  title: "Generation 6 (Kalos) - Pokémon GO Database",
  description: "All Generation 6 Pokémon from the Kalos region. Browse stats, moves, evolutions, and max CP for Gen 6 Pokémon.",
};

export default function Gen6Page() {
  const allPokemon = getAllPokemon();
  const gen6Pokemon = allPokemon.filter(p => p.generation === 6 && p.pokedexNumber >= 650 && p.pokedexNumber <= 721);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <header className="sticky top-0 z-50 bg-slate-950/95 backdrop-blur-md border-b border-white/10">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <Link href="/db" className="flex items-center gap-2 text-xl font-bold text-white">
              <img src="/go-hub-logo-minimal.svg" alt="Logo" className="w-8 h-8" />
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              <Link href="/db" className="text-gray-300 hover:text-white">Database</Link>
              <Link href="/" className="text-gray-300 hover:text-white">News</Link>
              <Link href="/guides" className="text-gray-300 hover:text-white">Guides</Link>
              <Link href="/pvp" className="text-gray-300 hover:text-white">PvP</Link>
              <Link href="/events" className="text-gray-300 hover:text-white">Events</Link>
              <Link href="/db/tools" className="text-gray-300 hover:text-white">Tools</Link>
            </nav>
            <div className="flex items-center gap-4">
              <SearchInput />
              <LanguageSelector />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="section-title flex items-center gap-3">
                  <img src="/images/pokedex-icons/pokedex-kalos.webp" alt="Gen 6" className="w-10 h-10" />
                  Generation 6 (Kalos)
                </h1>
                <p className="text-gray-400 mt-2">Pokédex #650–721 · {gen6Pokemon.length} Pokémon</p>
              </div>
              <Link href="/db/pokemon-list" className="btn-secondary">All Generations</Link>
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

      <footer className="bg-slate-900 border-t border-white/10 py-8 px-4">
        <div className="container-main text-center">
          <Link href="/db" className="inline-flex items-center gap-2 text-xl font-bold text-white mb-4">
            <img src="/go-hub-logo-minimal.svg" alt="Logo" className="w-8 h-8" />
          </Link>
          <p className="text-gray-500 text-sm">
            © 2026. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}