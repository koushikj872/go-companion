import { Metadata } from "next";
import Link from "next/link";
import {
  getPvpLeagueData,
  isValidPvpLeague,
  PVP_LEAGUE_CONFIG,
  PvpLeagueKey,
} from "@/lib/data/pvp.server";
import { PvpRankingsTable } from "@/components/ui/PvpRankingsTable";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

interface Props {
  params: Promise<{ league: string }>;
}

const LEAGUE_KEYS: PvpLeagueKey[] = ["great", "ultra", "master"];

export function generateStaticParams() {
  return LEAGUE_KEYS.map((league) => ({ league }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { league } = await params;
  const key = league.toLowerCase();
  if (!isValidPvpLeague(key)) {
    return { title: "League Not Found | PvP Rankings" };
  }
  const cfg = PVP_LEAGUE_CONFIG[key];
  return {
    title: `${cfg.name} PvP Rankings (${cfg.badge})`,
    description: `Best ${cfg.name} Pokémon, movesets, League CPs, matchups, and role rankings in Pokémon GO powered by PvPoke (MIT License).`,
  };
}

export default async function PvpLeaguePage({ params }: Props) {
  const { league } = await params;
  const key = league.toLowerCase();
  const data = isValidPvpLeague(key) ? getPvpLeagueData(key) : null;

  if (!isValidPvpLeague(key) || !data) {
    return (
      <div className="container-main py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold text-red-400">League Not Found</h1>
        <p className="text-gray-400">
          The requested PvP league does not exist or its ranking data is unavailable.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/db/pvp" className="btn-primary text-sm">
            Back to PvP Hub
          </Link>
        </div>
      </div>
    );
  }

  const config = PVP_LEAGUE_CONFIG[key];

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
              <span className="text-white">{config.name}</span>
            </nav>
            <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${config.accent}`}>
              {config.name} Rankings
            </h1>
            <p className="text-sm text-gray-300 mt-1">
              {config.badge} • {data.pokemon.length.toLocaleString()} Ranked Pokémon • Source:{" "}
              <a
                href="https://github.com/pvpoke/pvpoke"
                target="_blank"
                rel="noopener"
                className="text-yellow-400 hover:underline"
              >
                PvPoke (MIT)
              </a>
            </p>
            <div className="mt-2.5">
              <DataFreshnessBadge
                updatedAt={data.generatedAt}
                source="PvPoke (MIT)"
                label="Rankings updated"
                maxAgeHours={24 * 14}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {LEAGUE_KEYS.map((lk) => (
              <Link
                key={lk}
                href={`/db/pvp/${lk}`}
                className={
                  lk === key
                    ? "btn-primary text-xs"
                    : "btn-secondary text-xs"
                }
              >
                {PVP_LEAGUE_CONFIG[lk].name}
              </Link>
            ))}
            <Link href="/db/pvp" className="btn-secondary text-xs">
              PvP Hub
            </Link>
          </div>
        </div>
      </section>

      <PvpRankingsTable
        leagueKey={key}
        leagueName={config.name}
        cpCap={config.cpCap}
        pokemon={data.pokemon}
      />
    </div>
  );
}
