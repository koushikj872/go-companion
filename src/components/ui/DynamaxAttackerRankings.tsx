"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Pokemon, Move } from "@/lib/data/types";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES, WeatherCondition } from "@/lib/types/game";
import { cn } from "@/lib/utils";
import { useGameData } from "@/lib/data/use-game-data";
import {
  computeMaxBattleAttackers,
  getTierBadgeStyle,
} from "@/lib/data/raid-tiering";

interface DynamaxAttackerRankingsProps {
  /** Optional server-provided data. When omitted the data is fetched in the browser. */
  pokemonList?: Pokemon[];
  movesList?: Move[];
}

const WEATHER_OPTIONS: Array<{ id: WeatherCondition | "none"; label: string; icon: string }> = [
  { id: "none", label: "No Weather (Default)", icon: "🌤️" },
  { id: "clear", label: "Clear / Sunny (+20% Fire/Grass/Ground)", icon: "☀️" },
  { id: "rainy", label: "Rainy (+20% Water/Electric/Bug)", icon: "🌧️" },
  { id: "partly_cloudy", label: "Partly Cloudy (+20% Normal/Rock)", icon: "⛅" },
  { id: "cloudy", label: "Cloudy (+20% Fairy/Fighting/Poison)", icon: "☁️" },
  { id: "windy", label: "Windy (+20% Dragon/Flying/Psychic)", icon: "💨" },
  { id: "fog", label: "Fog (+20% Dark/Ghost)", icon: "🌫️" },
  { id: "snow", label: "Snow (+20% Ice/Steel)", icon: "❄️" },
];

