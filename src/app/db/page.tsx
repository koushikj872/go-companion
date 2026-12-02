import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { SearchInput, LanguageSelector, DropdownMenu } from "@/components/ui/SharedComponents";

export const metadata: Metadata = {
  title: "Pokémon GO Database – All Pokémon, Moves, Stats, Counters and IVs",
  description: "Explore the ultimate Pokémon GO database. All the Pokémon stats, moves, counters, sprites, and where to find them. Catch'em all with our comprehensive guide.",
};

const GENERATIONS: Array<{ value: number; label: string; region: string; icon: string; range: string; href: string }> = [
  { value: 1, label: "Generation 1", region: "Kanto region", icon: "/images/pokedex-icons/pokedex-kanto.webp", range: "1–151", href: "/db/pokemon-list/gen-1" },
  { value: 2, label: "Generation 2", region: "Johto region", icon: "/images/pokedex-icons/pokedex-johto.webp", range: "152–251", href: "/db/pokemon-list/gen-2" },
  { value: 3, label: "Generation 3", region: "Hoenn region", icon: "/images/pokedex-icons/pokedex-hoenn.webp", range: "252–386", href: "/db/pokemon-list/gen-3" },
  { value: 4, label: "Generation 4", region: "Sinnoh region", icon: "/images/pokedex-icons/pokedex-sinnoh.webp", range: "387–493", href: "/db/pokemon-list/gen-4" },
  { value: 5, label: "Generation 5", region: "Unova region", icon: "/images/pokedex-icons/pokedex-unova.webp", range: "494–649", href: "/db/pokemon-list/gen-5" },
  { value: 6, label: "Generation 6", region: "Kalos region", icon: "/images/pokedex-icons/pokedex-kalos.webp", range: "494–649", href: "/db/pokemon-list/gen-6" },
  { value: 7, label: "Generation 7", region: "Alola region", icon: "/images/pokedex-icons/pokedex-alola.webp", range: "650–809", href: "/db/pokemon-list/gen-7" },
  { value: 8, label: "Generation 8", region: "Galar region", icon: "/images/pokedex-icons/pokedex-galar.webp", range: "810–905", href: "/db/pokemon-list/gen-8" },
  { value: 9, label: "Generation 9", region: "Paldea region", icon: "/images/pokedex-icons/pokedex-paldea.webp", range: "906–1025", href: "/db/pokemon-list/gen-9" },
];

const CATEGORIES = [
  { label: "Legendary Pokémon", icon: "/vectors/legendary.svg", href: "/db/pokemon-list/category/legendary" },
  { label: "Mythical Pokémon", icon: "/vectors/mythical.svg", href: "/db/pokemon-list/category/mythical" },
  { label: "Mega Pokémon", icon: "/images/flat-icons/TodayView_Icon_Mega.webp", href: "/db/pokemon-list/category/mega" },
  { label: "Dynamax Pokémon", icon: "/images/icons/bread_badge_icon.png", href: "/db/pokemon-list/category/dynamax" },
];

