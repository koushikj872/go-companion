import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { FormBadge } from "@/components/ui/FormSelect";
import { SearchInput } from "@/components/ui/SharedComponents";
import { TodayDashboard } from "@/components/ui/TodayDashboard";

// Curated iconic Pokémon — 2 per generation (Gen 1–9 = 18 cards)
const FEATURED_DEX_NUMBERS = [
  6, 150,   // Gen 1: Charizard, Mewtwo
  248, 249, // Gen 2: Tyranitar, Lugia
  384, 376, // Gen 3: Rayquaza, Metagross
  445, 448, // Gen 4: Garchomp, Lucario
  635, 643, // Gen 5: Hydreigon, Reshiram
  658, 700, // Gen 6: Greninja, Sylveon
  778, 791, // Gen 7: Mimikyu, Solgaleo
  888, 887, // Gen 8: Zacian, Dragapult
  979, 1000 // Gen 9: Annihilape, Gholdengo
];

export const metadata: Metadata = {
  title: {
    absolute: "GO Companion | Pokédex, Raid Counters, Events & PvP",
  },
  description: "Free Pokémon GO companion with Pokédex, Live Raid Counters, Move Pool & Plus Moves, Events, Raid Bosses, IV Calculator, Type Chart, and PvP rankings.",
  keywords: ["Pokémon GO", "Pokédex", "Pokémon GO Database", "IV Calculator", "Raid Counters", "Move Pool", "Type Chart", "PvP Rankings", "Pokemon GO Tier Lists"],
  openGraph: {
    title: "GO Companion | Pokédex, Raid Counters, Events & PvP",
    description: "Free Pokémon GO companion with Pokédex, Live Raid Counters, Move Pool & Plus Moves, Events, IV Calculator, and Type Chart.",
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

  // Build a lookup from pokedexNumber -> base Pokemon entry for correct links & Featured Gen 1-9 grid
  const pokemonByDex = new Map<number, (typeof allPokemon)[number]>();
  for (const p of allPokemon) {
    if (!p.isShadow && !p.isMega && !p.isDynamax && !p.isGigantamax && !pokemonByDex.has(p.pokedexNumber)) {
      pokemonByDex.set(p.pokedexNumber, p);
    }
  }
  for (const p of allPokemon) {
    if (!pokemonByDex.has(p.pokedexNumber)) {
      pokemonByDex.set(p.pokedexNumber, p);
    }
  }

  const featuredPokemon = FEATURED_DEX_NUMBERS
    .map((dex) => pokemonByDex.get(dex))
    .filter((p): p is (typeof allPokemon)[number] => Boolean(p));

  // Helper to get the correct detail link for a Pokemon by pokedex number
  const getPokemonLink = (pokedexNumber: number): string => {
    const entry = pokemonByDex.get(pokedexNumber);
    return entry ? `/pokedex/${entry.id}` : `/pokedex/${pokedexNumber}`;
  };

  return (
    <div className="bg-slate-950 text-white">
      {/* Hero Section */}
      <section className="py-10 sm:py-14 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-b border-white/10">
        <div className="container-main text-center">
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl mb-3">
            GO Companion
          </h1>
          <p className="text-base sm:text-xl text-gray-300 max-w-2xl mx-auto mb-2">
            Pokédex, Live Raid Counters, Move Pool &amp; Plus Moves, Events, PvP Rankings &amp; IV Calculator.
          </p>
          <p className="text-xs sm:text-sm text-gray-500 max-w-2xl mx-auto mb-6">
            Fan-made project powered by GameMaster, PokeAPI, GameInfo, Bulbapedia, LeekDuck &amp; PvPoke. Not affiliated with Niantic, The Pokémon Company, or Nintendo.
          </p>
          <div className="max-w-md mx-auto mb-6">
            <SearchInput placeholder="Search Pokémon, #dex, or form…" className="w-full" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/raid-counters" className="btn-primary text-sm sm:text-base px-6 py-2.5">
              ⚔️ Live Raid Counters
            </Link>
            <Link href="/pokedex" className="btn-secondary text-sm sm:text-base px-6 py-2.5">
              🔍 Explore Pokédex
            </Link>
            <Link href="/move-pool" className="btn-secondary text-sm sm:text-base px-6 py-2.5">
              ⚡ Move Pool
            </Link>
          </div>
        </div>
      </section>

        {/* Quick Stats */}
        <section className="py-8 border-b border-white/10">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
              <div className="card p-3 sm:p-4 text-center">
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

        {/* Today's Pokémon GO Dashboard */}
        <TodayDashboard />

        {/* Main Navigation */}
        <section className="py-8 border-b border-white/10">
          <div className="container-main">
            <h2 className="text-2xl font-bold mb-6 text-center">Explore Pokemon GO Data</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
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
                <p className="text-gray-400 mt-1">Iconic Pokémon curated across Generations 1–9</p>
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
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <Link href="/db/best/raid-attackers" className="card p-6 text-center group">
                <div className="text-4xl mb-3">⚔️</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Best Attackers</h3>
                <p className="text-gray-400 text-sm leading-relaxed">Raid Attackers Tier List ranked by eDPS, DPS, and TDO</p>
              </Link>
              <Link href="/db/best/gym-defenders" className="card p-6 text-center group">
                <div className="text-4xl mb-3">🛡️</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Gym Defenders</h3>
                <p className="text-gray-400 text-sm leading-relaxed">Eligible gym tanks ranked by doubled HP, bulk &amp; AI DPS</p>
              </Link>
              <Link href="/db/best/great-league" className="card p-6 text-center group">
                <div className="text-4xl mb-3">🏆</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Great League</h3>
                <p className="text-gray-400 text-sm leading-relaxed">PvP Great League Tier List for 1500 CP cap</p>
              </Link>
              <Link href="/type-chart" className="card p-6 text-center group">
                <div className="text-4xl mb-3">📊</div>
                <h3 className="text-xl font-bold mb-2 group-hover:text-yellow-400 transition-colors">Type Chart</h3>
                <p className="text-gray-400 text-sm leading-relaxed">Interactive 18×18 Pokémon GO multiplier matrix</p>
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
        <section className="py-8 bg-slate-900/50 border-t border-white/10">
          <div className="container-main text-center">
            <h2 className="text-2xl font-bold mb-4">About the Data</h2>
            <p className="text-gray-400 max-w-2xl mx-auto mb-8">
              All data is sourced directly from the official Pokémon GO GameMaster and other publicly available APIs. 
              This site is not affiliated with Niantic, The Pokémon Company, or Nintendo.
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-500">
              <a href="https://github.com/PokeMiners/game_masters" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeMiners GameMaster</a>
              <span>•</span>
              <a href="https://pokeapi.co" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeAPI</a>
              <span>•</span>
              <a href="https://github.com/pvpoke" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PvPoke</a>
              <span>•</span>
              <a href="https://pogoapi.net" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PoGoAPI</a>
            </div>
          </div>
        </section>
    </div>
  );
}