import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";

export const metadata: Metadata = {
  title: "Best Attackers per Type",
  description: "Best attackers for each type in Pokémon GO. Find the top Pokémon for every type with DPS, TDO, and optimal movesets.",
};

export default function BestAttackersPerTypePage() {
  const allPokemon = getAllPokemon();
  const types = [
    "normal", "fire", "water", "electric", "grass", "ice",
    "fighting", "poison", "ground", "flying", "psychic", "bug",
    "rock", "ghost", "dragon", "dark", "steel", "fairy"
  ] as const;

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
              Best Attackers per Type
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Find the best attackers for each type in Pokémon GO. Includes DPS, TDO, and optimal movesets for every type.
            </p>
            <Link href="/db/best/raid-attackers" className="btn-secondary">Best Overall Attackers</Link>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {([
                "normal", "fire", "water", "electric", "grass", "ice",
                "fighting", "poison", "ground", "flying", "psychic", "bug",
                "rock", "ghost", "dragon", "dark", "steel", "fairy"
              ] as const).map((type) => (
                <Link key={type} href={`/db/best/attackers-per-type/${type}`} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-16 h-16 mx-auto mb-3 rounded-lg overflow-hidden">
                    <img src={`/images/icons/ico_${[
                      "normal", "fire", "water", "electric", "grass", "ice",
                      "fighting", "poison", "ground", "flying", "psychic", "bug",
                      "rock", "ghost", "dragon", "dark", "steel", "fairy"
                    ].indexOf(type)}_${type}.webp`} alt={type} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <h3 className="font-semibold text-center group-hover:text-yellow-400 transition-colors capitalize">{type}</h3>
                </Link>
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

function SearchInput() {
  return (
    <div className="relative">
      <input
        type="search"
        placeholder="Search..."
        className="w-64 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus-ring focus:border-yellow-400 pr-10"
      />
      <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    </div>
  );
}

function LanguageSelector() {
  const languages = [
    { code: "en", label: "🇬🇧 English" },
    { code: "de", label: "🇩🇪 German" },
    { code: "es", label: "🇪🇸 Spanish" },
    { code: "pt", label: "🇵🇹 Portuguese" },
    { code: "fr", label: "🇫🇷 French" },
    { code: "nl", label: "🇳🇱 Dutch" },
  ];

  return (
    <div className="relative group">
      <button className="px-3 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors flex items-center gap-1">
        🇬🇧 English
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div className="absolute right-0 top-full mt-2 w-40 bg-slate-900 border border-white/10 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
        <div className="py-2">
          {languages.map((lang) => (
            <Link key={lang.code} href={`/${lang.code}`} className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors">
              {lang.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}