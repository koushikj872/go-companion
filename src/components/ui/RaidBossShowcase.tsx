"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchLiveRaidSchedule, LiveRaidBoss, LiveRaidRotation } from "@/lib/data/live";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

const TIER_BADGES: Record<number, string> = {
  7: "bg-orange-500/20 text-orange-300 border-orange-400/40",
  6: "bg-purple-500/20 text-purple-300 border-purple-400/40",
  5: "bg-rose-500/20 text-rose-300 border-rose-400/40",
  4: "bg-amber-500/20 text-amber-300 border-amber-400/40",
  3: "bg-yellow-500/20 text-yellow-300 border-yellow-400/40",
  1: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
};

function formatRotationEnd(endMs: number | null): string | null {
  if (!endMs) return null;
  return new Date(endMs).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function RaidBossShowcase() {
  const [bosses, setBosses] = useState<LiveRaidBoss[]>([]);
  const [rotations, setRotations] = useState<LiveRaidRotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<string>("all");
  const [shadowFilter, setShadowFilter] = useState<"all" | "regular" | "shadow">("all");

  useEffect(() => {
    let cancelled = false;
    fetchLiveRaidSchedule()
      .then((data) => {
        if (!cancelled) {
          setBosses(data.bosses);
          setRotations(data.rotations);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load raid bosses");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const tierGroups = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bosses) {
      if (!map.has(b.tierGroup)) map.set(b.tierGroup, b.tier);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [bosses]);

  const sortedBosses = useMemo(() => {
    const filtered = bosses.filter((b) => {
      if (selectedTier !== "all" && b.tierGroup !== selectedTier) return false;
      if (shadowFilter === "regular" && b.isShadow) return false;
      if (shadowFilter === "shadow" && !b.isShadow) return false;
      return true;
    });
    return [...filtered].sort(
      (a, b) => Number(a.isShadow) - Number(b.isShadow) || b.tier - a.tier || a.name.localeCompare(b.name)
    );
  }, [bosses, selectedTier, shadowFilter]);

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading current raid bosses…
      </div>
    );
  }

  if (error && bosses.length === 0) {
    return (
      <div className="card text-center py-12 text-red-400 text-sm">
        Could not load raid bosses: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-l-rose-500 bg-rose-500/5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-rose-300 flex items-center gap-2">
              <span>💥</span>
              <span>Current Raid Bosses ({bosses.length})</span>
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Catch CPs shown at Level 20 (normal) and Level 25 (Weather Boosted) • Data from{" "}
              <a
                href="https://leekduck.com/raid-bosses/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-400 hover:underline font-medium"
              >
                LeekDuck
              </a>
            </p>
            {rotations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {rotations.map((rot) => {
                  const endLabel = formatRotationEnd(rot.endTime);
                  return (
                    <span
                      key={`${rot.type}-${rot.slug}`}
                      className={cn(
                        "text-[11px] font-medium px-2 py-0.5 rounded border",
                        rot.type === "shadow"
                          ? "bg-violet-500/15 text-violet-300 border-violet-400/30"
                          : "bg-sky-500/15 text-sky-300 border-sky-400/30"
                      )}
                    >
                      {rot.type === "shadow" ? "Shadow: " : "Regular: "}
                      {rot.title}
                      {endLabel ? ` (ends ${endLabel})` : ""}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          <Link href="/db/best/raid-attackers" className="btn-secondary text-xs shrink-0">
            View Best Raid Counters →
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTier("all")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                selectedTier === "all"
                  ? "bg-rose-500/20 text-rose-300 border-rose-400/40"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
              )}
            >
              All Tiers ({bosses.length})
            </button>
            {tierGroups.map(([group]) => {
              const count = bosses.filter((b) => b.tierGroup === group).length;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedTier((cur) => (cur === group ? "all" : group))}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                    selectedTier === group
                      ? "bg-rose-500/20 text-rose-300 border-rose-400/40"
                      : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                  )}
                >
                  {group} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex gap-1">
            {(
              [
                { key: "all", label: "All Types" },
                { key: "regular", label: "Regular" },
                { key: "shadow", label: "Shadow" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setShadowFilter(opt.key)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer",
                  shadowFilter === opt.key
                    ? "bg-violet-500/20 text-violet-300 border-violet-400/40"
                    : "bg-white/5 text-gray-400 border-white/10 hover:bg-white/10"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {sortedBosses.length === 0 ? (
        <div className="card text-center py-8 text-gray-400 text-sm">
          No raid bosses found for the selected tier.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedBosses.map((boss) => {
            const badgeStyle =
              TIER_BADGES[boss.tier] || "bg-white/10 text-gray-300 border-white/20";

            const cardContent = (
              <div className="card h-full flex items-center justify-between gap-4 hover:border-rose-400/40 transition-colors">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded border", badgeStyle)}>
                      {boss.tierGroup}
                    </span>
                    {boss.shinyAvailable && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-400/30">
                        ✨ Shiny
                      </span>
                    )}
                    {boss.isShadow && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-400/30">
                        Shadow
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-white text-base truncate">{boss.name}</h3>

                  {boss.types.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {boss.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" variant="pill" />
                      ))}
                    </div>
                  )}

                  {boss.cpMin !== null && boss.cpMax !== null && (
                    <div className="text-xs text-gray-300 font-mono space-y-0.5 pt-1">
                      <div>
                        Lv.20 CP: <span className="text-white">{boss.cpMin.toLocaleString()}</span>–
                        <span className="text-yellow-300 font-semibold">{boss.cpMax.toLocaleString()}</span>
                      </div>
                      {boss.boostedCpMin !== null && boss.boostedCpMax !== null && (
                        <div className="text-emerald-400 text-[11px]">
                          Lv.25 Boosted: {boss.boostedCpMin.toLocaleString()}–{boss.boostedCpMax.toLocaleString()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {boss.assetUrl && (
                  <img
                    src={boss.assetUrl}
                    alt={boss.name}
                    width={68}
                    height={68}
                    loading="lazy"
                    className="w-16 h-16 object-contain shrink-0 drop-shadow"
                  />
                )}
              </div>
            );

            const countersHref = `/raid-counters?boss=${encodeURIComponent((boss.pokedexId || boss.name).toLowerCase())}`;
            return (
              <div key={boss.id} className="h-full flex flex-col gap-1.5">
                {boss.pokedexId ? (
                  <Link href={`/pokedex/${boss.pokedexId}`} className="block flex-1">
                    {cardContent}
                  </Link>
                ) : (
                  <div className="flex-1">{cardContent}</div>
                )}
                <Link
                  href={countersHref}
                  className="text-center text-xs font-semibold py-1.5 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 hover:text-white transition-colors"
                >
                  ⚔️ Best Counters →
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
