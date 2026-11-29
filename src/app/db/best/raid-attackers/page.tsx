import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon, getAllMoves } from "@/lib/data/loaders.server";
import { RaidAttackerRankings } from "@/components/ui/RaidAttackerRankings";
import { SearchInput, LanguageSelector } from "@/components/ui/SharedComponents";

export const metadata: Metadata = {
  title: "Best Attackers Tier List | Pokémon GO",
  description: "Complete tier list of the best raid attackers in Pokémon GO with real simulation settings for Weather, Party Power, Shadow bonus, and Megas.",
};

export default function BestAttackersPage() {
  const allPokemon = getAllPokemon();
  const allMoves = getAllMoves();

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
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">
              Best Attackers Tier List
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Complete tier list of the best raid attackers in Pokémon GO. Simulated by Comprehensive DPS, eDPS, TDO, and Equivalent Rating (ER) with STAB, Weather Boost, Party Power, Mega Level, and Shadow multipliers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary">Dynamax &amp; Gigantamax</Link>
              <Link href="/db/best/gym-defenders" className="btn-secondary">Best Defenders</Link>
              <Link href="/db/best/attackers-per-type" className="btn-secondary">Best per Type</Link>
              <Link href="/pokedex" className="btn-secondary">Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <RaidAttackerRankings pokemonList={allPokemon} movesList={allMoves} />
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