export function DynamaxAttackerRankings({
  pokemonList,
  movesList,
}: DynamaxAttackerRankingsProps) {
  const { pokemon: fetchedPokemon, moves: fetchedMoves, loading } = useGameData();

  const [selectedType, setSelectedType] = useState<string>("all");
  const [maxMoveLevel, setMaxMoveLevel] = useState<1 | 2 | 3>(3);
  const [weather, setWeather] = useState<WeatherCondition | "none">("none");
  const [includeGigantamax, setIncludeGigantamax] = useState<boolean>(true);
  const [includeDynamax, setIncludeDynamax] = useState<boolean>(true);
  const [showUnreleased, setShowUnreleased] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<"damage" | "tank" | "cp">("damage");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const effectivePokemon = useMemo(
    () =>
      (pokemonList ?? fetchedPokemon ?? []).filter(
        (p) => showUnreleased || p.releaseStatus === "released"
      ),
    [pokemonList, fetchedPokemon, showUnreleased]
  );
  const gmaxCount = useMemo(
    () => effectivePokemon.filter((p) => p.isGigantamax).length,
    [effectivePokemon]
  );
  const effectiveMoves = movesList ?? fetchedMoves ?? [];

  const movesMap = useMemo(() => new Map(effectiveMoves.map((m) => [m.id, m])), [effectiveMoves]);

  const ranked = useMemo(
    () =>
      computeMaxBattleAttackers(effectivePokemon, movesMap, {
        selectedType,
        maxMoveLevel,
        weather,
        includeDynamax,
        includeGigantamax,
        sortBy,
        searchQuery,
      }),
    [
      effectivePokemon,
      movesMap,
      selectedType,
      maxMoveLevel,
      weather,
      includeDynamax,
      includeGigantamax,
      sortBy,
      searchQuery,
    ]
  );

  return (
    <div className="space-y-6">
      {loading && !pokemonList && (
        <div className="card text-center py-12 text-gray-400 text-sm">
          Loading Pokémon data…
        </div>
      )}
      <div className="card space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2 text-white">
              <span>⚡</span>
              <span>Max Battle Simulation Settings</span>
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Dynamax Max Attacks scale 250 / 300 / 350 Power (by Fast Move type). Gigantamax &amp; Crowned signature Max Moves deal 350 / 400 / 450 Power.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Dynamax / G-Max..."
              className="bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-rose-400 w-48"
            />
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/10">
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setMaxMoveLevel(lvl)}
                  className={cn(
                    "px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer",
                    maxMoveLevel === lvl
                      ? "bg-rose-500 text-white shadow"
                      : "text-gray-400 hover:text-white"
                  )}
                >
                  Lv {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Attacking Type Filter Tabs */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">
              Filter by Max Move Type:
            </span>
            <span className="text-xs font-mono text-gray-400">
              {loading && !pokemonList ? "Loading…" : `${ranked.length} Max Battle Pokémon`}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedType("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer",
                selectedType === "all"
                  ? "bg-rose-500 text-white border-rose-400 shadow-md"
                  : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10"
              )}
            >
              <span>🌟</span>
              <span>All Types</span>
            </button>
            {ALL_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer capitalize",
                  selectedType === t
                    ? "bg-rose-500 text-white border-rose-400 shadow-md"
                    : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10"
                )}
              >
                <TypeBadge type={t} size="xs" variant="pill" />
                <span>{t}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Options Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 mb-1">
              Weather Condition (+20%)
            </label>
            <select
              value={weather}
              onChange={(e) => setWeather(e.target.value as WeatherCondition | "none")}
              className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-rose-400 cursor-pointer"
            >
              {WEATHER_OPTIONS.map((w) => (
                <option key={w.id} value={w.id} className="bg-slate-900 text-white">
                  {w.icon} {w.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-400 mb-1">
              Sort Rankings By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "damage" | "tank" | "cp")}
              className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-rose-400 cursor-pointer"
            >
              <option value="damage">Max Attack Damage (SE)</option>
              <option value="tank">Defensive Bulk (Max Tank / Healer)</option>
              <option value="cp">Maximum CP</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer hover:text-white">
              <input
                type="checkbox"
                checked={includeGigantamax}
                onChange={(e) => setIncludeGigantamax(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-pink-500"
              />
              <span>🌋 Include Gigantamax ({gmaxCount} forms)</span>
            </label>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer hover:text-white">
              <input
                type="checkbox"
                checked={includeDynamax}
                onChange={(e) => setIncludeDynamax(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-rose-500"
              />
              <span>⚡ Include Dynamax &amp; Crowned/Eternatus</span>
            </label>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer hover:text-white">
              <input
                type="checkbox"
                checked={showUnreleased}
                onChange={(e) => setShowUnreleased(e.target.checked)}
                className="rounded bg-white/10 border-white/20 text-red-500"
              />
              <span>❓ Show unreleased Pokémon</span>
            </label>
          </div>
        </div>
      </div>

      {/* Rankings Table */}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-white/10 text-xs uppercase tracking-wider">
              <th className="pb-3 pr-3">Rank</th>
              <th className="pb-3 pr-3">Tier</th>
              <th className="pb-3 pr-4">Pokémon</th>
              <th className="pb-3 pr-4">Types</th>
              <th className="pb-3 pr-4 text-right">Move Pwr</th>
              <th className="pb-3 pr-4 text-right">SE Damage</th>
              <th className="pb-3 pr-4 text-right">Bulk</th>
              <th className="pb-3">Best Max Move &amp; Fast Move</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {ranked.slice(0, 120).map((row, index) => {
              const p = row.pokemon;
              const rank = row.globalRank;
              return (
                <tr key={`${p.id}-${row.maxMove.id}-${index}`} className="hover:bg-white/5 transition-colors">
                  <td className="py-3.5 pr-3 font-mono">
                    <span
                      title={`Global Rank #${rank}`}
                      className={cn(
                        "w-7 h-7 rounded-full inline-flex items-center justify-center font-bold text-xs",
                        rank === 1
                          ? "bg-rose-500 text-white shadow-md"
                          : rank === 2
                          ? "bg-slate-300 text-slate-950"
                          : rank === 3
                          ? "bg-amber-600 text-white"
                          : "text-gray-400"
                      )}
                    >
                      {rank}
                    </span>
                  </td>

                  <td className="py-3.5 pr-3">
                    <span
                      className={cn(
                        "inline-flex items-center justify-center min-w-[2.1rem] px-1.5 py-0.5 rounded text-xs font-extrabold border",
                        getTierBadgeStyle(row.tier)
                      )}
                    >
                      {row.tier}
                    </span>
                  </td>

                  <td className="py-3.5 pr-4">
                    <Link href={`/pokedex/${p.id}`} className="flex items-center gap-3 group">
                      <div className="relative w-11 h-11 shrink-0">
                        <img
                          src={
                            p.customSpriteUrl ||
                            `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.pokedexNumber}.png`
                          }
                          alt={p.name}
                          className={cn(
                            "w-full h-full object-contain group-hover:scale-110 transition-transform",
                            row.isGmax && "filter drop-shadow-[0_0_10px_rgba(236,72,153,0.6)]"
                          )}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-white group-hover:text-rose-300 transition-colors">
                            {p.name}
                          </p>
                          {p.releaseStatus === "unreleased" && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-red-500/20 text-red-400 border border-red-500/40">
                              Unreleased
                            </span>
                          )}
                          {p.isGigantamax ? (
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-pink-500/20 text-pink-300 border border-pink-500/40">
                              G-Max
                            </span>
                          ) : p.isDynamax ? (
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              Dynamax
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">
                              Max Special
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-500 font-mono">
                          #{p.pokedexNumber.toString().padStart(3, "0")} • {p.maxCP.toLocaleString()} CP
                        </span>
                      </div>
                    </Link>
                  </td>

                  <td className="py-3.5 pr-4">
                    <div className="flex gap-1 flex-wrap">
                      {p.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" variant="pill" />
                      ))}
                    </div>
                  </td>

                  <td className="py-3.5 pr-4 text-right font-mono font-bold text-pink-300">
                    {row.movePower}
                  </td>

                  <td className="py-3.5 pr-4 text-right font-mono font-extrabold text-emerald-400 text-base">
                    {row.maxDamage}
                  </td>

                  <td className="py-3.5 pr-4 text-right font-mono text-gray-300 text-xs">
                    {row.tankScore}
                  </td>

                  <td className="py-3.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <TypeBadge type={row.maxMove.type} size="xs" variant="pill" />
                        <span className="font-bold text-white text-xs">{row.maxMove.name}</span>
                      </div>
                      {row.fastMove && !row.isGmax && (
                        <span className="text-[11px] text-gray-400">
                          via <span className="text-gray-200">{row.fastMove.name}</span>
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