const TYPES: { label: string; icon: string; type: PokemonType; href: string }[] = [
  { label: "Normal", icon: "/images/icons/ico_0_normal.webp", type: "normal", href: "/db/pokemon-list/type-normal" },
  { label: "Fighting", icon: "/images/icons/ico_1_fighting.webp", type: "fighting", href: "/db/pokemon-list/type-fighting" },
  { label: "Flying", icon: "/images/icons/ico_2_flying.webp", type: "flying", href: "/db/pokemon-list/type-flying" },
  { label: "Poison", icon: "/images/icons/ico_3_poison.webp", type: "poison", href: "/db/pokemon-list/type-poison" },
  { label: "Ground", icon: "/images/icons/ico_4_ground.webp", type: "ground", href: "/db/pokemon-list/type-ground" },
  { label: "Rock", icon: "/images/icons/ico_5_rock.webp", type: "rock", href: "/db/pokemon-list/type-rock" },
  { label: "Bug", icon: "/images/icons/ico_6_bug.webp", type: "bug", href: "/db/pokemon-list/type-bug" },
  { label: "Ghost", icon: "/images/icons/ico_7_ghost.webp", type: "ghost", href: "/db/pokemon-list/type-ghost" },
  { label: "Steel", icon: "/images/icons/ico_8_steel.webp", type: "steel", href: "/db/pokemon-list/type-steel" },
  { label: "Fire", icon: "/images/icons/ico_9_fire.webp", type: "fire", href: "/db/pokemon-list/type-fire" },
  { label: "Water", icon: "/images/icons/ico_10_water.webp", type: "water", href: "/db/pokemon-list/type-water" },
  { label: "Grass", icon: "/images/icons/ico_11_grass.webp", type: "grass", href: "/db/pokemon-list/type-grass" },
  { label: "Electric", icon: "/images/icons/ico_12_electric.webp", type: "electric", href: "/db/pokemon-list/type-electric" },
  { label: "Psychic", icon: "/images/icons/ico_13_psychic.webp", type: "psychic", href: "/db/pokemon-list/type-psychic" },
  { label: "Ice", icon: "/images/icons/ico_14_ice.webp", type: "ice", href: "/db/pokemon-list/type-ice" },
  { label: "Dragon", icon: "/images/icons/ico_15_dragon.webp", type: "dragon", href: "/db/pokemon-list/type-dragon" },
  { label: "Dark", icon: "/images/icons/ico_16_dark.webp", type: "dark", href: "/db/pokemon-list/type-dark" },
  { label: "Fairy", icon: "/images/icons/ico_17_fairy.webp", type: "fairy", href: "/db/pokemon-list/type-fairy" },
];

const BEST_PER_TYPE = TYPES;

const BUDDY_DISTANCES = [
  { label: "Buddy distance 1 KM", icon: "/images/icons/TodayView_Icon_Buddy.webp", href: "/db/pokemon-list/buddy-distance/1" },
  { label: "Buddy distance 3 KM", icon: "/images/icons/TodayView_Icon_Buddy.webp", href: "/db/pokemon-list/buddy-distance/3" },
  { label: "Buddy distance 5 KM", icon: "/images/icons/TodayView_Icon_Buddy.webp", href: "/db/pokemon-list/buddy-distance/5" },
  { label: "Buddy distance 20 KM", icon: "/images/icons/TodayView_Icon_Buddy.webp", href: "/db/pokemon-list/buddy-distance/20" },
];

const TOOLS = [
  { label: "CP Calculator", icon: "/vectors/calculator-alt.svg", href: "/db/tools/cp-calculator" },
  { label: "Pokédex", icon: "/vectors/atlas.svg", href: "/db/tools/pokedex" },
  { label: "Community Day Moves", icon: "/vectors/calendar-star.svg", href: "/db/tools/community-day-moves" },
  { label: "Legacy Moves", icon: "/vectors/history.svg", href: "/db/tools/legacy-moves" },
  { label: "Search Strings", icon: "/vectors/search.svg", href: "/db/tools/search-strings" },
  { label: "Shiny Checklist", icon: "/vectors/book-spells.svg", href: "/db/tools/shiny-checklist" },
  { label: "Perfect IV Odds", icon: "/vectors/medal.svg", href: "/db/tools/hundo-odds" },
  { label: "DPS & TDO Comparer", icon: "/vectors/comet.svg", href: "/db/tools/comparer" },
  { label: "Type Chart", icon: "/vectors/table.svg", href: "/db/tools/type-chart" },
  { label: "Mega Boost", icon: "/images/flat-icons/TodayView_Icon_Mega.webp", href: "/db/tools/mega-boost" },
  { label: "Ursaluna Full Moon Tracker", icon: "/vectors/moon.svg", href: "/db/tools/full-moon" },
  { label: "Stickers", icon: "/vectors/box-heart.svg", href: "/db/tools/stickers" },
  { label: "Who's that Pokémon?", icon: "/vectors/gamepad.svg", href: "/db/games/guess" },
];

