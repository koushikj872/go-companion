import { Metadata } from "next";
import Link from "next/link";
import { getPvpLeagueData, PVP_LEAGUE_CONFIG, PvpLeagueKey } from "@/lib/data/pvp.server";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

export const metadata: Metadata = {
  title: "PvP Rankings | Great, Ultra & Master League",
  description:
    "Best PvP Pokémon rankings for Great League, Ultra League, and Master League in Pokémon GO with Overall, Lead, Switch, Closer, Charger, and Consistency ratings.",
};

const LEAGUES: PvpLeagueKey[] = ["great", "ultra", "master"];

const LEAGUE_ICONS: Record<PvpLeagueKey, string> = {
  great: "⚔️",
  ultra: "🛡️",
  master: "👑",
};

export default function PvpPage() {
  const greatData = getPvpLeagueData("great");
  const latestPvpUpdate = greatData?.generatedAt ?? null;
  return (
    <div className="container-main py-10 space-y-10">
      <section className="card text-center py-10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-white/10">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl mb-3">
          PvP Battle League Rankings
        </h1>
        <p className="text-base sm:text-lg text-gray-300 max-w-2xl mx-auto mb-4">
          Explore ranked Pokémon, optimal movesets, League CPs, and key matchups for Great League,
          Ultra League, and Master League powered by PvPoke rankings.
        </p>
        <div className="mb-6 flex justify-center">
          <DataFreshnessBadge
            updatedAt={latestPvpUpdate}
            source="PvPoke (MIT)"
            label="Rankings updated"
            maxAgeHours={24 * 14}
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/db/pvp/great" className="btn-primary text-sm">
            Great League (1500 CP)
          </Link>
          <Link href="/db/pvp/ultra" className="btn-secondary text-sm">
            Ultra League (2500 CP)
          </Link>
          <Link href="/db/pvp/master" className="btn-secondary text-sm">
            Master League (Open)
          </Link>
          <Link href="/iv-calculator" className="btn-secondary text-sm">
            IV Calculator
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {LEAGUES.map((key) => {
          const cfg = PVP_LEAGUE_CONFIG[key];
          const data = getPvpLeagueData(key);
          const topFive = data?.pokemon.slice(0, 5) ?? [];

          return (
            <Link
              key={key}
              href={`/db/pvp/${key}`}
              className="card group flex flex-col justify-between p-6 hover:border-yellow-400/40 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl">
                    {LEAGUE_ICONS[key]}
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded bg-white/5 text-gray-300 border border-white/10">
                    {cfg.badge}
                  </span>
                </div>
                <h2 className={`text-2xl font-bold mb-1 group-hover:underline ${cfg.accent}`}>
                  {cfg.name}
                </h2>
                <p className="text-xs text-gray-400 mb-4">
                  {data ? `${data.pokemon.length.toLocaleString()} ranked Pokémon` : "Rankings unavailable"}
                </p>

                {topFive.length > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
                      Top 5 Overall
                    </div>
                    {topFive.map((p, idx) => (
                      <div key={p.speciesId} className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-gray-500 w-4">{idx + 1}.</span>
                          {p.spriteUrl && (
                            <img
                              src={p.spriteUrl}
                              alt={p.name}
                              width={22}
                              height={22}
                              className="w-5 h-5 object-contain shrink-0"
                            />
                          )}
                          <span className="text-gray-200 truncate">{p.name}</span>
                        </div>
                        <span className="font-mono text-yellow-300 shrink-0">{p.score.toFixed(1)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-white/10 text-xs font-semibold text-yellow-400 group-hover:translate-x-0.5 transition-transform">
                View Full {cfg.name} Rankings →
              </div>
            </Link>
          );
        })}
      </section>

      <section className="card bg-slate-900/60 border-white/10 text-sm text-gray-300 space-y-2">
        <h2 className="text-lg font-bold text-white">PvPoke Attribution &amp; License</h2>
        <p className="text-gray-400">
          PvP battle simulation rankings and scoring are sourced from{" "}
          <a
            href="https://github.com/pvpoke/pvpoke"
            target="_blank"
            rel="noopener"
            className="text-yellow-400 hover:underline"
          >
            PvPoke
          </a>{" "}
          under the MIT License (Copyright (c) 2019 pvpoke). Pokémon names, stats, and sprites remain
          trademarks of Nintendo, Creatures Inc., GAME FREAK, and Niantic.
        </p>
      </section>
    </div>
  );
}
