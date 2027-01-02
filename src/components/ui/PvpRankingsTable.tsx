"use client";

import { useMemo, useState, Fragment } from "react";
import Link from "next/link";
import type { PvpCategoryKey, PvpPokemonEntry, PvpLeagueKey } from "@/lib/data/pvp.server";
import { ALL_TYPES, PokemonType, TYPE_HEX } from "@/lib/types/game";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

interface PvpRankingsTableProps {
  leagueKey: PvpLeagueKey;
  leagueName: string;
  cpCap: number | null;
  pokemon: PvpPokemonEntry[];
}

const CATEGORIES: Array<{ key: PvpCategoryKey; label: string; desc: string }> = [
  { key: "overall", label: "Overall", desc: "Balanced weighted score across Leads, Closers, Switches & Consistency" },
  { key: "leads", label: "Leads", desc: "2v2 equal-shield opening matchups" },
  { key: "switches", label: "Safe Switches", desc: "Recovered energy advantage when counter-swapped" },
  { key: "closers", label: "Closers", desc: "0v0 shield endgame sweepers" },
  { key: "chargers", label: "Chargers", desc: "Energy-lead & multi-shield pressure" },
  { key: "attackers", label: "Attackers", desc: "Shield-down & chip-damage aggression" },
  { key: "consistency", label: "Consistency", desc: "Reliable performance without bait reliance" },
];

type SortField = "score" | "rating" | "product" | "atk" | "def" | "hp" | "cp";

function getScoreBadge(score: number): string {
  if (score >= 90) return "bg-yellow-500/20 text-yellow-300 border-yellow-500/40";
  if (score >= 82) return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
  if (score >= 74) return "bg-sky-500/20 text-sky-300 border-sky-500/40";
  return "bg-slate-700/40 text-gray-300 border-white/10";
}

function formatOpponentLabel(opponentId: string): string {
  return opponentId
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function MovePill({
  name,
  type,
  isElite,
}: {
  name: string | null;
  type: PokemonType | null;
  isElite?: boolean;
}) {
  if (!name) return <span className="text-gray-600">—</span>;
  const hex = type ? TYPE_HEX[type] : "#64748b";
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium border border-white/10 whitespace-nowrap"
      style={{ backgroundColor: `${hex}22`, color: "#f8fafc" }}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: hex }}
      />
      <span>
        {name}
        {isElite ? "*" : ""}
      </span>
    </span>
  );
}