const MOVES_CATEGORIES = [
  { label: "Fast Attacks (Gym/Raid)", icon: "/images/icons/TodayView_Icon_Raid.webp", href: "/db/moves-list/category-fast" },
  { label: "Charge Attacks (Gym/Raid)", icon: "/images/icons/TodayView_Icon_Raid.webp", href: "/db/moves-list/category-charge" },
  { label: "Fast Attacks (Trainer Battles)", icon: "/images/icons/TodayView_Icon_Battle.webp", href: "/db/moves-list/pvp/category-fast" },
  { label: "Charge Attacks (Trainer Battles)", icon: "/images/icons/TodayView_Icon_Battle.webp", href: "/db/moves-list/pvp/category-charge" },
];

const TIER_LISTS = [
  { label: "Best Attackers Tier List", icon: "/vectors/swords.svg", href: "/db/best/raid-attackers" },
  { label: "Defenders Tier List", icon: "/vectors/shield-alt.svg", href: "/db/best/gym-defenders" },
  { label: "Best Attackers per Type", icon: "/vectors/medal.svg", href: "/db/best/attackers-per-type" },
  { label: "Best Dynamax Attackers per Type", icon: "/images/icons/bread_badge_icon.png", href: "/db/best/dynamax-attackers-per-type" },
];

const PVP_TIER_LISTS = [
  { label: "Great League Tier List", icon: "/images/icons/pogo_great_league.png", href: "/db/best/great-league" },
  { label: "Ultra League Tier List", icon: "/images/icons/pogo_ultra_league.png", href: "/db/best/ultra-league" },
  { label: "Master League Tier List", icon: "/images/icons/pogo_master_league.png", href: "/db/best/master-league" },
];

