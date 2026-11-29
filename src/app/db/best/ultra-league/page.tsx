import { Metadata } from "next";
import Link from "next/link";
import { getPvpLeagueData, PVP_LEAGUE_CONFIG } from "@/lib/data/pvp.server";
import { PvpRankingsTable } from "@/components/ui/PvpRankingsTable";

export const metadata: Metadata = {
  title: "Ultra League Tier List (2500 CP Cap)",
  description:
    "Ultra League PvP Tier List for Pokémon GO. Find the best Pokémon for Ultra League (2500 CP cap) with ranks, League CPs, optimal movesets, and key matchups.",
};

export default function UltraLeaguePage() {
  const config = PVP_LEAGUE_CONFIG.ultra;
  const data = getPvpLeagueData("ultra");

  return (
    <div className="container-main py-8 space-y-6">
      <section className="card bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <nav className="text-xs text-gray-400 mb-2 flex items-center gap-1.5">
              <Link href="/db" className="hover:text-white">Database</Link>
              <span>/</span>
              <Link href="/db/pvp" className="hover:text-white">PvP</Link>
              <span>/</span>
              <span className="text-white">Ultra League</span>
            </nav>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-purple-400">
              Ultra League Tier List
            </h1>
            <p className="text-sm text-gray-300 mt-1">
              {config.badge} • {data ? `${data.pokemon.length.toLocaleString()} Ranked Pokémon` : ""} • Powered by{" "}
              <a
                href="https://github.com/pvpoke/pvpoke"
                target="_blank"
                rel="noopener"
                className="text-yellow-400 hover:underline"
              >
                PvPoke (MIT)
              </a>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/db/best/great-league" className="btn-secondary text-xs">Great League</Link>
            <Link href="/db/best/master-league" className="btn-secondary text-xs">Master League</Link>
            <Link href="/db/pvp" className="btn-secondary text-xs">PvP Hub</Link>
            <Link href="/db/best/raid-attackers" className="btn-secondary text-xs">Raid Attackers</Link>
          </div>
        </div>
      </section>

      {data && (
        <PvpRankingsTable
          leagueKey="ultra"
          leagueName={config.name}
          cpCap={config.cpCap}
          pokemon={data.pokemon}
        />
      )}
    </div>
  );
}
