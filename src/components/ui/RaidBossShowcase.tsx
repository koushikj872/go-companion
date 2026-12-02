"use client";

import { useEffect, useState } from "react";
import { RaidBoss } from "@/lib/data/types";
import { PokemonType } from "@/lib/types/game";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

const RAID_BOSS_URL =
  "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/raid_bosses.json";

const TIER_LABELS: Record<number, string> = {
  1: "Tier 1",
  3: "Tier 3",
  5: "Tier 5",
  6: "Mega",
  7: "Primal",
};

const TIER_COLORS: Record<number, string> = {
  1: "text-green-700 bg-green-50",
  3: "text-yellow-700 bg-yellow-50",
  5: "text-red-700 bg-red-50",
  6: "text-purple-700 bg-purple-50",
  7: "text-orange-700 bg-orange-50",
};

interface RaidBossShowcaseProps {
  /** Optional pre-loaded data (from build-time). Falls back to client fetch. */
  raidBosses?: RaidBoss[];
}

export function RaidBossShowcase({ raidBosses: providedBosses }: RaidBossShowcaseProps) {
  const [bosses, setBosses] = useState<RaidBoss[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedBosses && providedBosses.length > 0) {
      setBosses(providedBosses);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchBosses() {
      try {
        const res = await fetch(RAID_BOSS_URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // leak-duck raid_bosses.json structure: { tier_1: [...], tier_3: [...], tier_5: [...], ... }
        const all: RaidBoss[] = [];
        for (const key of Object.keys(data)) {
          const tier = parseInt(key.replace("tier_", ""), 10);
          const arr = data[key];
          if (Array.isArray(arr)) {
            for (const b of arr) {
              all.push({ ...b, tier } as RaidBoss);
            }
          }
        }
        if (!cancelled) {
          setBosses(all);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
          // Fallback to baked-in data
          try {
            const bakedRes = await fetch("/data/live/raid_bosses.json", {
              cache: "no-store",
            });
            if (bakedRes.ok) {
              const baked = await bakedRes.json();
              const all: RaidBoss[] = [];
              for (const key of Object.keys(baked)) {
                const tier = parseInt(key.replace("tier_", ""), 10);
                const arr = baked[key];
                if (Array.isArray(arr)) {
                  for (const b of arr) {
                    all.push({ ...b, tier } as RaidBoss);
                  }
                }
              }
              if (!cancelled) setBosses(all);
            }
          } catch {
            // silent
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }

      return () => {
        cancelled = true;
      };
    }

    fetchBosses();
  }, [providedBosses]);

  // Filter: Tier 4, 5, Mega (6), Primal (7) always show.
  // Tier 3 and 1 only if eventExclusive or newArrival.
  const filtered = bosses.filter((b) => {
    if ([5, 6, 7].includes(b.tier)) return true;
    if ([1, 3].includes(b.tier) && (b.isEventExclusive || b.isNewArrival)) return true;
    return false;
  });

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading raid bosses…
      </div>
    );
  }

  if (error && bosses.length === 0) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Could not load raid bosses: {error}
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="card text-center py-8 text-gray-500 text-sm">
        No raid bosses currently available.
      </div>
    );
  }

  // Sort by tier (5, 6, 7 first, then 3, 1)
  const tierOrder = { 5: 0, 6: 1, 7: 2, 3: 3, 1: 4 };
  const sorted = [...filtered].sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier]);

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-red-500 bg-red-500/5">
        <div className="p-4">
          <h3 className="text-lg font-bold text-red-800 flex items-center gap-2">
            <span>💥</span>
            <span>Raid Bosses</span>
          </h3>
          <p className="text-sm text-red-700 mt-1">
            Data provided by{" "}
            <a
              href="https://leekduck.com"
              target="_blank"
              rel="noopener"
              className="font-bold text-red-700 hover:underline"
            >
              LeekDuck
            </a>
            . Updated hourly.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {sorted.map((boss) => {
          const tierColor = TIER_COLORS[boss.tier] || "text-gray-700 bg-gray-50";
          return (
            <div key={boss.id} className="p-3 rounded-lg bg-white border border-gray-200 flex flex-col h-full">
              <div className="flex items-start gap-2 mb-2">
                <span
                  className={`text-xs font-bold px-2 py-1 rounded ${tierColor}`}
                >
                  {TIER_LABELS[boss.tier]}
                </span>
                {boss.canBeShiny && (
                  <span className="text-[10px] font-bold text-purple-500 bg-purple-50 px-1.5 py-0.5 rounded">
                    ✨ Shiny
                  </span>
                )}
                {boss.isEventExclusive && (
                  <span className="text-[10px] font-bold text-pink-600 bg-pink-50 px-1.5 py-0.5 rounded">
                    🎁 Event
                  </span>
                )}
                {boss.isNewArrival && (
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                    🆕 New
                  </span>
                )}
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-gray-800 text-lg mb-1">{boss.name}</h4>
                <div className="flex flex-wrap gap-1 mb-2">
                  {boss.types.map((t) => (
                    <TypeBadge key={t} type={t as PokemonType} size="xs" variant="pill" />
                  ))}
                </div>
                <p className="text-xs text-gray-600 mb-2">
                  CP {boss.cpMin.toLocaleString()}-{boss.cpMax.toLocaleString()}
                  {boss.cpMaxWeatherBoosted ? (
                    <>
                      <span className="text-green-600 font-bold ml-1">
                        (Weather Boosted up to {boss.cpMaxWeatherBoosted.toLocaleString()})
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
              {boss.asset_url && (
                <div className="mt-2 flex justify-center">
                  <img
                    src={boss.asset_url}
                    alt={boss.name}
                    width={48}
                    height={48}
                    className="rounded"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
