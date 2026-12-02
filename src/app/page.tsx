import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { FormBadge } from "@/components/ui/FormSelect";
import { DropdownMenu, SearchInput, LanguageSelector } from "@/components/ui/SharedComponents";

export const metadata: Metadata = {
  title: "GO Companion – Pokémon GO Database & Tools",
  description: "Complete Pokémon GO companion with accurate Pokedex, IV calculator, tier lists, raid counters, PvP rankings, and type charts. All data sourced from the official GameMaster.",
  keywords: ["Pokémon GO", "Pokedex", "Pokémon GO Database", "IV Calculator", "Raid Counters", "Type Chart", "PvP Rankings", "Pokemon GO Tier Lists"],
  openGraph: {
    title: "GO Companion – Pokémon GO Database & Tools",
    description: "Complete Pokémon GO companion with accurate Pokedex, IV calculator, tier lists, raid counters, and type charts.",
    type: "website",
    locale: "en_US",
    siteName: "GO Companion",
  },
};

const LEGENDARY_BIRDS = [
  { pokedexNumber: 144, name: "Articuno", types: ["ice", "flying"] },
  { pokedexNumber: 145, name: "Zapdos", types: ["electric", "flying"] },
  { pokedexNumber: 146, name: "Moltres", types: ["fire", "flying"] },
];

const LEGENDARY_POKEMON = [
  { pokedexNumber: 150, name: "Mewtwo", types: ["psychic"] },
  { pokedexNumber: 243, name: "Raikou", types: ["electric"] },
  { pokedexNumber: 244, name: "Entei", types: ["fire"] },
  { pokedexNumber: 245, name: "Suicune", types: ["water"] },
  { pokedexNumber: 249, name: "Lugia", types: ["psychic", "flying"] },
  { pokedexNumber: 250, name: "Ho-Oh", types: ["fire", "flying"] },
  { pokedexNumber: 382, name: "Kyogre", types: ["water"] },
  { pokedexNumber: 383, name: "Groudon", types: ["ground"] },
  { pokedexNumber: 384, name: "Rayquaza", types: ["dragon", "flying"] },
  { pokedexNumber: 483, name: "Dialga", types: ["steel", "dragon"] },
  { pokedexNumber: 484, name: "Palkia", types: ["water", "dragon"] },
  { pokedexNumber: 487, name: "Giratina", types: ["ghost", "dragon"] },
];

const MYTHICAL_POKEMON = [
  { pokedexNumber: 151, name: "Mew", types: ["psychic"] },
  { pokedexNumber: 251, name: "Celebi", types: ["psychic", "grass"] },
  { pokedexNumber: 385, name: "Jirachi", types: ["steel", "psychic"] },
  { pokedexNumber: 386, name: "Deoxys", types: ["psychic"] },
  { pokedexNumber: 491, name: "Darkrai", types: ["dark"] },
  { pokedexNumber: 493, name: "Arceus", types: ["normal"] },
];

const SHARK_ITEMS = [
  "Gengar", "Machamp", "Alakazam", "Golem", "Rhydon", "Snorlax", "Lapras", "Dragonite", 
  "Tyranitar", "Metagross", "Salamence", "Garchomp", "Abomasnow", "Rhyperior", 
  "Mamoswine", "Electivire", "Magmortar", "Porygon-Z", "Gallade", "Probopass", 
  "Dusknoir", "Froslass"
];

const POKEDEX_TOOLS = [
  { icon: "📖", label: "Complete Pokedex", href: "/pokedex", description: "Browse all Pokemon with stats, forms, evolutions, and moves" },
  { icon: "⚔️", label: "Type Chart", href: "/type-chart", description: "Interactive 18x18 type matchup matrix" },
  { icon: "🧮", label: "IV Calculator", href: "/iv-calculator", description: "Calculate exact IVs from CP, HP, and Stardust" },
  { icon: "📊", label: "DPS/TDO Calculator", href: "/db/best/attackers-per-type", description: "Compare attackers by type with damage calculations" },
  { icon: "🏆", label: "Tier Lists", href: "/db/best/raid-attackers", description: "Best attackers, defenders, and PvP rankings" },
];

