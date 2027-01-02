"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useGameData } from "@/lib/data/use-game-data";
import { computeGymDefenders, GymDefenderTier } from "@/lib/data/gym-eligibility";
import { isUntypedHiddenPower } from "@/lib/data/raid-tiering";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { cn } from "@/lib/utils";

const TIER_STYLES: Record<GymDefenderTier, string> = {
  S: "bg-purple-500/25 text-purple-200 border-purple-400/60",
  "A+": "bg-teal-500/25 text-teal-200 border-teal-400/60",
  A: "bg-emerald-500/25 text-emerald-200 border-emerald-400/50",
  "B+": "bg-sky-500/25 text-sky-200 border-sky-400/50",
  B: "bg-blue-500/20 text-blue-200 border-blue-400/40",
  C: "bg-slate-700/40 text-gray-300 border-white/15",
};

const POKEAPI_ART =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export function GymDefendersTable() {
  const { pokemon, moves, loading } = useGameData();
  const [level, setLevel] = useState<40 | 50>(40);
  const [includeShadows, setIncludeShadows] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"tank" | "bulk" | "gymHp" | "defDps">("tank");

  const movesMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves]);

  const defenders = useMemo(() => {
    if (!pokemon || pokemon.length === 0) return [];
    const list = computeGymDefenders(pokemon, movesMap, {
      level,
      includeShadows,
      searchQuery: query,
      limit: 100,
    });
    if (sortBy === "bulk") list.sort((a, b) => b.bulk - a.bulk);
    else if (sortBy === "gymHp") list.sort((a, b) => b.gymHp - a.gymHp);
    else if (sortBy === "defDps") list.sort((a, b) => b.defDps - a.defDps);
    return list;
  }, [pokemon, movesMap, level, includeShadows, query, sortBy]);

  return (
    <div className="space-y-4">
      {/* Formula & Eligibility Explainer */}
      <section className="card p-4 bg-slate-900/70 border-white/10 space-y-2 text-xs text-gray-300">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
          <span>Gym Defender Tank Formula</span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-mono text-[10px]">
            GymHP = 2 × HP
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/30 font-mono text-[10px]">
            Bulk = (DEF × GymHP) / 1000
          </span>
          <span className="px-2 py-0.5 rounded bg-yellow-500/15 text-yellow-300 border border-yellow-400/30 font-mono text-[10px]">
            Tank = Bulk × (0.70 + 0.30 × DefDPS/Max)
          </span>
        </div>
            <p className="text-gray-400 leading-relaxed">
          Automatically excludes <strong>Legendary</strong>, <strong>Mythical</strong> (except gym-legal <strong>Meltan &amp; Melmetal</strong>),{" "}
          <strong>Ultra Beasts</strong>, <strong>Mega / Primal</strong>, <strong>Dynamax / Gigantamax</strong>,{" "}
          <strong>Unreleased</strong>, battle-only forms, and <strong>Shedinja</strong>. Defensive DPS models Pokémon GO&apos;s ~2.0s gym AI attack pause.
          Global ranks, tiers, and Tank Scores are always computed across the full eligible pool before search filtering.
        </p>
      </section>

      {/* Controls */}
      <section className="card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter defenders (e.g. Blissey, Melmetal)…"
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 text-white placeholder-gray-500 w-60"
          />
          <select
            aria-label="Defender level"
            value={level}
            onChange={(e) => setLevel(Number(e.target.value) as 40 | 50)}
            className="bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value={40}>Level 40</option>
            <option value={50}>Level 50</option>
          </select>
          <select
            aria-label="Sort gym defenders"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value="tank">Sort: Tank Score ↓</option>
            <option value="bulk">Sort: Pure Bulk ↓</option>
            <option value="gymHp">Sort: Gym HP (2×) ↓</option>
            <option value="defDps">Sort: Defensive DPS ↓</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-gray-300 cursor-pointer hover:text-white">
          <input
            type="checkbox"
            checked={includeShadows}
            onChange={(e) => setIncludeShadows(e.target.checked)}
            className="rounded bg-white/10 border-white/20 text-purple-400"
          />
          <span>Include Shadows (0.833× DEF penalty)</span>
        </label>
      </section>

      {/* Rankings Table */}
      <section className="card p-3.5 overflow-x-auto">
        {loading ? (
          <div className="text-center py-10 text-gray-400 text-sm">Calculating gym tank rankings…</div>
        ) : defenders.length === 0 ? (
          <div className="text-center py-10 text-gray-400 text-sm">No eligible defenders match your search.</div>
        ) : (
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="text-left text-gray-400 border-b border-white/10 text-[11px] uppercase tracking-wider">
                <th className="pb-2.5 pr-2">Tier</th>
                <th className="pb-2.5 pr-2">#</th>
                <th className="pb-2.5 pr-3">Pokémon</th>
                <th className="pb-2.5 pr-3">Best Defensive Moves</th>
                <th className="pb-2.5 pr-3 text-right">CP (Lv.{level})</th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    Gym HP
                    <InfoTooltip
                      title="Doubled Gym HP"
                      label="About Gym HP"
                      text="Defending Pokémon in Gyms automatically have 2× their normal HP."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    Bulk
                    <InfoTooltip
                      title="Defender Bulk"
                      label="About Bulk"
                      text="Defense × Gym HP ÷ 1,000. Measures how long a defender stalls attackers."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    Def DPS
                    <InfoTooltip
                      title="Defender AI DPS"
                      label="About Def DPS"
                      text="Damage output factoring in the ~2-second Gym AI delay between attacks."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    Tank Score
                    <InfoTooltip
                      title="Tank Score Formula"
                      label="About Tank Score"
                      text="Bulk × (0.70 + 0.30 × DefDPS / MaxDefDPS), normalized across all eligible defenders so walls lead while threatening tanks earn fair credit."
                    />
                  </span>
                </th>
                <th className="pb-2.5 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">
                    Decay
                    <InfoTooltip
                      title="Motivation Decay"
                      label="About CP Decay"
                      text="Defenders at 3000+ CP lose motivation much faster (~10%/hr) than those under 2000 CP (~1–3%/hr)."
                    />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {defenders.map((row) => (
                <tr key={row.pokemon.id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="py-2.5 pr-2">
                    <span
                      className={cn(
                        "inline-flex items-center justify-center w-8 py-0.5 rounded border text-[11px] font-bold",
                        TIER_STYLES[row.tier]
                      )}
                    >
                      {row.tier}
                    </span>
                  </td>
                  <td className="py-2.5 pr-2 font-mono text-gray-400" title="Global rank across all eligible defenders">
                    #{row.globalRank}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Link href={`/pokedex/${row.pokemon.id}`} className="flex items-center gap-2.5 group min-w-[170px]">
                      <img
                        src={row.pokemon.customSpriteUrl || `${POKEAPI_ART}/${row.pokemon.pokedexNumber}.png`}
                        alt={row.pokemon.name}
                        width={36}
                        height={36}
                        loading="lazy"
                        className="w-9 h-9 object-contain shrink-0 group-hover:scale-110 transition-transform"
                      />
                      <div>
                        <p className="font-semibold text-white group-hover:text-yellow-400 transition-colors flex items-center gap-1.5 flex-wrap">
                          <span>{row.pokemon.name}</span>
                          {row.isLegalMythical && (
                            <span className="px-1 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-200 border border-amber-400/30">
                              Gym-legal Mythical
                            </span>
                          )}
                        </p>
                        <div className="flex items-center gap-1 mt-0.5">
                          {row.pokemon.types.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" variant="pill" />
                          ))}
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-xs">
                    {row.bestFast && (
                      <div className="flex items-center gap-1 mb-0.5">
                        {isUntypedHiddenPower(row.bestFast) ? (
                          <VariableTypeBadge size="xs" label="Variable" />
                        ) : (
                          <TypeBadge type={row.bestFast.type} size="xs" variant="solid" />
                        )}
                        <span className="text-gray-200">{row.bestFast.name}</span>
                      </div>
                    )}
                    {row.bestCharged && (
                      <div className="flex items-center gap-1">
                        <TypeBadge type={row.bestCharged.type} size="xs" variant="solid" />
                        <span className="text-gray-300">{row.bestCharged.name}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-gray-200">
                    {row.level40Cp.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-emerald-300">{row.gymHp}</td>
                  <td className="py-2.5 pr-3 text-right font-mono text-sky-300">{row.bulk.toFixed(1)}</td>
                  <td className="py-2.5 pr-3 text-right font-mono text-gray-300">{row.defDps.toFixed(2)}</td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold text-yellow-400">
                    {row.tankScore.toFixed(1)}
                  </td>
                  <td className="py-2.5 whitespace-nowrap">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] border",
                        row.decayTier.startsWith("Slow")
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                          : row.decayTier.startsWith("Moderate")
                          ? "bg-amber-500/15 text-amber-200 border-amber-400/30"
                          : "bg-rose-500/15 text-rose-300 border-rose-400/30"
                      )}
                    >
                      {row.decayTier}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
