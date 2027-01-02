import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Credits & Data Sources",
  description:
    "Credits and acknowledgments for the open datasets, community projects, and methodology references powering GO Companion.",
};

const DATA_SOURCES = [
  {
    name: "PokeMiners GameMaster & Assets",
    url: "https://github.com/PokeMiners/game_masters",
    role: "Base stats, moves, durations, energy, shadow multipliers, Minior forms, Apex moves & authentic cry audio.",
    badge: "Core Data",
  },
  {
    name: "PokéAPI",
    url: "https://pokeapi.co",
    role: "Official artwork sprites, form IDs (including Minior 7-core sprites & Mega artwork), and species metadata.",
    badge: "Sprites",
  },
  {
    name: "LeekDuck",
    url: "https://leekduck.com",
    role: "Live Events, current Raid Boss rotations, Egg Pools, Team GO Rocket lineups, and Max Battle schedules.",
    badge: "Live Feeds",
  },
  {
    name: "PvPoke",
    url: "https://pvpoke.com",
    role: "Great League, Ultra League, and Master League PvP rankings, recommended movesets, and PvP move updates.",
    badge: "PvP Meta",
  },
  {
    name: "PoGoAPI",
    url: "https://pogoapi.net",
    role: "Released shiny species catalog and supporting Pokémon GO form reference data.",
    badge: "Shiny Data",
  },
  {
    name: "Pokémon GO Hub & GameInfo",
    url: "https://pokemon.gameinfo.io",
    role: "Post-GameMaster move pools, Mega Plus (+) move tracking, and cross-checking live move rebalances.",
    badge: "Moves",
  },
  {
    name: "Bulbapedia",
    url: "https://bulbapedia.bulbagarden.net",
    role: "Release availability verification for regional, event-locked, shadow, and future forms.",
    badge: "Availability",
  },
];

const METHODOLOGY = [
  {
    name: "Dialgadex",
    url: "https://www.dialgadex.com",
    note: "Inspiration for 0.5s PvE turn rounding, 1-bar overkill penalty, Party Power scaling, and Type Affinity modeling.",
  },
  {
    name: "Dittobase",
    url: "https://www.dittobase.com",
    note: "Reference for Mega Level 4 Super Max / Plus (+) move presentation and simulation UX clarity.",
  },
];

export default function CreditsPage() {
  return (
    <div className="container-main py-10 space-y-8 max-w-4xl">
      <header className="page-hero space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/25 bg-yellow-400/10 px-3 py-1 text-[11px] font-semibold text-yellow-200">
          <span>🙏</span>
          <span>Open Community Acknowledgments</span>
        </div>
        <h1 className="section-title">Credits &amp; Data Sources</h1>
        <p className="text-sm text-gray-300 max-w-2xl leading-relaxed">
          GO Companion is a free, ad-free fan project built on the extraordinary work of the Pokémon GO research, datamining, and competitive communities.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Upstream Data &amp; Asset Providers</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {DATA_SOURCES.map((s) => (
            <a
              key={s.name}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card p-5 flex flex-col gap-2 hover:-translate-y-0.5 hover:border-yellow-400/40 transition-all group"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-white group-hover:text-yellow-300 transition-colors">
                  {s.name} ↗
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300 shrink-0">
                  {s.badge}
                </span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">{s.role}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Simulation Methodology References</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {METHODOLOGY.map((m) => (
            <a
              key={m.name}
              href={m.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card p-5 space-y-1.5 hover:border-sky-400/40 transition-colors group"
            >
              <h3 className="font-bold text-white group-hover:text-sky-300 transition-colors">
                {m.name} ↗
              </h3>
              <p className="text-xs text-gray-400 leading-relaxed">{m.note}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="card p-5 space-y-2 border-amber-500/25 bg-amber-500/[0.04] text-xs text-gray-300 leading-relaxed">
        <h2 className="text-sm font-bold text-amber-200">Fan-Made Disclaimer</h2>
        <p>
          GO Companion is an unofficial, non-commercial fan companion created purely to help trainers. It is not affiliated with, endorsed by, sponsored by, or connected to Niantic, Inc., Scopely, The Pokémon Company, Nintendo, Creatures Inc., or GAME FREAK Inc.
        </p>
        <p className="text-gray-400">
          Pokémon, Pokémon GO, character names, artwork, audio cries, and related trademarks are the property of their respective owners.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/" className="btn-primary text-xs">
          ← Back to Home
        </Link>
        <Link href="/db/best/raid-attackers" className="btn-secondary text-xs">
          Top Raid Attackers
        </Link>
        <Link href="/pokedex" className="btn-secondary text-xs">
          Explore Pokédex
        </Link>
      </div>
    </div>
  );
}