export default function HomePage() {
  const allPokemon = getAllPokemon();
  const featuredPokemon = allPokemon.slice(0, 24);

  // Build a lookup from pokedexNumber -> Pokemon entry for correct links
  const pokemonByDex = new Map<number, { id: string; name: string; form: string; pokedexNumber: number }>();
  for (const p of allPokemon) {
    if (!pokemonByDex.has(p.pokedexNumber)) {
      pokemonByDex.set(p.pokedexNumber, { id: p.id, name: p.name, form: p.form, pokedexNumber: p.pokedexNumber });
    }
  }

  // Helper to get the correct detail link for a Pokemon by pokedex number
  const getPokemonLink = (pokedexNumber: number): string => {
    const entry = pokemonByDex.get(pokedexNumber);
    return entry ? `/pokedex/${entry.id}` : `/pokedex/${pokedexNumber}`;
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      {/* Header with Navigation */}
      <header className="sticky top-0 z-50 bg-slate-950/95 backdrop-blur-md border-b border-white/10">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold text-white">
              <span className="text-yellow-400">⚡</span>
              <span>GO Companion</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <DropdownMenu label="Pokemon" items={[
                { label: "Pokedex", href: "/pokedex" },
                { label: "Type Chart", href: "/type-chart" },
                { label: "IV Calculator", href: "/iv-calculator" },
                { label: "Shiny Pokemon", href: "/shiny" },
                { label: "Mega Pokemon", href: "/mega" },
              ]} />
              <DropdownMenu label="Raids" items={[
                { label: "Raid Bosses", href: "/raid-bosses" },
                { label: "Best Attackers", href: "/db/best/raid-attackers" },
                { label: "Best Defenders", href: "/db/best/gym-defenders" },
                { label: "Counters", href: "/db/raid-counters" },
              ]} />
              <DropdownMenu label="PvP" items={[
                { label: "Great League", href: "/db/best/great-league" },
                { label: "Ultra League", href: "/db/best/ultra-league" },
                { label: "Master League", href: "/db/best/master-league" },
                { label: "Predominant League", href: "/db/best/predominant-league" },
              ]} />
              <DropdownMenu label="Tools" items={[
                { label: "CP Calculator", href: "/iv-calculator" },
                { label: "DPS/TDO Calculator", href: "/db/tools/compare" },
                { label: "Type Chart", href: "/type-chart" },
                { label: "Evolution Tools", href: "/db/tools/evolution" },
                { label: "Moves", href: "/moves" },
              ]} />
              <DropdownMenu label="More" items={[
                { label: "Live Events", href: "/events" },
                { label: "News & Updates", href: "/news" },
                { label: "Raid Bosses", href: "/raid-bosses" },
                { label: "Eggs", href: "/eggs" },
                { label: "Type Chart", href: "/type-chart" },
              ]} />
            </nav>

            <div className="flex items-center gap-4">
              <SearchInput />
              <LanguageSelector />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-12 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl mb-4">
              GO Companion
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto mb-2">
              Complete Pokémon GO Companion. Accurate data directly from the GameMaster. Nothing else.
            </p>
            <p className="text-sm text-gray-500 max-w-2xl mx-auto mb-8">
              This site is not affiliated with Niantic, The Pokémon Company, or Nintendo. All data is sourced from the official Pokémon GO GameMaster and other publicly available sources.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/db" className="btn-primary text-lg px-8 py-3">
                🔍 Explore Pokedex
              </Link>
              <Link href="/iv-calculator" className="btn-secondary text-lg px-8 py-3">
                🧮 IV Calculator
              </Link>
            </div>
          </div>
        </section>

        {/* Quick Stats */}
        <section className="py-8 border-b border-white/10">
          <div className="container-main">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="card p-4 text-center">
                <p className="text-3xl font-bold text-yellow-400">{allPokemon.length}</p>
                <p className="text-sm text-gray-400">Pokemon Forms</p>
              </div>
              <div className="card p-4 text-center">
                <p className="text-3xl font-bold text-green-400">{allPokemon.filter(p => p.isShadow).length}</p>
                <p className="text-sm text-gray-400">Shadow Pokemon</p>
              </div>
              <div className="card p-4 text-center">
                <p className="text-3xl font-bold text-purple-400">{allPokemon.filter(p => p.isMega).length}</p>
                <p className="text-sm text-gray-400">Mega Pokemon</p>
              </div>
              <div className="card p-4 text-center">
                <p className="text-3xl font-bold text-blue-400">{allPokemon.filter(p => p.isDynamax).length}</p>
                <p className="text-sm text-gray-400">Dynamax Pokemon</p>
              </div>
              <div className="card p-4 text-center">
                <p className="text-3xl font-bold text-orange-400">{allPokemon.filter(p => p.shinyAvailable).length}</p>
                <p className="text-sm text-gray-400">Shiny Available</p>
              </div>
            </div>
          </div>
        </section>

        {/* Main Navigation */}
        <section className="py-8 border-b border-white/10">
          <div className="container-main">
            <h2 className="text-2xl font-bold mb-6 text-center">Explore Pokemon GO Data</h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {POKEDEX_TOOLS.map((tool) => (
                <Link key={tool.href} href={tool.href} className="card p-4 text-center hover:bg-white/10 transition-colors">
                  <div className="text-3xl mb-2">{tool.icon}</div>
                  <h3 className="font-medium text-sm mb-1">{tool.label}</h3>
                  <p className="text-xs text-gray-400">{tool.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Pokemon */}
        <section className="py-8">
          <div className="container-main">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold">Featured Pokemon</h2>
                <p className="text-gray-400 mt-1">Top competitive Pokemon from each generation</p>
              </div>
              <Link href="/pokedex" className="btn-secondary">
                View All →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {featuredPokemon.map((pokemon) => (
                <Link
                  key={pokemon.id}
                  href={`/pokedex/${pokemon.id}`}
                  className="card"
                >
                  <div className="relative aspect-square mb-3">
                    <img
                      src={pokemon.customSpriteUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`}
                      alt={pokemon.name}
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap mb-1">
                      <p className="font-medium capitalize">{pokemon.name}</p>
                      <FormBadge form={pokemon.form} id={pokemon.id} />
                    </div>
                    <div className="flex justify-center gap-1 mb-2">
                      {pokemon.types.map((t) => (
                        <TypeBadge key={t} type={t as any} size="xs" variant="pill" />
                      ))}
                    </div>
                    <div className="text-xs text-gray-500 font-mono">#{pokemon.pokedexNumber.toString().padStart(3, "0")}</div>
                    <div className="text-xs text-gray-500 font-mono">Max CP: {pokemon.maxCP.toLocaleString()}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Tier Lists */}
        <section className="py-8 bg-slate-900/50 border-y border-white/5">
          <div className="container-main">
            <h2 className="text-2xl font-bold mb-6 text-center">Quick Access</h2>
            <div className="grid md:grid-cols-3 gap-6">
              <Link href="/db/best/raid-attackers" className="card p-6 text-center group">
                <div className="text-4xl mb-3">⚔️</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Best Attackers</h3>
                <p className="text-gray-400 text-sm leading-relaxed">Raid Attackers Tier List ranked by DPS and TDO</p>
              </Link>
              <Link href="/db/best/great-league" className="card p-6 text-center group">
                <div className="text-4xl mb-3">🏆</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Great League</h3>
                <p className="text-gray-400 text-sm leading-relaxed">PvP Great League Tier List for 1500 CP cap</p>
              </Link>
              <Link href="/type-chart" className="card p-6 text-center group">
                <div className="text-4xl mb-3">📊</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Type Chart</h3>
                <p className="text-gray-400 text-sm leading-relaxed">Interactive 18×18 super-effective matchup chart</p>
              </Link>
            </div>
          </div>
        </section>

        {/* Legendary/Mythical Pokemon Section */}
        <section className="py-8">
          <div className="container-main">
            <h2 className="text-2xl font-bold mb-2">Legendary & Mythical Pokemon</h2>
            <p className="text-gray-400 mb-6">The most powerful Pokemon in the game</p>

            <div className="mb-8">
              <h3 className="text-xl font-semibold mb-4 text-red-400">Legendary Birds</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {LEGENDARY_BIRDS.map((pokemon) => (
                  <Link
                    key={pokemon.pokedexNumber}
                    href={getPokemonLink(pokemon.pokedexNumber)}
                    className="card text-center"
                  >
                    <div className="relative aspect-square mb-2">
                      <img
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`}
                        alt={pokemon.name}
                        style={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-sm capitalize">{pokemon.name}</p>
                      <div className="flex justify-center gap-1 mt-1">
                        {pokemon.types.map((t) => (
                          <TypeBadge key={t} type={t as any} size="xs" variant="pill" />
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mb-8">
              <h3 className="text-xl font-semibold mb-4 text-blue-400">Legendary Pokemon</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {LEGENDARY_POKEMON.map((pokemon) => (
                  <Link
                    key={pokemon.pokedexNumber}
                    href={getPokemonLink(pokemon.pokedexNumber)}
                    className="card text-center"
                  >
                    <div className="relative aspect-square mb-2">
                      <img
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`}
                        alt={pokemon.name}
                        style={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-sm capitalize">{pokemon.name}</p>
                      <div className="flex justify-center gap-1 mt-1">
                        {pokemon.types.map((t) => (
                          <TypeBadge key={t} type={t as any} size="xs" variant="pill" />
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mb-8">
              <h3 className="text-xl font-semibold mb-4 text-purple-400">Mythical Pokemon</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {MYTHICAL_POKEMON.map((pokemon) => (
                  <Link
                    key={pokemon.pokedexNumber}
                    href={getPokemonLink(pokemon.pokedexNumber)}
                    className="card text-center"
                  >
                    <div className="relative aspect-square mb-2">
                      <img
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`}
                        alt={pokemon.name}
                        style={{ width: "100%", height: "100%", objectFit: "contain" }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="font-medium text-sm capitalize">{pokemon.name}</p>
                      <div className="flex justify-center gap-1 mt-1">
                        {pokemon.types.map((t) => (
                          <TypeBadge key={t} type={t as any} size="xs" variant="pill" />
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* About Data */}
        <section className="py-8 bg-slate-900/50 border-y border-white/10">
          <div className="container-main text-center">
            <h2 className="text-2xl font-bold mb-4">About the Data</h2>
            <p className="text-gray-400 max-w-2xl mx-auto mb-8">
              All data is sourced directly from the official Pokémon GO GameMaster and other publicly available APIs. 
              This site is not affiliated with Niantic, The Pokémon Company, or Nintendo.
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-500">
              <a href="https://github.com/PokeMiners/game_masters" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PokeMiners GameMaster</a>
              <span>•</span>
              <a href="https://pokeapi.co" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PokeAPI</a>
              <span>•</span>
              <a href="https://github.com/pvpoke" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PvPoke</a>
              <span>•</span>
              <a href="https://pogoapi.net" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PoGoAPI</a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-white/10 py-12 px-4">
        <div className="container-main">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <h4 className="font-semibold mb-4">GO Companion</h4>
              <p className="text-gray-400 text-sm mb-4">
                Your complete Pokémon GO companion with accurate data sourced from the official GameMaster and public APIs.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><Link href="/pokedex" className="hover:text-white">Pokedex</Link></li>
                <li><Link href="/type-chart" className="hover:text-white">Type Chart</Link></li>
                <li><Link href="/iv-calculator" className="hover:text-white">IV Calculator</Link></li>
                <li><Link href="/db" className="hover:text-white">Database</Link></li>
                <li><Link href="/db/best/raid-attackers" className="hover:text-white">Tier Lists</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Features</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><Link href="/db/best/great-league" className="hover:text-white">Great League</Link></li>
                <li><Link href="/db/best/ultra-league" className="hover:text-white">Ultra League</Link></li>
                <li><Link href="/db/best/master-league" className="hover:text-white">Master League</Link></li>
                <li><Link href="/db/best/attackers-per-type" className="hover:text-white">Per Type Attackers</Link></li>
                <li><Link href="/db/best/dynamax-attackers-per-type" className="hover:text-white">Dynamax Attackers</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Pokemon Data</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><Link href="/db/pokemon-list/gen-1" className="hover:text-white">Gen 1 (Kanto)</Link></li>
                <li><Link href="/db/pokemon-list/gen-5" className="hover:text-white">Gen 5 (Unova)</Link></li>
                <li><Link href="/db/pokemon-list/gen-8" className="hover:text-white">Gen 8 (Galar)</Link></li>
                <li><Link href="/db/pokemon-list/gen-9" className="hover:text-white">Gen 9 (Paldea)</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 mt-8 pt-6 text-center text-sm text-gray-500">
            <p>Pokémon GO is a trademark of Nintendo / Creatures Inc. / The Pokémon Company.</p>
            <p className="mt-1">© 2026 GO Companion. This site is not affiliated with Niantic, The Pokémon Company, or Nintendo.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}