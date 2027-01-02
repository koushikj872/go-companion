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

const EXPLORE_GOALS = [
  {
    icon: "🏆",
    label: "Top Raid Attackers",
    href: "/db/best/raid-attackers",
    description: "Best Pokémon by type with Tier SS–C rankings, Weather & Party Power",
    accent: "border-yellow-500/25 hover:border-yellow-400/60 from-yellow-500/10",
  },
  {
    icon: "⚔️",
    label: "Live Raid Counters",
    href: "/raid-counters",
    description: "Exact counters, TTW & trainer estimates for today's active raid bosses",
    accent: "border-rose-500/25 hover:border-rose-400/60 from-rose-500/10",
  },
  {
    icon: "🥚",
    label: "Egg Pool Updates",
    href: "/eggs",
    description: "Current 2, 5, 7, 10 & 12 km hatches with rarity tiers & shiny flags",
    accent: "border-emerald-500/25 hover:border-emerald-400/60 from-emerald-500/10",
  },
  {
    icon: "🥇",
    label: "PvP League Rankings",
    href: "/db/pvp",
    description: "Great, Ultra & Master League rankings auto-synced from PvPoke",
    accent: "border-sky-500/25 hover:border-sky-400/60 from-sky-500/10",
  },
  {
    icon: "🛡️",
    label: "Gym Defenders",
    href: "/db/best/gym-defenders",
    description: "Eligible gym walls ranked by doubled HP, bulk & defender AI DPS",
    accent: "border-purple-500/25 hover:border-purple-400/60 from-purple-500/10",
  },
  {
    icon: "🧮",
    label: "IV Calculator & Tools",
    href: "/iv-calculator",
    description: "Reverse CP/HP/Dust checker, PvP IV Rank #1–#4096 & cleanup strings",
    accent: "border-amber-500/25 hover:border-amber-400/60 from-amber-500/10",
  },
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
      <section className="relative overflow-hidden py-12 sm:py-16 border-b border-white/10 bg-slate-950">
        {/* Subtle atmospheric lighting & grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 55% at 50% 0%, rgba(250, 204, 21, 0.14) 0%, rgba(56, 189, 248, 0.08) 42%, rgba(2, 6, 23, 0) 78%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="container-main relative text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/25 bg-yellow-400/10 px-3 py-1 text-[11px] font-semibold text-yellow-200 mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live-synced Raids, Eggs, Events &amp; PvP Rankings</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl mb-3 bg-gradient-to-b from-white via-white to-slate-300 bg-clip-text text-transparent">
            GO Companion
          </h1>
          <p className="text-base sm:text-lg text-gray-300 max-w-2xl mx-auto mb-2">
            Pokédex, Top Raid Attackers, Live Counters, Move Pool &amp; Plus Moves, Egg Updates, PvP Rankings &amp; IV Calculator.
          </p>
          <p className="text-xs text-gray-500 max-w-xl mx-auto mb-6">
            Free &amp; ad-free fan project powered by GameMaster, PokeAPI, GameInfo, Bulbapedia, LeekDuck &amp; PvPoke. Not affiliated with Niantic, The Pokémon Company, or Nintendo.
          </p>
          <div className="max-w-lg mx-auto mb-6">
            <SearchInput placeholder="Search Pokémon, #150, Mega, Shadow, or form…" className="w-full" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <Link href="/db/best/raid-attackers" className="btn-primary text-sm px-5 py-2.5 shadow-lg shadow-yellow-500/15 gap-1.5">
              <span>🏆</span>
              <span>Top Raid Attackers</span>
            </Link>
            <Link href="/raid-counters" className="btn-secondary text-sm px-5 py-2.5 border border-white/10 gap-1.5">
              <span>⚔️</span>
              <span>Live Raid Counters</span>
            </Link>
            <Link href="/eggs" className="btn-secondary text-sm px-5 py-2.5 border border-white/10 gap-1.5">
              <span>🥚</span>
              <span>Egg Pool Updates</span>
            </Link>
            <Link href="/pokedex" className="btn-secondary text-sm px-5 py-2.5 border border-white/10 gap-1.5">
              <span>📖</span>
              <span>Explore Pokédex</span>
            </Link>
          </div>
        </div>
      </section>

        {/* Quick Stats (clickable filters) */}
        <section className="py-8 border-b border-white/10">
          <div className="container-main">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
              <Link
                href="/pokedex"
                className="card p-4 text-center border-t-2 border-t-yellow-400/70 bg-gradient-to-b from-yellow-500/[0.06] to-transparent hover:-translate-y-0.5 hover:border-yellow-400/50 transition-all group"
              >
                <p className="text-3xl font-extrabold font-mono text-yellow-400 group-hover:scale-105 transition-transform">
                  {allPokemon.length.toLocaleString()}
                </p>
                <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1">Pokémon Forms</p>
                <p className="text-[10px] text-gray-500 mt-0.5">Browse all →</p>
              </Link>
              <Link
                href="/pokedex?shadow=1"
                className="card p-4 text-center border-t-2 border-t-emerald-400/70 bg-gradient-to-b from-emerald-500/[0.06] to-transparent hover:-translate-y-0.5 hover:border-emerald-400/50 transition-all group"
              >
                <p className="text-3xl font-extrabold font-mono text-emerald-400 group-hover:scale-105 transition-transform">
                  {allPokemon.filter((p) => p.isShadow).length.toLocaleString()}
                </p>
                <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1">Shadow Pokémon</p>
                <p className="text-[10px] text-gray-500 mt-0.5">View Shadows →</p>
              </Link>
              <Link
                href="/pokedex?mega=1"
                className="card p-4 text-center border-t-2 border-t-purple-400/70 bg-gradient-to-b from-purple-500/[0.06] to-transparent hover:-translate-y-0.5 hover:border-purple-400/50 transition-all group"
              >
                <p className="text-3xl font-extrabold font-mono text-purple-400 group-hover:scale-105 transition-transform">
                  {allPokemon.filter((p) => p.isMega).length.toLocaleString()}
                </p>
                <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1">Mega Pokémon</p>
                <p className="text-[10px] text-gray-500 mt-0.5">View Megas →</p>
              </Link>
              <Link
                href="/pokedex?max=only"
                className="card p-4 text-center border-t-2 border-t-sky-400/70 bg-gradient-to-b from-sky-500/[0.06] to-transparent hover:-translate-y-0.5 hover:border-sky-400/50 transition-all group"
              >
                <p className="text-3xl font-extrabold font-mono text-sky-400 group-hover:scale-105 transition-transform">
                  {allPokemon.filter((p) => p.isDynamax).length.toLocaleString()}
                </p>
                <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1">Dynamax &amp; G-Max</p>
                <p className="text-[10px] text-gray-500 mt-0.5">Max Pokédex →</p>
              </Link>
              <Link
                href="/pokedex?shiny=1"
                className="card p-4 text-center border-t-2 border-t-orange-400/70 bg-gradient-to-b from-orange-500/[0.06] to-transparent hover:-translate-y-0.5 hover:border-orange-400/50 transition-all group col-span-2 sm:col-span-1"
              >
                <p className="text-3xl font-extrabold font-mono text-orange-400 group-hover:scale-105 transition-transform">
                  {allPokemon.filter((p) => p.shinyAvailable).length.toLocaleString()}
                </p>
                <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1">Shiny Available</p>
                <p className="text-[10px] text-gray-500 mt-0.5">View Shinies →</p>
              </Link>
            </div>
          </div>
        </section>

        {/* Today's Pokémon GO Dashboard */}
        <TodayDashboard />

        {/* Explore by Goal */}
        <section className="py-10 border-b border-white/10">
          <div className="container-main">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white">Explore by Goal</h2>
              <p className="text-sm text-gray-400 mt-1">Jump straight to the tools trainers use most — no hunting through menus.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {EXPLORE_GOALS.map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className={`card p-5 bg-gradient-to-br ${tool.accent} to-transparent border transition-all hover:-translate-y-0.5 group flex items-start gap-3.5`}
                >
                  <div className="text-2xl p-2.5 rounded-xl bg-slate-900/80 border border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                    {tool.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-white group-hover:text-yellow-300 transition-colors">
                      {tool.label}
                    </h3>
                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">{tool.description}</p>
                  </div>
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
                <h2 className="text-2xl font-bold">Featured Pokémon</h2>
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
            <h2 className="text-2xl font-bold mb-2">Legendary &amp; Mythical Pokémon</h2>
            <p className="text-gray-400 mb-6">The most powerful Pokémon in the game</p>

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
              <h3 className="text-xl font-semibold mb-4 text-blue-400">Legendary Pokémon</h3>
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
              <h3 className="text-xl font-semibold mb-4 text-purple-400">Mythical Pokémon</h3>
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