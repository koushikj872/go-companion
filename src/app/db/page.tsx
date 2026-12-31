import { Metadata } from "next";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES } from "@/lib/types/game";

export const metadata: Metadata = {
  title: "Pokémon GO Database Hub",
  description: "Explore the Pokémon GO database: tier lists, PvP rankings, Move Pool updates, generations, type chart, raid bosses, eggs, and IV calculator.",
};

const GENERATIONS = [
  { value: 1, label: "Gen 1 (Kanto)", href: "/db/pokemon-list/gen-1", range: "#1–151" },
  { value: 2, label: "Gen 2 (Johto)", href: "/db/pokemon-list/gen-2", range: "#152–251" },
  { value: 3, label: "Gen 3 (Hoenn)", href: "/db/pokemon-list/gen-3", range: "#252–386" },
  { value: 4, label: "Gen 4 (Sinnoh)", href: "/db/pokemon-list/gen-4", range: "#387–493" },
  { value: 5, label: "Gen 5 (Unova)", href: "/db/pokemon-list/gen-5", range: "#494–649" },
  { value: 6, label: "Gen 6 (Kalos)", href: "/db/pokemon-list/gen-6", range: "#650–721" },
  { value: 7, label: "Gen 7 (Alola)", href: "/db/pokemon-list/gen-7", range: "#722–809" },
  { value: 8, label: "Gen 8 (Galar)", href: "/db/pokemon-list/gen-8", range: "#810–905" },
  { value: 9, label: "Gen 9 (Paldea)", href: "/db/pokemon-list/gen-9", range: "#906–1025" },
];

const TIER_LISTS = [
  { label: "Live Raid Counters", desc: "Top Counters for Active Raid Bosses", href: "/raid-counters" },
  { label: "Team GO Rocket Hub", desc: "Giovanni, Leaders, Grunts & Radar Tracker", href: "/rocket" },
  { label: "Moves Database", desc: "All 424 Fast, Charged, Plus & Max Moves", href: "/moves" },
  { label: "Pokémon Comparer", desc: "Side-by-Side Stats, Moves & eDPS", href: "/compare" },
  { label: "Search Strings & Checklists", desc: "Copy-Paste Filters & Shiny/Mega Tracker", href: "/tools" },
  { label: "Best Raid Attackers", desc: "Top DPS, TDO & Mega Tier Rankings", href: "/db/best/raid-attackers" },
  { label: "Best per Type", desc: "Top Attackers Across All 18 Types", href: "/db/best/attackers-per-type" },
  { label: "Dynamax & Gigantamax", desc: "Max Battle Attackers Tier List", href: "/db/best/dynamax-attackers-per-type" },
  { label: "Best Gym Defenders", desc: "Highest Defense & Stamina Rankings", href: "/db/best/gym-defenders" },
];

const PVP_LEAGUES = [
  { label: "PvP Rankings Hub", desc: "Full PvPoke League & Remix Rankings", href: "/db/pvp" },
  { label: "Great League", desc: "1500 CP Limit Top Meta Picks", href: "/db/best/great-league" },
  { label: "Ultra League", desc: "2500 CP Limit Top Meta Picks", href: "/db/best/ultra-league" },
  { label: "Master League", desc: "Unlimited CP Top Meta Picks", href: "/db/best/master-league" },
];

const TOOLS_AND_LIVE = [
  { label: "Move Pool & Updates", desc: "New Moves, Plus Moves & LeekDuck Predictions", href: "/move-pool" },
  { label: "Pokédex Browser", desc: "Search All Forms, Megas, Shadows & Max Moves", href: "/pokedex" },
  { label: "Live Events", desc: "Current & Upcoming Events Schedule", href: "/events" },
  { label: "Raid Bosses", desc: "Active 1★–5★, Mega & Shadow Raid Lineup", href: "/raid-bosses" },
  { label: "Egg Pools", desc: "Current 2km, 5km, 7km, 10km & 12km Eggs", href: "/eggs" },
  { label: "Type Chart", desc: "Interactive Single & Dual-Type Matchups", href: "/type-chart" },
  { label: "CP & IV Calculator", desc: "Check Exact Level, IVs & Appraisal Tiers", href: "/iv-calculator" },
  { label: "News & Seasons", desc: "Latest Announcements & Community Days", href: "/news" },
];

export default function DbPage() {
  return (
    <div className="container-main py-8 space-y-12">
      <section className="card bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-white/10 text-center py-10 px-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
          Pokémon GO Database
        </h1>
        <p className="text-gray-300 max-w-2xl mx-auto mb-6">
          Explore stats, movesets, Mega Plus tiers, Move Pool updates, live raids, PvP meta rankings, and Battle tools.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/pokedex" className="btn-primary">
            Open Pokédex
          </Link>
          <Link href="/move-pool" className="btn-secondary">
            Move Pool &amp; Plus Moves
          </Link>
          <Link href="/db/best/raid-attackers" className="btn-secondary">
            Raid Attackers
          </Link>
        </div>
      </section>

      <section>
        <h2 className="section-title mb-4">Tools &amp; Live Trackers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TOOLS_AND_LIVE.map((item) => (
            <Link key={item.href} href={item.href} className="card group hover:border-yellow-400/40 transition-colors">
              <h3 className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                {item.label}
              </h3>
              <p className="text-xs text-gray-400 mt-1">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title mb-4">PvE &amp; Gym Tier Lists</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TIER_LISTS.map((item) => (
            <Link key={item.href} href={item.href} className="card group hover:border-yellow-400/40 transition-colors">
              <h3 className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                {item.label}
              </h3>
              <p className="text-xs text-gray-400 mt-1">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title mb-4">PvP Tier Lists</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PVP_LEAGUES.map((item) => (
            <Link key={item.href} href={item.href} className="card group hover:border-yellow-400/40 transition-colors">
              <h3 className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                {item.label}
              </h3>
              <p className="text-xs text-gray-400 mt-1">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title mb-4">Browse by Generation</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {GENERATIONS.map((gen) => (
            <Link
              key={gen.value}
              href={gen.href}
              className="card group text-center hover:border-yellow-400/40 transition-colors"
            >
              <p className="text-xs font-mono text-yellow-400 mb-1">{gen.range}</p>
              <h3 className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                {gen.label}
              </h3>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title mb-4">Browse by Type</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {ALL_TYPES.map((type) => (
            <Link
              key={type}
              href={`/pokedex?type=${type}`}
              className="card flex flex-col items-center justify-center gap-2 py-4 hover:border-yellow-400/40 transition-colors group"
            >
              <TypeBadge type={type} size="md" variant="solid" />
              <span className="text-xs text-gray-400 group-hover:text-white transition-colors">
                Browse Pokédex →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
