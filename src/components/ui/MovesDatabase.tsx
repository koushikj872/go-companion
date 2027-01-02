"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useGameData } from "@/lib/data/use-game-data";
import { Move, Pokemon } from "@/lib/data/types";
import { ALL_TYPES } from "@/lib/types/game";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { HIDDEN_POWER_ID, isValidHiddenPowerType } from "@/lib/data/raid-tiering";
import { cn } from "@/lib/utils";

type CategoryFilter = "standard" | "fast" | "charged" | "plus" | "max" | "all";
type SortKey = "dps" | "power" | "dpe" | "energy" | "duration" | "learners" | "name";

interface LearnerInfo {
  id: string;
  name: string;
  pokedexNumber: number;
  tag: "Regular" | "Elite *" | "Special";
  isMega: boolean;
  isShadow: boolean;
}

function getMoveMetrics(m: Move) {
  const durationSec = m.durationMs > 0 ? m.durationMs / 1000 : 0;
  const energyAbs = Math.abs(m.energyDelta || 0);
  const dps = durationSec > 0 ? m.power / durationSec : 0;
  const dpe = m.moveType === "charged" && energyAbs > 0 ? m.power / energyAbs : 0;
  const isPlus = m.id.endsWith("_PLUS") || m.id.endsWith("_PLUS_PLUS") || m.name.endsWith("+");
  const isMax = Boolean(m.isMaxMove || m.isGmaxMove);
  return { durationSec, energyAbs, dps, dpe, isPlus, isMax };
}