export function PvpRankingsTable({
  leagueKey,
  leagueName,
  cpCap,
  pokemon,
}: PvpRankingsTableProps) {
  const [category, setCategory] = useState<PvpCategoryKey>("overall");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [includeShadows, setIncludeShadows] = useState<boolean>(true);
  const [includeMegas, setIncludeMegas] = useState<boolean>(leagueKey === "master");
  const [includeXL, setIncludeXL] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<SortField>("score");
  const [limit, setLimit] = useState<number>(100);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const scoredEntries = useMemo(() => {
    return pokemon.map((entry) => {
      const activeScore =
        category === "overall"
          ? entry.score
          : (entry.categoryScores?.[category]?.score ?? entry.score);
      const activeRank =
        category === "overall"
          ? entry.rank
          : (entry.categoryScores?.[category]?.rank ?? entry.rank);
      return {
        ...entry,
        activeScore,
        activeRank,
      };
    });
  }, [pokemon, category]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return scoredEntries
      .filter((entry) => {
        if (!includeShadows && entry.isShadow) return false;
        if (!includeMegas && entry.isMega) return false;
        if (!includeXL && entry.isXL) return false;
        if (selectedType !== "all" && !entry.types.includes(selectedType as PokemonType)) {
          return false;
        }
        if (q) {
          const matchesName = entry.name.toLowerCase().includes(q);
          const matchesMoves =
            entry.fastMove?.toLowerCase().includes(q) ||
            entry.chargedMove?.toLowerCase().includes(q) ||
            entry.chargedMove2?.toLowerCase().includes(q);
          if (!matchesName && !matchesMoves) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "rating":
            return b.rating - a.rating || b.activeScore - a.activeScore;
          case "product":
            return (b.stats?.product ?? 0) - (a.stats?.product ?? 0);
          case "atk":
            return (b.stats?.atk ?? 0) - (a.stats?.atk ?? 0);
          case "def":
            return (b.stats?.def ?? 0) - (a.stats?.def ?? 0);
          case "hp":
            return (b.stats?.hp ?? 0) - (a.stats?.hp ?? 0);
          case "cp":
            return (b.cp ?? 0) - (a.cp ?? 0);
          case "score":
          default:
            return b.activeScore - a.activeScore || a.activeRank - b.activeRank;
        }
      });
  }, [scoredEntries, includeShadows, includeMegas, includeXL, selectedType, searchQuery, sortBy]);

  const topByType = useMemo(() => {
    const eligible = scoredEntries
      .filter((entry) => {
        if (!includeShadows && entry.isShadow) return false;
        if (!includeMegas && entry.isMega) return false;
        if (!includeXL && entry.isXL) return false;
        return true;
      })
      .sort((a, b) => b.activeScore - a.activeScore || a.activeRank - b.activeRank);

    return ALL_TYPES.map((type) => {
      const top = eligible.find((r) => r.types.includes(type));
      return top ? { type, entry: top } : null;
    }).filter((item): item is { type: PokemonType; entry: (typeof scoredEntries)[number] } => item !== null);
  }, [scoredEntries, includeShadows, includeMegas, includeXL]);

  const displayed = filtered.slice(0, limit);
  const activeCatMeta = CATEGORIES.find((c) => c.key === category) ?? CATEGORIES[0];

  return (
    <div className="space-y-8">
      {/* Category Tabs */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">PvP Ranking Role</h2>
            <p className="text-xs text-gray-400">{activeCatMeta.desc}</p>
          </div>
          <span className="text-xs font-mono text-gray-400">
            Showing {displayed.length} of {filtered.length} Pokémon ({cpCap ? `${cpCap} CP Cap` : "Open Level 50"})
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border",
                category === cat.key
                  ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search, Sort & Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-white/10">
          <div className="md:col-span-5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by Pokémon or move name..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-yellow-400"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              aria-label="Sort PvP rankings"
              className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
            >
              <option value="score">Sort: PvPoke Score</option>
              <option value="rating">Sort: Battle Rating</option>
              <option value="product">Sort: Stat Product</option>
              <option value="atk">Sort: Effective Attack</option>
              <option value="def">Sort: Effective Defense</option>
              <option value="hp">Sort: HP</option>
              <option value="cp">Sort: League CP</option>
            </select>
          </div>

          <div className="md:col-span-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIncludeShadows((v) => !v)}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                includeShadows
                  ? "bg-purple-500/20 text-purple-200 border-purple-400/40"
                  : "bg-white/5 text-gray-400 border-white/10"
              )}
            >
              {includeShadows ? "✓ Shadows" : "No Shadows"}
            </button>
            <button
              type="button"
              onClick={() => setIncludeMegas((v) => !v)}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                includeMegas
                  ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
                  : "bg-white/5 text-gray-400 border-white/10"
              )}
            >
              {includeMegas ? "✓ Megas" : "No Megas"}
            </button>
            <button
              type="button"
              onClick={() => setIncludeXL((v) => !v)}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                includeXL
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/40"
                  : "bg-white/5 text-gray-400 border-white/10"
              )}
            >
              {includeXL ? "✓ XL (Lv41+)" : "No XL"}
            </button>
          </div>
        </div>

        {/* Type Filter Bar */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setSelectedType("all")}
            className={cn(
              "px-2.5 py-1 rounded text-xs font-medium transition-colors border",
              selectedType === "all"
                ? "bg-white text-slate-950 border-white"
                : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
            )}
          >
            All Types
          </button>
          {ALL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType((cur) => (cur === type ? "all" : type))}
              className={cn(
                "px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors border",
                selectedType === type
                  ? "ring-2 ring-white text-white border-transparent"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
              )}
              style={
                selectedType === type
                  ? { backgroundColor: TYPE_HEX[type] }
                  : undefined
              }
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Main Rankings Table */}
      <section className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span>🏆</span> Top Pokémon — {leagueName} ({activeCatMeta.label})
          </h2>
          <p className="text-xs text-gray-400">
            Click a row to view Key Matchups, Counters &amp; Meta Notes • * = Legacy / Elite TM move
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-400 border-b border-white/10 text-xs uppercase tracking-wider bg-slate-900/50">
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 pr-4">Pokémon</th>
                <th className="py-3 pr-3">Types</th>
                <th className="py-3 pr-3 text-right">Score</th>
                <th className="py-3 pr-3 text-right">Rating</th>
                <th className="py-3 pr-3 text-right">League CP / Rank 1 IV</th>
                <th className="py-3 pr-3 text-right hidden lg:table-cell">Stat Prod</th>
                <th className="py-3 pr-3">Fast Move</th>
                <th className="py-3 pr-4">Charged Moves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {displayed.map((r, i) => {
                const isExpanded = expandedId === r.speciesId;
                const linkDexId = r.pokedexId || (r.id === "minior-core" ? "minior-core" : null);
                const spriteSrc =
                  r.id === "minior-core"
                    ? "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/10136.png"
                    : r.spriteUrl;
                return (
                  <Fragment key={`${r.speciesId}-${i}`}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : r.speciesId)}
                      className="hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <td
                        className="py-3 px-4 font-mono text-gray-300 font-semibold"
                        title={`Global ${activeCatMeta.label} Rank #${r.activeRank}`}
                      >
                        #{r.activeRank}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          {spriteSrc ? (
                            <img
                              src={spriteSrc}
                              alt={r.name}
                              width={36}
                              height={36}
                              loading="lazy"
                              className="w-9 h-9 object-contain shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded bg-white/5 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {linkDexId ? (
                                <Link
                                  href={`/pokedex/${linkDexId}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className={cn(
                                    "font-semibold hover:underline",
                                    r.isShadow
                                      ? "text-purple-300"
                                      : r.isMega
                                      ? "text-amber-300"
                                      : "text-white"
                                  )}
                                >
                                  {r.name}
                                </Link>
                              ) : (
                                <span
                                  className={cn(
                                    "font-semibold",
                                    r.isShadow ? "text-purple-300" : "text-white"
                                  )}
                                >
                                  {r.name}
                                </span>
                              )}
                              {r.name.includes("(Busted)") && r.pokedexId?.includes("disguised") && (
                                <span
                                  title="Pokédex only contains the Disguised form entry; this link opens Mimikyu (Disguised)."
                                  className="px-1 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/30 text-[9px] font-medium whitespace-nowrap"
                                >
                                  Links to Disguised
                                </span>
                              )}
                              {r.isShadow && (
                                <span className="text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded">
                                  Shadow
                                </span>
                              )}
                              {r.isMega && (
                                <span className="text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded">
                                  Mega
                                </span>
                              )}
                              {r.isXL && (
                                <span className="text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                                  XL
                                </span>
                              )}
                            </div>
                            {r.stats?.atk && r.stats?.def && r.stats?.hp && (
                              <div className="text-[11px] text-gray-500 font-mono">
                                Atk {r.stats.atk} / Def {r.stats.def} / HP {r.stats.hp}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex gap-1">
                          {r.types.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" variant="pill" />
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <span
                          className={cn(
                            "inline-block font-mono font-bold text-xs px-2 py-0.5 rounded border",
                            getScoreBadge(r.activeScore)
                          )}
                        >
                          {r.activeScore.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-gray-300">{r.rating}</td>
                      <td className="py-3 pr-3 text-right">
                        <div className="font-mono text-gray-200">{r.cp ? r.cp.toLocaleString() : "—"}</div>
                        {r.level && (
                          <div className="text-[10px] text-gray-500 font-mono">
                            Lv.{r.level}
                            {r.ivs ? ` (${r.ivs.atk}/${r.ivs.def}/${r.ivs.sta})` : ""}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-gray-300 hidden lg:table-cell">
                        {r.stats?.product ? r.stats.product.toLocaleString() : "—"}
                      </td>
                      <td className="py-3 pr-3">
                        <MovePill name={r.fastMove} type={r.fastMoveType} isElite={r.fastMoveElite} />
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1.5">
                          <MovePill name={r.chargedMove} type={r.chargedMoveType} isElite={r.chargedMoveElite} />
                          {r.chargedMove2 && (
                            <MovePill name={r.chargedMove2} type={r.chargedMove2Type} isElite={r.chargedMove2Elite} />
                          )}
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-900/70">
                        <td colSpan={9} className="px-6 py-4 space-y-3">
                          {r.editorNotes && (
                            <p className="text-xs text-gray-300 leading-relaxed border-l-2 border-yellow-400 pl-3">
                              {r.editorNotes}
                            </p>
                          )}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div>
                              <h4 className="font-semibold text-emerald-400 mb-1.5">Key Wins</h4>
                              <div className="flex flex-wrap gap-1.5">
                                {(r.matchups || []).map((m) => (
                                  <span
                                    key={m.opponent}
                                    className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-200"
                                  >
                                    {formatOpponentLabel(m.opponent)}{" "}
                                    <span className="font-mono text-emerald-400">({m.rating})</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div>
                              <h4 className="font-semibold text-rose-400 mb-1.5">Key Losses / Counters</h4>
                              <div className="flex flex-wrap gap-1.5">
                                {(r.counters || []).map((c) => (
                                  <span
                                    key={c.opponent}
                                    className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-200"
                                  >
                                    {formatOpponentLabel(c.opponent)}{" "}
                                    <span className="font-mono text-rose-400">({c.rating})</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}

              {displayed.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400">
                    No Pokémon match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > limit && (
          <div className="p-4 border-t border-white/10 text-center">
            <button
              type="button"
              onClick={() => setLimit((cur) => cur + 100)}
              className="btn-secondary text-xs"
            >
              Show More ({filtered.length - limit} remaining)
            </button>
          </div>
        )}
      </section>

      {/* Top Pokémon by Type */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">Top Pokémon by Type ({activeCatMeta.label})</h2>
          <p className="text-xs text-gray-400">Highest-ranked {leagueName} representative for each of the 18 types</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {topByType.map(({ type, entry }) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className="card p-4 text-left hover:border-yellow-400/40 transition-colors flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <TypeBadge type={type} size="xs" variant="solid" />
                <span className="text-xs font-mono font-bold text-yellow-300">
                  {entry.activeScore.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {entry.spriteUrl && (
                  <img
                    src={entry.spriteUrl}
                    alt={entry.name}
                    width={32}
                    height={32}
                    loading="lazy"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className={cn("text-xs font-semibold truncate", entry.isShadow ? "text-purple-300" : "text-white")}>
                    {entry.name}
                  </div>
                  <div className="text-[10px] text-gray-400 font-mono">
                    {entry.cp ? `${entry.cp} CP` : "—"}
                  </div>
                </div>
              </div>
              <div className="text-[10px] text-gray-400 truncate">
                {entry.fastMove} + {entry.chargedMove}
                {entry.chargedMove2 ? ` / ${entry.chargedMove2}` : ""}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
