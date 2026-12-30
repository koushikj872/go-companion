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
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { cn } from "@/lib/utils";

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
        "flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors",
        isRemoved
          ? "bg-red-950/30 border-red-500/30 text-red-200"
          : variant === "possible"
          ? "bg-violet-950/30 border-violet-500/30 hover:border-violet-400/60"
          : "bg-slate-900/80 border-white/10 hover:border-yellow-400/50"
      )}
    >
      <Link
        href={`/pokedex/${recipient.pokemonId}`}
        className="flex items-center gap-2.5 min-w-0 flex-1 group"
      >
        <img
          src={getSpriteSrc(recipient)}
          alt={recipient.name}
          width={36}
          height={36}
          loading="lazy"
          className="w-9 h-9 object-contain shrink-0 group-hover:scale-110 transition-transform"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-white group-hover:text-yellow-400 transition-colors truncate">
              {recipient.name}
            </span>
            <span className="text-[11px] font-mono text-gray-500">
              #{String(recipient.pokedexNumber).padStart(3, "0")}
            </span>
            {recipient.isMega && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                Mega
              </span>
            )}
            {isRemoved && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-500/20 text-red-300 border border-red-500/30">
                Removed
              </span>
            )}
            {variant === "possible" && recipient.confidence && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-500/25 text-violet-200 border border-violet-400/40">
                {recipient.confidence}
              </span>
            )}
          </div>
          {recipient.reason ? (
            <p className="text-xs text-violet-200/80 mt-0.5 line-clamp-2">{recipient.reason}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              {recipient.types.map((t) => (
                <TypeBadge key={t} type={t} size="xs" variant="pill" />
              ))}
              <span className="text-[11px] text-gray-500">
                · {recipient.source}
                {recipient.addedDate ? ` (${formatShortDate(recipient.addedDate)})` : ""}
              </span>
            </div>
          )}
        </div>
      </Link>
      {recipient.sourceUrl && (
        <a
          href={recipient.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-violet-300 hover:text-yellow-400 shrink-0 px-1.5 py-1 rounded bg-white/5"
          title="View LeekDuck event"
        >
          LeekDuck ↗
        </a>
      )}
    </div>
  );
}

