"use client";

import { useEffect, useState } from "react";
import { Egg } from "@/lib/data/types";
import { PokemonType } from "@/lib/types/game";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

const EGGS_URL =
  "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/eggs.json";

interface EggSectionProps {
  eggs?: Egg[];
}

export function EggSection({ eggs: providedEggs }: EggSectionProps) {
  const [eggs, setEggs] = useState<Egg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (providedEggs && providedEggs.length > 0) {
      setEggs(providedEggs);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchEggs() {
      try {
        const res = await fetch(EGGS_URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // leak-duck eggs.json structure may vary; handle both array and object
        let arr: Egg[] = [];
        if (Array.isArray(data)) {
          arr = data;
        } else if (data && typeof data === "object") {
          // object keyed by tier: { "2": [...], "5": [...] }
          for (const key of Object.keys(data)) {
            const tier = parseInt(key, 10);
            const val = data[key];
            if (Array.isArray(val)) {
              for (const e of val) {
                arr.push({ ...e, tier } as Egg);
              }
            }
          }
        }
        if (!cancelled) {
          setEggs(arr);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
          try {
            const bakedRes = await fetch("/data/live/eggs.json", {
              cache: "no-store",
            });
            if (bakedRes.ok) {
              const baked = await bakedRes.json();
              let arr: Egg[] = [];
              if (Array.isArray(baked)) {
                arr = baked;
              } else if (baked && typeof baked === "object") {
                for (const key of Object.keys(baked)) {
                  const tier = parseInt(key, 10);
                  const val = baked[key];
                  if (Array.isArray(val)) {
                    for (const e of val) {
                      arr.push({ ...e, tier } as Egg);
                    }
                  }
                }
              }
              if (!cancelled) setEggs(arr);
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

    fetchEggs();
  }, [providedEggs]);

  const tierOrder = { 2: 0, 5: 1, 7: 2, 10: 3, 12: 4 };
  const sorted = [...eggs].sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier]);

  const grouped = sorted.reduce(
    (acc, egg) => {
      const key = `${egg.tier}km`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(egg);
      return acc;
    },
    {} as Record<string, Egg[]>,
  );

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading egg hatches…
      </div>
    );
  }

  if (error && eggs.length === 0) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Could not load egg data: {error}
      </div>
    );
  }

  if (eggs.length === 0) {
    return (
      <div className="card text-center py-8 text-gray-500 text-sm">
        No egg data available.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-purple-500 bg-purple-500/5">
        <div className="p-4">
          <h3 className="text-lg font-bold text-purple-800 flex items-center gap-2">
            <span>🥚</span>
            <span>Egg Hatches</span>
          </h3>
          <p className="text-sm text-purple-700 mt-1">
            Data provided by{" "}
            <a
              href="https://leekduck.com"
              target="_blank"
              rel="noopener"
              className="font-bold text-purple-700 hover:underline"
            >
              LeekDuck
            </a>
            . Updated hourly.
          </p>
        </div>
      </div>

      {Object.entries(grouped).map(([tier, tierEggs]) => (
        <div key={tier} className="card">
          <div className="p-4 border-b border-gray-100">
            <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
              {tier} Eggs ({tierEggs.length})
            </h4>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 p-4">
            {tierEggs.map((e) => (
              <div key={e.id} className="p-2 rounded-lg bg-white border border-gray-200 flex flex-col items-center text-center">
                {e.asset_url && (
                  <img
                    src={e.asset_url}
                    alt={e.name}
                    width={32}
                    height={32}
                    className="rounded mb-1"
                  />
                )}
                <h5 className="text-xs font-bold text-gray-800 mb-1 leading-tight">
                  {e.name}
                </h5>
                <div className="flex flex-wrap justify-center gap-1 mb-1">
                  {e.types.map((t) => (
                    <TypeBadge key={t} type={t as PokemonType} size="xs" variant="pill" />
                  ))}
                </div>
                <p className="text-[10px] text-gray-600 font-mono mb-1">
                  CP {e.cpMin.toLocaleString()}-{e.cpMax.toLocaleString()}
                </p>
                <div className="flex gap-1 justify-center">
                  {e.isEventExclusive && (
                    <span className="text-[9px] font-bold text-pink-600 bg-pink-50 px-1 py-0.5 rounded">
                      Event
                    </span>
                  )}
                  {e.isNewArrival && (
                    <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-1 py-0.5 rounded">
                      New
                    </span>
                  )}
                  {e.canBeShiny && (
                    <span className="text-[9px] font-bold text-purple-500 bg-purple-50 px-1 py-0.5 rounded">
                      ✨
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
