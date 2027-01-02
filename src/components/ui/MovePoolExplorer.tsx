"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchLiveMovePool,
  LiveMovePool,
  MovePoolEntry,
  MovePoolRecipient,
} from "@/lib/data/live";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES } from "@/lib/types/game";
import { useGameData } from "@/lib/data/use-game-data";
import { computeMoveImpactPredictions } from "@/lib/data/move-impact";
import { getTierBadgeStyle } from "@/lib/data/raid-tiering";
import { cn, safeExternalUrl } from "@/lib/utils";

type FilterTab = "all" | "plus" | "new" | "learnset" | "predicted" | "rebalance";

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return "TBA";
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return dateStr;
  return new Date(parsed).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getSpriteSrc(rec: MovePoolRecipient): string {
  if (rec.spriteUrl) return rec.spriteUrl;
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${rec.pokedexNumber}.png`;
}

function RecipientChip({
  recipient,
  variant,
}: {
  recipient: MovePoolRecipient;
  variant: "confirmed" | "possible";
}) {
  const isRemoved = recipient.status === "removed";

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors",
        isRemoved
          ? "bg-red-950/30 border-red-500/30 text-red-200"
          : variant === "possible"
          ? "bg-violet-950/30 border-violet-500/30 hover:border-violet-400/60"
          : "bg-slate-900/80 border-white/10 hover:border-yellow-400/50"
      )}
    >
      <Link
        href={`/pokedex/${recipient.pokemonId}`}
        className="flex items-center gap-2 min-w-0 flex-1 group"
      >
        <img
          src={getSpriteSrc(recipient)}
          alt={recipient.name}
          width={30}
          height={30}
          loading="lazy"
          className="w-[30px] h-[30px] object-contain shrink-0 group-hover:scale-110 transition-transform"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-white group-hover:text-yellow-400 transition-colors truncate">
              {recipient.name}
            </span>
            <span className="text-[10px] font-mono text-gray-500">
              #{String(recipient.pokedexNumber).padStart(3, "0")}
            </span>
            {recipient.isMega && (
              <span className="px-1 py-0.5 rounded text-[9px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                Mega
              </span>
            )}
            {recipient.releaseStatus === "unreleased" && (
              <span className="px-1 py-0.5 rounded text-[9px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/40">
                Unreleased
              </span>
            )}
            {isRemoved && (
              <span className="px-1 py-0.5 rounded text-[9px] font-semibold bg-red-500/20 text-red-300 border border-red-500/30">
                Removed
              </span>
            )}
            {variant === "possible" && recipient.confidence && (
              <span className="px-1 py-0.5 rounded text-[9px] font-semibold bg-violet-500/25 text-violet-200 border border-violet-400/40">
                {recipient.confidence}
              </span>
            )}
          </div>
          {recipient.reason ? (
            <p className="text-[11px] text-violet-200/80 line-clamp-1">{recipient.reason}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1 mt-0.5">
              {recipient.types.map((t) => (
                <TypeBadge key={t} type={t} size="xs" variant="pill" />
              ))}
              <span className="text-[10px] text-gray-500">
                · {recipient.note || recipient.source}
              </span>
            </div>
          )}
        </div>
      </Link>
      {(() => {
        const safeUrl = safeExternalUrl(recipient.sourceUrl);
        return safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-violet-300 hover:text-yellow-400 shrink-0 px-1.5 py-0.5 rounded bg-white/5"
            title="View LeekDuck event"
          >
            LeekDuck ↗
          </a>
        ) : null;
      })()}
    </div>
  );
}

function MovePoolCard({ entry, isNewSinceVisit }: { entry: MovePoolEntry; isNewSinceVisit?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const hasMultipleTypes = Boolean(entry.variantTypes && entry.variantTypes.length > 1);
  const statDeltas = (entry.changes || [])
    .filter((c) => c.summary && c.summary.includes("→"))
    .slice(0, 2);

  return (
    <article
      className={cn(
        "card p-3.5 transition-colors flex flex-col gap-2.5",
        isNewSinceVisit ? "border-yellow-400/50 bg-yellow-950/10" : "border-white/10 hover:border-white/20"
      )}
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <h3 className="text-base font-bold text-white">{entry.moveName}</h3>
          {hasMultipleTypes ? (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              {entry.variantTypes!.length} Types (Disks)
            </span>
          ) : (
            <TypeBadge type={entry.element} size="xs" variant="solid" />
          )}
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/10 text-gray-300 capitalize">
            {entry.moveType}
          </span>
          {entry.isPlusMove && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
              Plus (+)
            </span>
          )}
          {entry.isNewMove && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              New
            </span>
          )}
          {entry.hasStatChanges && !entry.isNewMove && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Rebalanced
            </span>
          )}
          {isNewSinceVisit && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-yellow-400/20 text-yellow-300 border border-yellow-400/50">
              Updated
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-gray-400 shrink-0">
          <span>{formatShortDate(entry.latestDate)}</span>
          {(() => {
            const safeUrl = safeExternalUrl(entry.sourceUrl);
            return safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-yellow-400 transition-colors"
              >
                GameInfo ↗
              </a>
            ) : null;
          })()}
        </div>
      </div>

      {/* Multi-type disk chips (e.g. Silvally Multi Attack) */}
      {hasMultipleTypes && (
        <div className="flex flex-wrap gap-1">
          {entry.variantTypes!.map((vt) => (
            <TypeBadge key={vt} type={vt} size="xs" variant="solid" />
          ))}
        </div>
      )}

      {/* Compact PvE / PvP Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-900/70 border border-white/10 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-gray-200">
            <span className="font-sans text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
              PvE
            </span>
            {entry.pve && entry.pve.power !== null ? (
              <>
                <span>
                  DMG <strong className="text-white">{entry.pve.power}</strong>
                </span>
                {entry.pve.energyDelta !== null && (
                  <span>
                    ENG{" "}
                    <strong className="text-white">
                      {entry.pve.energyDelta > 0 ? `+${entry.pve.energyDelta}` : entry.pve.energyDelta}
                    </strong>
                  </span>
                )}
                {entry.pve.durationMs !== null && (
                  <span>
                    <strong className="text-white">{(entry.pve.durationMs / 1000).toFixed(1)}s</strong>
                  </span>
                )}
                {entry.pve.dps ? (
                  <span>
                    DPS <strong className="text-yellow-400">{entry.pve.dps}</strong>
                  </span>
                ) : null}
              </>
            ) : (
              <span className="font-sans text-gray-500">Pending</span>
            )}
          </div>
          {entry.plusPowersByLevel && (
            <span className="text-[10px] text-fuchsia-300 font-mono">
              L1→L4: {entry.plusPowersByLevel[1]}→{entry.plusPowersByLevel[4]}
            </span>
          )}
        </div>

        <div className="rounded-lg bg-slate-900/70 border border-white/10 px-2.5 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-gray-200">
          <span className="font-sans text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
            PvP
          </span>
          {entry.pvp &&
          (entry.pvp.power !== null ||
            entry.pvp.energyDelta !== null ||
            entry.pvp.turns !== null ||
            Boolean(entry.pvp.effect)) ? (
            <>
              {entry.pvp.power !== null && (
                <span>
                  DMG <strong className="text-white">{entry.pvp.power}</strong>
                </span>
              )}
              {entry.pvp.energyDelta !== null && (
                <span>
                  ENG{" "}
                  <strong className="text-white">
                    {entry.pvp.energyDelta > 0 ? `+${entry.pvp.energyDelta}` : entry.pvp.energyDelta}
                  </strong>
                </span>
              )}
              {entry.pvp.turns !== null && (
                <span>
                  <strong className="text-white">{entry.pvp.turns}T</strong>
                </span>
              )}
              {entry.pvp.effect && (
                <span className="font-sans text-[10px] text-cyan-300">{entry.pvp.effect}</span>
              )}
            </>
          ) : (
            <span className="font-sans text-gray-500">Unchanged / TBA</span>
          )}
        </div>
      </div>

      {/* Inline Before → After Rebalance Diff Pills */}
      {statDeltas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {statDeltas.map((d, i) => (
            <span
              key={`${d.date}-${i}`}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] bg-amber-500/15 border border-amber-400/30 text-amber-200 font-mono"
            >
              <span className="text-amber-400 font-sans font-semibold">{d.category}:</span>
              <span>{d.summary}</span>
            </span>
          ))}
        </div>
      )}

      {/* Confirmed Recipients */}
      {entry.confirmedRecipients.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1.5">
          {entry.confirmedRecipients.slice(0, expanded ? undefined : 6).map((rec) => (
            <RecipientChip
              key={`${rec.pokemonId}-${rec.status ?? "added"}`}
              recipient={rec}
              variant="confirmed"
            />
          ))}
        </div>
      )}

      {/* Possible Recipients via LeekDuck */}
      {entry.possibleRecipients.length > 0 && (
        <div className="rounded-lg bg-violet-950/20 border border-violet-500/30 p-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-violet-300">
              Likely Recipients (via LeekDuck &amp; Learnset Signals)
            </span>
            <span className="text-violet-300/70">Not yet confirmed on GameInfo</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {entry.possibleRecipients.map((rec) => (
              <RecipientChip
                key={`${rec.pokemonId}-${rec.name}`}
                recipient={rec}
                variant="possible"
              />
            ))}
          </div>
        </div>
      )}

      {/* Footer toggle row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[11px]">
        <div className="flex items-center gap-3">
          {entry.changes.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              {expanded
                ? "Hide changelog"
                : `Changelog (${entry.changes.length})`}
            </button>
          )}
          {entry.confirmedRecipients.length > 6 && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="text-yellow-400 hover:underline"
            >
              +{entry.confirmedRecipients.length - 6} more Pokémon
            </button>
          )}
        </div>
        {entry.confirmedRecipients.length === 0 && entry.possibleRecipients.length === 0 && (
          <span className="text-gray-500 italic">No Pokémon assigned yet</span>
        )}
      </div>

      {expanded && entry.changes.length > 0 && (
        <ul className="space-y-1 text-[11px] text-gray-300">
          {entry.changes.map((ch, idx) => (
            <li
              key={`${ch.date}-${ch.category}-${idx}`}
              className="rounded bg-white/5 px-2 py-1"
            >
              <span className="font-mono text-gray-400">{ch.displayDate}</span> ·{" "}
              <span className="text-yellow-400/90 font-medium">{ch.category}</span>:{" "}
              <span>{ch.summary}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

const LAST_SEEN_KEY = "go-companion-movepool-seen-v1";

export function MovePoolExplorer() {
  const { pokemon: allPokemon, moves: existingMoves } = useGameData();
  const [pool, setPool] = useState<LiveMovePool | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [lastSeen, setLastSeen] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLastSeen(window.localStorage.getItem(LAST_SEEN_KEY));
    } catch {
      // Ignore storage errors
    }
    let cancelled = false;
    fetchLiveMovePool()
      .then((data) => {
        if (!cancelled) {
          setPool(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load move pool");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (!pool?.entries) return [];
    const q = query.trim().toLowerCase();

    return pool.entries.filter((entry) => {
      if (tab === "plus" && !entry.isPlusMove) return false;
      if (tab === "new" && !entry.isNewMove) return false;
      if (
        tab === "learnset" &&
        !entry.hasLearnChanges &&
        entry.confirmedRecipients.length === 0
      ) {
        return false;
      }
      if (tab === "predicted" && entry.possibleRecipients.length === 0) {
        return false;
      }
      if (tab === "rebalance" && !entry.hasStatChanges) return false;

      if (typeFilter !== "all") {
        const matchesType =
          entry.element === typeFilter ||
          Boolean(entry.variantTypes && entry.variantTypes.includes(typeFilter as typeof ALL_TYPES[number]));
        if (!matchesType) return false;
      }

      if (q) {
        const hay = [
          entry.moveName,
          entry.element,
          ...(entry.variantTypes || []),
          ...entry.confirmedRecipients.map((r) => `${r.name} ${r.pokedexNumber}`),
          ...entry.possibleRecipients.map((r) => `${r.name} ${r.reason || ""}`),
          ...entry.changes.map((c) => c.summary),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pool, tab, typeFilter, query]);

  const impactPredictions = useMemo(() => {
    if (!pool || !allPokemon || !existingMoves) return [];
    return computeMoveImpactPredictions(allPokemon, existingMoves, pool.entries, 12);
  }, [pool, allPokemon, existingMoves]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="card animate-pulse h-28 bg-slate-900/60" />
        ))}
      </div>
    );
  }

  if (error || !pool) {
    return (
      <div className="card border-red-500/30 bg-red-950/20 text-red-200">
        Unable to load Move Pool data ({error || "Unavailable"}). Please try refreshing.
      </div>
    );
  }

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: "all", label: "All", count: pool.summary.totalEntries },
    { key: "plus", label: "Mega Plus (+)", count: pool.summary.plusMovesCount },
    { key: "predicted", label: "LeekDuck Predicted", count: pool.summary.predictedOrUpcomingCount },
    { key: "new", label: "New Moves", count: pool.summary.newMovesCount },
    { key: "learnset", label: "Learnsets", count: pool.summary.learnsetUpdatesCount },
    { key: "rebalance", label: "Rebalances", count: pool.summary.statRebalancesCount },
  ];

  const unconfirmedMegasOnRadar = (pool.leekDuckMegaSignals || []).filter(
    (s) => !s.hasPlusMove
  );

  // Extract LeekDuck-announced featured moves NOT already in GameInfo-tracked entries OR
  // already released in moves.json (keeps repeat Community Day moves like Frenzy Plant out).
  const trackedMoveNames = new Set([
    ...pool.entries.map((e) => e.moveName.toLowerCase().replace(/\s*\+\s*$/, "").trim()),
    ...(existingMoves ?? []).map((m) => m.name.toLowerCase().replace(/\s*\+\s*$/, "").trim()),
  ]);
  const upcomingEventMoves = Object.values(pool.leekDuckEventCache || {})
    .flatMap((ev) =>
      (ev.featuredAttacks || [])
        .filter((atk) => atk.moveName && !trackedMoveNames.has(atk.moveName.toLowerCase().trim()))
        .map((atk) => ({
          ...atk,
          eventName: ev.eventName || "Upcoming Event",
          eventUrl: ev.eventUrl || "https://leekduck.com/events/",
          start: ev.start || null,
        }))
    )
    .filter((item, idx, arr) => arr.findIndex((x) => x.moveName.toLowerCase() === item.moveName.toLowerCase()) === idx);

  const lastSeenDate = lastSeen ? lastSeen.slice(0, 10) : null;
  const newSinceCount = lastSeenDate
    ? pool.entries.filter((e) => (e.latestDate || "") > lastSeenDate).length
    : 0;

  const markAllSeen = () => {
    const nowIso = new Date().toISOString();
    setLastSeen(nowIso);
    try {
      window.localStorage.setItem(LAST_SEEN_KEY, nowIso);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="space-y-3.5">
      {/* "What Changed Since Last Visit" Banner */}
      {newSinceCount > 0 ? (
        <div className="card px-3.5 py-2 border-yellow-400/40 bg-yellow-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-yellow-200 font-semibold">
            ✨ {newSinceCount} move{newSinceCount === 1 ? "" : "s"} updated since your last visit ({formatShortDate(lastSeen)})
          </span>
          <button
            type="button"
            onClick={markAllSeen}
            className="px-2.5 py-1 rounded bg-yellow-400/20 hover:bg-yellow-400/30 border border-yellow-400/40 text-yellow-200 font-semibold cursor-pointer"
          >
            Mark seen
          </button>
        </div>
      ) : !lastSeen ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={markAllSeen}
            className="text-[11px] text-gray-400 hover:text-yellow-400 cursor-pointer"
          >
            Save visit checkpoint to highlight future move updates
          </button>
        </div>
      ) : null}

      {/* Compact Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="card px-3 py-2 flex items-center justify-between">
          <span className="text-[11px] text-gray-400">Tracked Moves</span>
          <span className="text-lg font-bold text-white">{pool.summary.totalEntries}</span>
        </div>
        <div className="card px-3 py-2 border-fuchsia-500/30 flex items-center justify-between">
          <span className="text-[11px] text-fuchsia-300">Plus Moves (+)</span>
          <span className="text-lg font-bold text-white">{pool.summary.plusMovesCount}</span>
        </div>
        <div className="card px-3 py-2 border-violet-500/30 flex items-center justify-between">
          <span className="text-[11px] text-violet-300">LeekDuck Predicted</span>
          <span className="text-lg font-bold text-white">
            {pool.summary.predictedOrUpcomingCount}
          </span>
        </div>
        <div className="card px-3 py-2 border-emerald-500/30 flex items-center justify-between">
          <span className="text-[11px] text-emerald-300">Confirmed Pools</span>
          <span className="text-lg font-bold text-white">
            {pool.summary.learnsetUpdatesCount}
          </span>
        </div>
      </div>

      {/* Separate Upcoming New Event Moves Strip (LeekDuck-only, not yet on GameInfo) */}
      {upcomingEventMoves.length > 0 && (
        <section className="card px-3.5 py-2.5 border-amber-500/35 bg-amber-950/15 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-amber-200 uppercase tracking-wider">
              Upcoming New Event Moves (Not Yet on GameInfo)
            </span>
            <span className="text-[10px] text-amber-200/70">Via LeekDuck announcements</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {upcomingEventMoves.map((mv) => {
              const safeUrl = safeExternalUrl(mv.eventUrl) || "https://leekduck.com/events/";
              return (
                <a
                  key={mv.moveName}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-slate-900/80 border border-amber-500/25 hover:border-yellow-400/50 px-3 py-2 space-y-0.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{mv.moveName}</span>
                    {mv.element && <TypeBadge type={mv.element} size="xs" variant="solid" />}
                  </div>
                  <div className="text-[11px] text-gray-300">
                    {mv.recipientName ? `Featured for ${mv.recipientName} · ` : ""}
                    {mv.eventName}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300/90">
                    {mv.pvePower ? `PvE ${mv.pvePower}` : ""}
                    {mv.pvePower && mv.pvpPower ? " · " : ""}
                    {mv.pvpPower ? `PvP ${mv.pvpPower}` : ""}
                    {mv.start ? ` · ${formatShortDate(mv.start)}` : ""}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Confirmed New Move Ranking Impact (Before → After) */}
      {impactPredictions.length > 0 && (
        <section id="impact" className="card p-3.5 border-emerald-500/30 bg-emerald-950/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Confirmed New Move Ranking Impact (Unique Upgrades)
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Before → After Lv.40 raid eDPS &amp; type rank strictly for unique confirmed additions that improve a Pokémon&apos;s best moveset (already-known/no-upgrade repeats excluded).
              </p>
            </div>
            <Link href="/db/best/raid-attackers" className="text-[11px] text-yellow-400 hover:underline">
              Open Raid Tier List →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {impactPredictions.map((pred) => (
              <Link
                key={pred.key}
                href={`/pokedex/${pred.pokemonId}`}
                className="rounded-lg bg-slate-900/85 border border-white/10 hover:border-emerald-400/50 p-2.5 space-y-1.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={
                        pred.spriteUrl ||
                        `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pred.pokedexNumber}.png`
                      }
                      alt={pred.pokemonName}
                      width={28}
                      height={28}
                      loading="lazy"
                      className="w-7 h-7 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span>{pred.pokemonName}</span>
                        {pred.releaseStatus === "unreleased" && (
                          <span className="px-1 rounded text-[8px] bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">
                            {pred.releaseDate ? pred.releaseDate : "Upcoming"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-gray-300">
                        <TypeBadge type={pred.element} size="xs" variant="pill" />
                        <span className="font-semibold text-yellow-300 truncate">{pred.moveName}</span>
                        {pred.isPendingInGameData && (
                          <span className="text-[9px] text-cyan-300 shrink-0">Pending</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-emerald-300 shrink-0">
                    +{pred.deltaPct.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono bg-slate-950/60 rounded px-2 py-1 border border-white/5">
                  <span className="text-gray-400">
                    #{pred.beforeRank} ({pred.beforeEdps.toFixed(2)})
                  </span>
                  <span className="text-gray-500">→</span>
                  <span className="flex items-center gap-1 text-white font-bold">
                    <span className={cn("px-1 rounded border text-[9px]", getTierBadgeStyle(pred.afterTier))}>
                      {pred.afterTier}
                    </span>
                    #{pred.afterRank} ({pred.afterEdps.toFixed(2)})
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Compact LeekDuck Mega Radar */}
      {unconfirmedMegasOnRadar.length > 0 && (
        <section className="card px-3 py-2 border-violet-500/30 bg-violet-950/15 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-violet-200 uppercase tracking-wider shrink-0">
            LeekDuck Mega Radar:
          </span>
          <div className="flex flex-wrap gap-1.5 flex-1">
            {unconfirmedMegasOnRadar.map((sig) => {
              const safeEventUrl = safeExternalUrl(sig.eventUrl) || "https://leekduck.com/events/";
              return (
              <a
                key={sig.megaName}
                href={safeEventUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded bg-slate-900/80 border border-violet-500/30 hover:border-yellow-400/50 px-2 py-0.5 text-[11px] transition-colors"
              >
                <span className="font-semibold text-white">{sig.megaName}</span>
                {sig.isSuperMega && (
                  <span className="px-1 rounded bg-fuchsia-500/25 text-fuchsia-300 text-[9px] font-bold">
                    Super
                  </span>
                )}
                {sig.types.slice(0, 2).map((t) => (
                  <TypeBadge key={t} type={t} size="xs" variant="pill" />
                ))}
              </a>
              );
            })}
          </div>
          <span className="text-[10px] text-gray-400 shrink-0">
            Synced {formatShortDate(pool.gameInfoGeneratedAt)}
          </span>
        </section>
      )}

      {/* Compact Filters & Search Bar */}
      <div className="card px-3 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors border",
                tab === t.key
                  ? "bg-yellow-400 text-slate-950 border-yellow-400"
                  : "bg-white/5 text-gray-300 border-white/10 hover:text-white hover:bg-white/10"
              )}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search move or Pokémon..."
            className="w-full sm:w-56 bg-white/5 border border-white/10 rounded-md px-3 py-1.5 text-xs text-white placeholder-gray-500 focus-ring focus:border-yellow-400"
          />
          <select
            aria-label="Filter by move type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-white focus-ring focus:border-yellow-400 cursor-pointer"
          >
            <option value="all" className="bg-slate-900 text-white">
              All Types
            </option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t} className="bg-slate-900 text-white">
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results count */}
      <div className="text-[11px] text-gray-400 px-0.5">
        Showing {filteredEntries.length} of {pool.entries.length} GameInfo-tracked moves
      </div>

      {filteredEntries.length === 0 ? (
        <div className="card text-center py-8 text-sm text-gray-400">
          No moves match your current filter. Try clearing the search or switching tabs.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredEntries.map((entry) => (
            <MovePoolCard
              key={entry.id}
              entry={entry}
              isNewSinceVisit={Boolean(lastSeenDate && (entry.latestDate || "") > lastSeenDate)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