function MovePoolCard({ entry }: { entry: MovePoolEntry }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="card border-white/10 hover:border-white/20 transition-colors flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-white">{entry.moveName}</h3>
            <TypeBadge type={entry.element} size="sm" variant="solid" />
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-white/10 text-gray-300 capitalize">
              {entry.moveType}
            </span>
            {entry.isPlusMove && (
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                Plus Move (+)
              </span>
            )}
            {entry.isNewMove && (
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                New Move
              </span>
            )}
            {entry.isLeekDuckUpcoming && (
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                Upcoming (LeekDuck)
              </span>
            )}
            {entry.hasStatChanges && !entry.isNewMove && (
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Rebalanced
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Latest update: <span className="text-gray-200">{formatShortDate(entry.latestDate)}</span>
            {entry.firstDate && entry.firstDate !== entry.latestDate
              ? ` · Added ${formatShortDate(entry.firstDate)}`
              : ""}
          </p>
        </div>

        <a
          href={entry.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-gray-400 hover:text-yellow-400 transition-colors shrink-0"
        >
          Source ↗
        </a>
      </div>

      {/* PvE / PvP Move Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg bg-slate-900/70 border border-white/10 p-3">
          <div className="text-gray-400 font-semibold uppercase tracking-wider text-[10px] mb-1.5">
            Raids &amp; Gyms (PvE)
          </div>
          {entry.pve && entry.pve.power !== null ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-200 font-mono">
              <span>
                DMG <strong className="text-white">{entry.pve.power}</strong>
              </span>
              {entry.pve.energyDelta !== null && (
                <span>
                  ENG{" "}
                  <strong className="text-white">
                    {entry.pve.energyDelta > 0
                      ? `+${entry.pve.energyDelta}`
                      : entry.pve.energyDelta}
                  </strong>
                </span>
              )}
              {entry.pve.durationMs !== null && (
                <span>
                  DUR <strong className="text-white">{(entry.pve.durationMs / 1000).toFixed(1)}s</strong>
                </span>
              )}
              {entry.pve.dps ? (
                <span>
                  DPS <strong className="text-yellow-400">{entry.pve.dps}</strong>
                </span>
              ) : null}
            </div>
          ) : (
            <span className="text-gray-500">PvE specs pending Game Master release</span>
          )}
          {entry.plusPowersByLevel && (
            <div className="mt-2 pt-2 border-t border-white/10 text-[11px] text-fuchsia-300">
              Mega Lvl 1→4 Power:{" "}
              <span className="font-mono font-semibold">
                {entry.plusPowersByLevel[1]} → {entry.plusPowersByLevel[2]} →{" "}
                {entry.plusPowersByLevel[3]} → {entry.plusPowersByLevel[4]}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-lg bg-slate-900/70 border border-white/10 p-3">
          <div className="text-gray-400 font-semibold uppercase tracking-wider text-[10px] mb-1.5">
            Trainer Battles (PvP)
          </div>
          {entry.pvp && entry.pvp.power !== null ? (
            <div className="space-y-1">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-200 font-mono">
                <span>
                  DMG <strong className="text-white">{entry.pvp.power}</strong>
                </span>
                {entry.pvp.energyDelta !== null && (
                  <span>
                    ENG{" "}
                    <strong className="text-white">
                      {entry.pvp.energyDelta > 0
                        ? `+${entry.pvp.energyDelta}`
                        : entry.pvp.energyDelta}
                    </strong>
                  </span>
                )}
                {entry.pvp.turns !== null && (
                  <span>
                    TURNS <strong className="text-white">{entry.pvp.turns}</strong>
                  </span>
                )}
              </div>
              {entry.pvp.effect && (
                <p className="text-[11px] text-cyan-300">{entry.pvp.effect}</p>
              )}
            </div>
          ) : (
            <span className="text-gray-500">PvP stats unchanged / TBA</span>
          )}
        </div>
      </div>

      {/* Confirmed Recipients */}
      {entry.confirmedRecipients.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-emerald-300 mb-2">
            Pokémon Getting This Move ({entry.confirmedRecipients.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {entry.confirmedRecipients.slice(0, expanded ? undefined : 6).map((rec) => (
              <RecipientChip
                key={`${rec.pokemonId}-${rec.status ?? "added"}`}
                recipient={rec}
                variant="confirmed"
              />
            ))}
          </div>
          {entry.confirmedRecipients.length > 6 && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-2 text-xs text-yellow-400 hover:underline"
            >
              Show all {entry.confirmedRecipients.length} Pokémon
            </button>
          )}
        </div>
      )}

      {/* Possible Recipients via LeekDuck */}
      {entry.possibleRecipients.length > 0 && (
        <div className="rounded-xl bg-violet-950/20 border border-violet-500/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-violet-300">
              Likely / Possible Recipients (via LeekDuck &amp; Learnset Signals)
            </span>
            <span className="text-[11px] text-violet-300/80">
              {entry.confirmedRecipients.length === 0
                ? "Predicted from upcoming LeekDuck schedule"
                : "Upcoming featured event"}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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

      {entry.confirmedRecipients.length === 0 && entry.possibleRecipients.length === 0 && (
        <p className="text-xs text-gray-500 italic">
          Move stats recorded on GameInfo — Pokémon learnset assignment not yet announced on GameInfo or LeekDuck.
        </p>
      )}

      {/* Change History */}
      {entry.changes.length > 0 && (
        <div className="pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs text-gray-400 hover:text-white transition-colors"
          >
            {expanded
              ? "Hide changelog"
              : `View changelog (${entry.changes.length} ${
                  entry.changes.length === 1 ? "update" : "updates"
                })`}
          </button>
          {expanded && (
            <ul className="mt-2 space-y-1.5 text-xs text-gray-300">
              {entry.changes.map((ch, idx) => (
                <li
                  key={`${ch.date}-${ch.category}-${idx}`}
                  className="rounded bg-white/5 px-2.5 py-1.5"
                >
                  <span className="font-mono text-gray-400">{ch.displayDate}</span> ·{" "}
                  <span className="text-yellow-400/90 font-medium">{ch.category}</span>:{" "}
                  <span>{ch.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

export function MovePoolExplorer() {
  const [pool, setPool] = useState<LiveMovePool | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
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
      if (
        tab === "predicted" &&
        entry.possibleRecipients.length === 0 &&
        !entry.isLeekDuckUpcoming
      ) {
        return false;
      }
      if (tab === "rebalance" && !entry.hasStatChanges) return false;

      if (typeFilter !== "all" && entry.element !== typeFilter) return false;

      if (q) {
        const hay = [
          entry.moveName,
          entry.element,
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

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="card animate-pulse h-40 bg-slate-900/60" />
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
    { key: "all", label: "All Updates", count: pool.summary.totalEntries },
    { key: "plus", label: "Mega Plus (+)", count: pool.summary.plusMovesCount },
    { key: "predicted", label: "LeekDuck Predicted & Upcoming", count: pool.summary.predictedOrUpcomingCount },
    { key: "new", label: "New Moves", count: pool.summary.newMovesCount },
    { key: "learnset", label: "Pokémon Learnsets", count: pool.summary.learnsetUpdatesCount },
    { key: "rebalance", label: "Rebalances", count: pool.summary.statRebalancesCount },
  ];

  const unconfirmedMegasOnRadar = (pool.leekDuckMegaSignals || []).filter(
    (s) => !s.hasPlusMove
  );

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card py-4">
          <div className="text-xs text-gray-400">Tracked Moves</div>
          <div className="text-2xl font-bold text-white mt-1">{pool.summary.totalEntries}</div>
        </div>
        <div className="card py-4 border-fuchsia-500/30">
          <div className="text-xs text-fuchsia-300">Mega Plus Moves (+)</div>
          <div className="text-2xl font-bold text-white mt-1">{pool.summary.plusMovesCount}</div>
        </div>
        <div className="card py-4 border-violet-500/30">
          <div className="text-xs text-violet-300">LeekDuck Predicted / Upcoming</div>
          <div className="text-2xl font-bold text-white mt-1">
            {pool.summary.predictedOrUpcomingCount}
          </div>
        </div>
        <div className="card py-4 border-emerald-500/30">
          <div className="text-xs text-emerald-300">Confirmed Move Additions</div>
          <div className="text-2xl font-bold text-white mt-1">
            {pool.summary.learnsetUpdatesCount}
          </div>
        </div>
      </div>

      {/* LeekDuck Mega & Super Mega Radar */}
      {unconfirmedMegasOnRadar.length > 0 && (
        <section className="card border-violet-500/30 bg-violet-950/15">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-violet-200 uppercase tracking-wider">
              LeekDuck Upcoming Mega &amp; Super Mega Radar
            </h2>
            <span className="text-xs text-gray-400">
              GameInfo synced {formatShortDate(pool.gameInfoGeneratedAt)} · LeekDuck active/upcoming
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unconfirmedMegasOnRadar.map((sig) => (
              <a
                key={sig.megaName}
                href={sig.eventUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900/80 border border-violet-500/30 hover:border-yellow-400/50 px-3 py-1.5 text-xs transition-colors"
              >
                <span className="font-semibold text-white">{sig.megaName}</span>
                {sig.isSuperMega && (
                  <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 text-[10px] font-bold">
                    Super Mega
                  </span>
                )}
                {sig.types.slice(0, 2).map((t) => (
                  <TypeBadge key={t} type={t} size="xs" variant="pill" />
                ))}
                <span className="text-gray-400 truncate max-w-[180px]">{sig.eventName}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Filters & Search */}
      <div className="card space-y-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border",
                tab === t.key
                  ? "bg-yellow-400 text-slate-950 border-yellow-400"
                  : "bg-white/5 text-gray-300 border-white/10 hover:text-white hover:bg-white/10"
              )}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search move or Pokémon (e.g. Weather Ball+, Froslass, Glalie, Armarouge)..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm text-white placeholder-gray-500 focus-ring focus:border-yellow-400"
            />
          </div>
          <div>
            <select
              aria-label="Filter by move type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus-ring focus:border-yellow-400 cursor-pointer"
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
      </div>

      {/* Move Entries */}
      <div className="text-xs text-gray-400">
        Showing {filteredEntries.length} of {pool.entries.length} moves
      </div>

      {filteredEntries.length === 0 ? (
        <div className="card text-center py-10 text-gray-400">
          No moves match your current filter. Try clearing the search or switching tabs.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredEntries.map((entry) => (
            <MovePoolCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}
