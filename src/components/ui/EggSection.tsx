"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchLiveEggs, LiveEgg } from "@/lib/data/live";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

const RARITY_LABELS: Record<number, string> = {
  1: "Common",
  2: "Uncommon",
  3: "Rare",
  4: "Very Rare",
  5: "Ultra Rare",
};

export function EggSection() {
  const [eggs, setEggs] = useState<LiveEgg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPool, setSelectedPool] = useState<string>("all");

  useEffect(() => {
    let cancelled = false;
    fetchLiveEggs()
      .then((list) => {
        if (!cancelled) {
          setEggs(list);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load egg pool");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const poolNames = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of eggs) {
      if (!map.has(e.poolName)) map.set(e.poolName, e.distanceKm);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  }, [eggs]);

  const grouped = useMemo(() => {
    const visiblePools =
      selectedPool === "all" ? poolNames : poolNames.filter((p) => p === selectedPool);
    return visiblePools.map((pool) => ({
      pool,
      items: eggs
        .filter((e) => e.poolName === pool)
        .sort((a, b) => (a.rarityTier ?? 9) - (b.rarityTier ?? 9) || a.name.localeCompare(b.name)),
    }));
  }, [eggs, poolNames, selectedPool]);

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading egg hatch pools…
      </div>
    );
  }

  if (error && eggs.length === 0) {
    return (
      <div className="card text-center py-12 text-red-400 text-sm">
        Could not load egg pool: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-l-purple-500 bg-purple-500/5 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-purple-300 flex items-center gap-2">
            <span>🥚</span>
            <span>Current Egg Hatch Pools ({eggs.length} Pokémon)</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Level 20 hatch CP ranges (10/10/10 – 15/15/15 IVs) • Data from{" "}
            <a
              href="https://leekduck.com/eggs/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-400 hover:underline font-medium"
            >
              LeekDuck
            </a>
            {" "}• Rarity scale: 1 egg = Common · 2 = Uncommon · 3 = Rare · 4 = Very Rare · 5 = Ultra Rare.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setSelectedPool("all")}
            className={cn(
              "px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
              selectedPool === "all"
                ? "bg-purple-500/20 text-purple-300 border-purple-400/40"
                : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
            )}
          >
            All Pools ({eggs.length})
          </button>
          {poolNames.map((pool) => (
            <button
              key={pool}
              type="button"
              onClick={() => setSelectedPool((cur) => (cur === pool ? "all" : pool))}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                selectedPool === pool
                  ? "bg-purple-500/20 text-purple-300 border-purple-400/40"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
              )}
            >
              {pool}
            </button>
          ))}
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="card text-center py-8 text-gray-400 text-sm">
          No egg data available.
        </div>
      ) : (
        grouped.map(({ pool, items }) => (
          <section key={pool} className="card space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white">{pool}</h3>
              <span className="text-xs font-mono text-gray-400">{items.length} hatches</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {items.map((egg) => {
                const rarityLabel =
                  egg.rarityTier && egg.rarityTier > 0
                    ? RARITY_LABELS[egg.rarityTier] || `Tier ${egg.rarityTier}`
                    : null;

                const body = (
                  <div className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex flex-col items-center text-center h-full transition-colors">
                    {egg.assetUrl && (
                      <img
                        src={egg.assetUrl}
                        alt={egg.name}
                        width={48}
                        height={48}
                        loading="lazy"
                        className="w-12 h-12 object-contain mb-2"
                      />
                    )}
                    <div className="text-xs font-bold text-white leading-tight mb-1.5">
                      {egg.name}
                    </div>
                    {egg.types.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-1 mb-1.5">
                        {egg.types.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" variant="pill" />
                        ))}
                      </div>
                    )}
                    {egg.cpMin !== null && egg.cpMax !== null && (
                      <div className="text-[11px] font-mono text-gray-300 mb-1">
                        {egg.cpMin.toLocaleString()}–<span className="text-yellow-300">{egg.cpMax.toLocaleString()}</span> CP
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap justify-center gap-1 pt-1">
                      {egg.shinyAvailable && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                          ✨ Shiny
                        </span>
                      )}
                      {rarityLabel && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-gray-400">
                          {rarityLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );

                return egg.pokedexId ? (
                  <Link key={egg.id} href={`/pokedex/${egg.pokedexId}`} className="block h-full">
                    {body}
                  </Link>
                ) : (
                  <div key={egg.id} className="h-full">
                    {body}
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