export function MovesDatabase() {
  const { pokemon, moves, loading } = useGameData();
  const [category, setCategory] = useState<CategoryFilter>("standard");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("dps");
  const [hideUnavailable, setHideUnavailable] = useState(true);
  const [expandedMoveId, setExpandedMoveId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const learnersByMove = useMemo(() => {
    const map = new Map<string, LearnerInfo[]>();
    const add = (mid: string, p: Pokemon, tag: LearnerInfo["tag"]) => {
      let arr = map.get(mid);
      if (!arr) {
        arr = [];
        map.set(mid, arr);
      }
      if (!arr.some((x) => x.id === p.id)) {
        arr.push({
          id: p.id,
          name: p.name,
          pokedexNumber: p.pokedexNumber,
          tag,
          isMega: p.isMega,
          isShadow: p.isShadow,
        });
      }
    };

    for (const p of pokemon ?? []) {
      if (p.isDynamax && !p.isGigantamax) continue;
      for (const id of p.fastMoveIds || []) add(id, p, "Regular");
      for (const id of p.chargedMoveIds || []) add(id, p, "Regular");
      for (const id of p.eliteFastMoveIds || []) add(id, p, "Elite *");
      for (const id of p.eliteChargedMoveIds || []) add(id, p, "Elite *");
      for (const id of p.specialMoveIds || []) add(id, p, "Special");
      if (p.maxBattleData?.availableMaxMoveIds) {
        for (const id of p.maxBattleData.availableMaxMoveIds) add(id, p, "Special");
      }
    }
    return map;
  }, [pokemon]);

  const enriched = useMemo(() => {
    const bySignature = new Map<
      string,
      {
        move: Move;
        metrics: ReturnType<typeof getMoveMetrics>;
        learners: LearnerInfo[];
        isInternal: boolean;
      }
    >();
    for (const m of moves ?? []) {
      const learners = learnersByMove.get(m.id) || [];
      const sig = `${m.name}|${m.type}|${m.moveType}|${m.power}|${m.energyDelta}|${m.durationMs}`;
      const existing = bySignature.get(sig);
      if (existing) {
        for (const l of learners) {
          if (!existing.learners.some((x) => x.id === l.id)) existing.learners.push(l);
        }
        existing.isInternal = existing.learners.length === 0 || existing.move.power >= 5000;
        continue;
      }
      const isInternal = learners.length === 0 || m.power >= 5000;
      bySignature.set(sig, {
        move: m,
        metrics: getMoveMetrics(m),
        learners: [...learners],
        isInternal,
      });
    }
    return Array.from(bySignature.values());
  }, [moves, learnersByMove]);

  const counts = useMemo(() => {
    let standard = 0;
    let fast = 0;
    let charged = 0;
    let plus = 0;
    let max = 0;
    for (const item of enriched) {
      if (item.metrics.isMax) {
        max++;
      } else {
        standard++;
        if (item.metrics.isPlus) plus++;
        if (item.move.moveType === "fast") fast++;
        else charged++;
      }
    }
    return { total: enriched.length, standard, fast, charged, plus, max };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = enriched.filter(({ move, metrics, learners, isInternal }) => {
      if (hideUnavailable && isInternal) return false;
      if (category === "standard" && metrics.isMax) return false;
      if (category === "fast" && (move.moveType !== "fast" || metrics.isMax)) return false;
      if (category === "charged" && (move.moveType !== "charged" || metrics.isMax)) return false;
      if (category === "plus" && !metrics.isPlus) return false;
      if (category === "max" && !metrics.isMax) return false;
      if (typeFilter !== "all") {
        if (move.id === HIDDEN_POWER_ID) {
          if (!isValidHiddenPowerType(typeFilter)) return false;
        } else if (move.type !== typeFilter) {
          return false;
        }
      }
      if (q) {
        const hitMove = move.name.toLowerCase().includes(q) || move.id.toLowerCase().includes(q);
        const hitLearner = learners.some((l) => l.name.toLowerCase().includes(q));
        if (!hitMove && !hitLearner) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "power") return b.move.power - a.move.power;
      if (sortBy === "dpe") return b.metrics.dpe - a.metrics.dpe;
      if (sortBy === "energy") return b.metrics.energyAbs - a.metrics.energyAbs;
      if (sortBy === "duration") return a.metrics.durationSec - b.metrics.durationSec;
      if (sortBy === "learners") return b.learners.length - a.learners.length;
      if (sortBy === "name") return a.move.name.localeCompare(b.move.name);
      return b.metrics.dps - a.metrics.dps;
    });
    return list;
  }, [enriched, category, typeFilter, query, sortBy, hideUnavailable]);

  const visible = showAll ? filtered : filtered.slice(0, 80);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <section className="card p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search move or Pokémon (e.g. Blast Burn, Mewtwo)…"
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
          />
          <select
            aria-label="Filter move element"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white cursor-pointer"
          >
            <option value="all">All 18 Types</option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t} className="capitalize">
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort moves"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white cursor-pointer"
          >
            <option value="dps">Sort: PvE DPS ↓</option>
            <option value="power">Sort: Power ↓</option>
            <option value="dpe">Sort: DPE (Power/Energy) ↓</option>
            <option value="energy">Sort: Energy ↓</option>
            <option value="duration">Sort: Fastest Duration ↑</option>
            <option value="learners">Sort: Most Learners ↓</option>
            <option value="name">Sort: Name A–Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "standard", label: `Standard Raid (${loading ? "…" : counts.standard})` },
              { id: "fast", label: `Fast (${loading ? "…" : counts.fast})` },
              { id: "charged", label: `Charged (${loading ? "…" : counts.charged})` },
              { id: "plus", label: `Plus + (${loading ? "…" : counts.plus})` },
              { id: "max", label: `Max / G-Max (${loading ? "…" : counts.max})` },
              { id: "all", label: `All (${loading ? "…" : counts.total})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id as CategoryFilter)}
                className={cn(
                  "px-2.5 py-1 rounded-md border font-semibold cursor-pointer transition-colors",
                  category === t.id
                    ? "bg-yellow-400 text-slate-950 border-yellow-400"
                    : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-gray-300 cursor-pointer hover:text-white">
              <input
                type="checkbox"
                checked={hideUnavailable}
                onChange={(e) => setHideUnavailable(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-yellow-400"
              />
              <span>Hide unavailable / 0-learner moves</span>
            </label>
            <span className="text-gray-400 font-mono">
              {loading ? "Loading…" : `${filtered.length} matching moves`}
            </span>
          </div>
        </div>
        {category === "all" && (
          <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/25 rounded-md px-2.5 py-1.5">
            Note: Max / G-Max moves (250–450 power) scale differently than standard raid moves — switch to <strong>Standard Raid</strong> or <strong>Max / G-Max</strong> for apples-to-apples DPS sorting.
          </p>
        )}
      </section>

      {/* Moves Table */}
      <section className="card p-3.5 overflow-x-auto">
        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Loading moves database…</div>
        ) : visible.length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">
            No moves match your current filters.
          </div>
        ) : (
          <>
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="text-left text-gray-400 border-b border-white/10 text-[11px] uppercase tracking-wider">
                  <th className="pb-2.5 pr-3">Move</th>
                  <th className="pb-2.5 pr-3">Type</th>
                  <th className="pb-2.5 pr-3">Cat.</th>
                  <th className="pb-2.5 pr-3 text-right">Power</th>
                  <th className="pb-2.5 pr-3 text-right">Energy</th>
                  <th className="pb-2.5 pr-3 text-right">Time</th>
                  <th className="pb-2.5 pr-3 text-right">DPS</th>
                  <th className="pb-2.5 pr-3 text-right">DPE</th>
                  <th className="pb-2.5 text-right">Learners</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ move, metrics, learners, isInternal }) => {
                  const isExpanded = expandedMoveId === move.id;
                  return (
                    <Fragment key={move.id}>
                      <tr
                        className="border-b border-white/5 hover:bg-white/5 transition-colors"
                      >
                        <td className="py-2 pr-3 font-semibold text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{move.name}</span>
                            {isInternal && (
                              <span className="px-1 py-0.5 rounded text-[9px] bg-red-500/20 text-red-300 border border-red-400/30">
                                Unavailable / Internal
                              </span>
                            )}
                            {metrics.isPlus && (
                              <span className="px-1 py-0.5 rounded text-[9px] bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/30">
                                Plus
                              </span>
                            )}
                            {metrics.isMax && (
                              <span className="px-1 py-0.5 rounded text-[9px] bg-rose-500/20 text-rose-300 border border-rose-400/30">
                                {move.isGmaxMove ? "G-Max" : "Max"}
                              </span>
                            )}
                          </div>
                          {move.id === HIDDEN_POWER_ID && (
                            <div className="text-[10px] text-cyan-300/85 font-normal">
                              16 types (excl. Normal &amp; Fairy); no Normal STAB
                            </div>
                          )}
                          {move.specialCondition?.badge && (
                            <div className="text-[10px] text-amber-300/80 font-normal">
                              {move.specialCondition.badge}
                            </div>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          {move.id === HIDDEN_POWER_ID ? (
                            <VariableTypeBadge size="xs" label="Variable (16)" />
                          ) : (
                            <TypeBadge type={move.type} size="xs" variant="solid" />
                          )}
                        </td>
                        <td className="py-2 pr-3 capitalize text-gray-300">{move.moveType}</td>
                        <td className="py-2 pr-3 text-right font-mono text-white">
                          {metrics.isPlus
                            ? `${move.power} → ${Math.round(move.power * 1.3 * 10) / 10}`
                            : move.power}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-gray-300">
                          {move.energyDelta > 0 ? `+${move.energyDelta}` : move.energyDelta}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-gray-300">
                          {metrics.durationSec.toFixed(1)}s
                        </td>
                        <td className="py-2 pr-3 text-right font-mono font-bold text-yellow-400">
                          {metrics.dps.toFixed(2)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-emerald-300">
                          {move.moveType === "charged" ? metrics.dpe.toFixed(2) : "—"}
                        </td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMoveId(isExpanded ? null : move.id)
                            }
                            className="text-xs px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-gray-200 cursor-pointer whitespace-nowrap"
                          >
                            {learners.length} {isExpanded ? "▲" : "▼"}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${move.id}-learners`} className="bg-slate-950/70 border-b border-white/10">
                          <td colSpan={9} className="p-3 space-y-2">
                            {move.id === HIDDEN_POWER_ID && (
                              <p className="text-[11px] text-cyan-200/90 bg-cyan-500/10 border border-cyan-400/25 rounded-md px-2.5 py-1.5">
                                Hidden Power permanently rolls one of 16 types on catch/evolution (never <strong>Normal</strong> or <strong>Fairy</strong>; cannot be changed with a Fast TM). Pokémon only gain STAB when their rolled Hidden Power matches one of those 16 types.
                              </p>
                            )}
                            {learners.length === 0 ? (
                              <span className="text-xs text-gray-400">
                                No current Pokémon listed with this move in the GameMaster snapshot.
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {learners.slice(0, 60).map((l) => (
                                  <Link
                                    key={l.id}
                                    href={`/pokedex/${l.id}`}
                                    className="px-2 py-1 rounded bg-slate-900 border border-white/10 hover:border-yellow-400/50 text-[11px] text-white flex items-center gap-1"
                                  >
                                    <span>{l.name}</span>
                                    {l.tag === "Elite *" && (
                                      <span className="text-amber-400 font-bold">*</span>
                                    )}
                                    {l.tag === "Special" && (
                                      <span className="text-fuchsia-300 text-[9px]">SP</span>
                                    )}
                                  </Link>
                                ))}
                                {learners.length > 60 && (
                                  <span className="text-xs text-gray-400 self-center px-2">
                                    +{learners.length - 60} more
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>

            {filtered.length > 80 && !showAll && (
              <div className="pt-3 text-center">
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="btn-secondary text-xs cursor-pointer"
                >
                  Show all {filtered.length} moves
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