export default function DatabasePage() {
  const allPokemon = getAllPokemon();
  const featuredPokemon = allPokemon.filter(p => [1, 2, 3, 4, 5, 6, 7, 8, 9].includes(p.generation) && p.pokedexNumber <= 9).slice(0, 12);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/95 backdrop-blur-md border-b border-white/10">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <Link href="/db" className="flex items-center gap-2 text-xl font-bold text-white">
              <img src="/go-hub-logo-minimal.svg" alt="Logo" className="w-8 h-8" />
            </Link>

            <nav className="hidden md:flex items-center gap-6">
              <Link href="/db" className="text-gray-300 hover:text-white">Database</Link>
              <Link href="/news" className="text-gray-300 hover:text-white">News</Link>
              <Link href="/raid-bosses" className="text-gray-300 hover:text-white">Raid Bosses</Link>
              <Link href="/eggs" className="text-gray-300 hover:text-white">Eggs</Link>
              <Link href="/events" className="text-gray-300 hover:text-white">Events</Link>
              <Link href="/db/pvp" className="text-gray-300 hover:text-white">PvP</Link>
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
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">
              Pokémon GO Database
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Explore the ultimate Pokémon GO database. All the Pokémon stats, moves, counters, sprites, and where to find them.
            </p>
            <Link href="/db/pokemon-list" className="btn-primary text-lg px-8 py-3">
              Browse All Pokémon
            </Link>
          </div>
        </section>

        {/* Tier Lists */}
        <section className="py-12">
          <div className="container-main">
            <h2 className="section-title mb-8">Tier Lists</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {TIER_LISTS.map((item) => (
                <Link key={item.href} href={item.href} className="card group h-full flex flex-col">
                  <div className="w-16 h-16 mx-auto mb-4">
                    <img src={item.icon} alt={item.label} className="w-full h-full object-contain" />
                  </div>
                  <h3 className="text-lg font-semibold text-center group-hover:text-yellow-400 transition-colors">{item.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* PvP Tier Lists */}
        <section className="py-12 bg-slate-900/30 border-y border-white/5">
          <div className="container-main">
            <h2 className="section-title mb-8">PvP Tier Lists</h2>
            <p className="text-gray-400 text-center max-w-2xl mx-auto mb-8">
              Find the best Pokémon for Little Cup, Great, Ultra, and Master League, with ranks, tiers, and recommended PvP movesets.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PVP_TIER_LISTS.map((item) => (
                <Link key={item.href} href={item.href} className="card group h-full flex flex-col">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-lg overflow-hidden">
                    <img src={item.icon} alt={item.label} className="w-full h-full object-cover" />
                  </div>
                  <h3 className="text-lg font-semibold text-center group-hover:text-yellow-400 transition-colors">{item.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Best Attackers per Type */}
        <section className="py-12">
          <div className="container-main">
            <h2 className="section-title mb-8">Best Attackers per Type</h2>
            <p className="text-gray-400 text-center max-w-2xl mx-auto mb-8">
              Our comprehensive Best Attackers per Type Lists include top Pokémon GO attackers for each type, including the best moves for each attacker.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {BEST_PER_TYPE.map((item) => (
                <Link key={item.href} href={item.href} className="card group h-full flex flex-col">
                  <div className="flex items-center justify-center mb-3">
                    <img src={item.icon} alt={item.label} className="w-12 h-12" />
                  </div>
                  <h3 className="text-center font-medium group-hover:text-yellow-400 transition-colors">{item.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Pokémon by Generation */}
        <section className="py-12 bg-slate-900/30 border-y border-white/5">
          <div className="container-main">
            <h2 className="section-title mb-8">Pokémon by Generation</h2>
            <p className="text-gray-400 text-center max-w-2xl mx-auto mb-8">
              Discover Pokémon based on the Pokémon Generation (region) they belong to. Discover stats and moves for Pokémon from Gen 1 to Gen 9, from Kanto to Paldea.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-4">
              {GENERATIONS.map((gen) => (
                <Link key={gen.value} href={gen.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-16 h-16 mx-auto mb-3 rounded-lg overflow-hidden bg-white/5">
                    <img src={gen.icon} alt={gen.label} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <h3 className="font-semibold text-sm">{gen.label}</h3>
                  <p className="text-xs text-gray-400">{gen.region}</p>
                  <p className="text-xs text-gray-500">{gen.range}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Pokémon by Category */}
        <section className="py-12">
          <div className="container-main">
            <h2 className="section-title mb-8">Pokémon by Category</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {CATEGORIES.map((cat) => (
                <Link key={cat.href} href={cat.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-16 h-16 mx-auto mb-3">
                    <img src={cat.icon} alt={cat.label} className="w-full h-full object-contain" />
                  </div>
                  <h3 className="font-semibold text-center group-hover:text-yellow-400 transition-colors">{cat.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Best Attackers per Type (Detailed) */}
        <section className="py-12 bg-slate-900/30 border-y border-white/5">
          <div className="container-main">
            <h2 className="section-title mb-8">Best Attackers per Type (Detailed Lists)</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {BEST_PER_TYPE.map((item) => (
                <Link key={item.href} href={item.href} className="card group h-full flex flex-col">
                  <div className="flex items-center justify-center mb-3">
                    <img src={item.icon} alt={item.label} className="w-10 h-10" />
                  </div>
                  <h3 className="text-center font-medium group-hover:text-yellow-400 transition-colors">{item.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Useful Tools */}
        <section className="py-12 bg-slate-900/30 border-y border-white/5">
          <div className="container-main">
            <h2 className="section-title mb-8">Tools and Games</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {TOOLS.map((tool) => (
                <Link key={tool.href} href={tool.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-12 h-12 mx-auto mb-3">
                    <img src={tool.icon} alt={tool.label} className="w-full h-full object-contain" />
                  </div>
                  <h3 className="font-medium text-sm text-center group-hover:text-yellow-400 transition-colors">{tool.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Move Information */}
        <section className="py-12">
          <div className="container-main">
            <h2 className="section-title mb-8">Move Information</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {MOVES_CATEGORIES.map((cat) => (
                <Link key={cat.href} href={cat.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-12 h-12 mx-auto mb-3 rounded-lg overflow-hidden">
                    <img src={cat.icon} alt={cat.label} className="w-full h-full object-cover" />
                  </div>
                  <h3 className="font-medium text-sm text-center group-hover:text-yellow-400 transition-colors">{cat.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Buddy Distances */}
        <section className="py-12 bg-slate-900/30 border-y border-white/5">
          <div className="container-main">
            <h2 className="section-title mb-8">Buddy Pokémon</h2>
            <p className="text-gray-400 text-center max-w-2xl mx-auto mb-8">
              Looking for a list of Pokémon by Buddy Distance? We got you covered Trainer. Our complete Buddy Distance Lists include all Pokémon with a given Buddy Distance.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {BUDDY_DISTANCES.map((buddy) => (
                <Link key={buddy.href} href={buddy.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-12 h-12 mx-auto mb-3">
                    <img src={buddy.icon} alt={buddy.label} className="w-full h-full object-contain" />
                  </div>
                  <h3 className="font-semibold text-center group-hover:text-yellow-400 transition-colors">{buddy.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Pokémon by Type */}
        <section className="py-12">
          <div className="container-main">
            <h2 className="section-title mb-8">Pokémon by Type</h2>
            <p className="text-gray-400 text-center max-w-2xl mx-auto mb-8">
              Looking for a specific type of Pokémon? Our Pokémon GO database has got you covered. Find Pokémon based on the Pokémon type they belong to.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {TYPES.map((type) => (
                <Link key={type.href} href={type.href} className="card group h-full flex flex-col items-center text-center">
                  <div className="w-10 h-10 mx-auto mb-2 rounded-lg overflow-hidden">
                    <img src={type.icon} alt={type.label} className="w-full h-full object-cover" />
                  </div>
                  <h3 className="font-medium text-sm text-center group-hover:text-yellow-400 transition-colors">{type.label}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* About Section */}
        <section className="py-16 bg-slate-900/50 border-y border-white/10">
          <div className="container-main">
            <div className="max-w-3xl mx-auto text-center">
              <img src="/home.jpg" alt="Pokémon GO Database" className="w-full rounded-xl mb-8 shadow-2xl" />
              <h2 className="text-2xl font-bold mb-4">About the Pokémon GO Database</h2>
              <p className="text-gray-400 mb-8">
                Explore the ultimate Pokémon GO database. All the Pokémon stats, moves, counters, sprites, and where to find them. Catch'em all with our comprehensive guide. Built and maintained with a lot of love ❤️ by the community.
              </p>
              <p className="text-gray-500 text-sm mb-8">
                Special thanks to Dialgadex for their great DPS and eDPS formulas, as well as PvPoke for their PvP data. This site would not be possible without their hard work and dedication to the Pokémon GO community.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-gray-500">
                <Link href="/legal/privacy" className="hover:underline">Privacy Policy</Link>
                <span>•</span>
                <Link href="/legal/disclaimer" className="hover:underline">Disclaimer</Link>
                <span>•</span>
                <Link href="/legal/terms" className="hover:underline">Terms & Conditions</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-white/10 py-8 px-4">
        <div className="container-main text-center">
          <Link href="/db" className="inline-flex items-center gap-2 text-xl font-bold text-white mb-4">
            <img src="/go-hub-logo-minimal.svg" alt="Logo" className="w-8 h-8" />
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-gray-500 mb-4">
            <Link href="/legal/privacy" className="hover:underline">Privacy Policy</Link>
            <span>•</span>
            <Link href="/legal/disclaimer" className="hover:underline">Disclaimer</Link>
            <span>•</span>
            <Link href="/legal/terms" className="hover:underline">Terms & Conditions</Link>
          </div>
          <p className="text-gray-500 text-sm">
            © 2026. All rights reserved.
          </p>
          <p className="text-gray-500 text-sm mt-2">
            Pokémon and Pokémon GO are copyright of The Pokémon Company, Niantic, Inc., and Nintendo. This site is not sponsored, endorsed, or affiliated with Niantic, Inc. or The Pokémon Company in any way.
          </p>
        </div>
      </footer>
    </div>
  );
}