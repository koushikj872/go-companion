"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Pokemon, Move } from "@/lib/data/types";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { ALL_TYPES, PokemonType, WeatherCondition } from "@/lib/types/game";
import { cn } from "@/lib/utils";
import { useGameData } from "@/lib/data/use-game-data";
import {
  computeRaidAttackers,
  getTierBadgeStyle,
  isUntypedHiddenPower,
} from "@/lib/data/raid-tiering";

interface RaidAttackerRankingsProps {
  /** Optional server-provided data. When omitted the data is fetched in the browser. */
  pokemonList?: Pokemon[];
  movesList?: Move[];
  initialType?: string;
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

export function RaidAttackerRankings({
  pokemonList,
  movesList,
  initialType = "all",
}: RaidAttackerRankingsProps) {
  const { pokemon: fetchedPokemon, moves: fetchedMoves, loading } = useGameData();

  const normalizedInitialType =
    initialType === "all" || ALL_TYPES.includes(initialType as PokemonType)
      ? initialType
      : "all";

  // Simulation settings
  const [selectedType, setSelectedType] = useState<string>(normalizedInitialType);
  const [weather, setWeather] = useState<WeatherCondition | "none">("none");
  const [partySize, setPartySize] = useState<1 | 2 | 3 | 4>(1);
  const [pokemonLevel, setPokemonLevel] = useState<30 | 40 | 50 | 51>(40);
  const [megaLevel, setMegaLevel] = useState<1 | 2 | 3 | 4>(4);
  const [includeShadows, setIncludeShadows] = useState<boolean>(true);
  const [includeMegas, setIncludeMegas] = useState<boolean>(true);
  const [allowMixedMoves, setAllowMixedMoves] = useState<boolean>(true);
  const [typeAffinity, setTypeAffinity] = useState<boolean>(true);
  const [relobbyTimeSec, setRelobbyTimeSec] = useState<number>(10);
  const [compareBaseline, setCompareBaseline] = useState<"top" | "budget">("top");
  const [sortBy, setSortBy] = useState<"edps" | "dps" | "tdo" | "ttw" | "faints" | "er" | "cp">("edps");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showUnreleased, setShowUnreleased] = useState<boolean>(false);

  const allPokemon = useMemo(
    () => pokemonList ?? fetchedPokemon ?? [],
    [pokemonList, fetchedPokemon]
  );
  const effectiveMoves = movesList ?? fetchedMoves ?? [];

  const movesMap = useMemo(() => new Map(effectiveMoves.map((m) => [m.id, m])), [effectiveMoves]);

  const rankedAttackers = useMemo(
    () =>
      computeRaidAttackers(allPokemon, movesMap, {
        selectedType,
        weather,
        partySize,
        pokemonLevel,
        includeShadows,
        includeMegas,
        includeUnavailable: false,
        showUnreleased,
        affinityPokemonPool: allPokemon,
        allowMixedMoves,
        megaLevel,
        typeAffinity,
        relobbyTimeSec,
        compareBaseline,
        searchQuery,
        sortBy,
      }),
    [
      allPokemon,
      movesMap,
      selectedType,
      weather,
      partySize,
      pokemonLevel,
      includeShadows,
      includeMegas,
      showUnreleased,
      allowMixedMoves,
      megaLevel,
      typeAffinity,
      relobbyTimeSec,
      compareBaseline,
      searchQuery,
      sortBy,
    ]
  );

  const upcomingProjections = useMemo(() => {
    if (!showUnreleased) return [];
    return rankedAttackers
      .filter((r) => r.pokemon.releaseStatus === "unreleased" && Boolean(r.pokemon.releaseDate))
      .slice(0, 6);
  }, [showUnreleased, rankedAttackers]);

  return (
    <div className="space-y-6">
      {loading && !pokemonList && (
        <div className="card text-center py-12 text-gray-400 text-sm">
          Loading Pokémon data…
        </div>
      )}

      {/* Simulation Controls Bar */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2 text-white">
              <span>🎯</span>
              <span>Simulation Controls &amp; Filters</span>
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Ranked by Effective DPS (eDPS) with 0.5s raid turn timing, 1-bar overkill loss, 15,000 HP TTW/Faints relobby downtime &amp; Type Affinity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search attacker..."
              className="bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-400 w-44"
            />
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className={cn(
                "btn-secondary text-xs flex items-center gap-2 py-2 px-3.5 cursor-pointer",
                showSettings && "border-yellow-400 text-yellow-300 bg-yellow-400/10"
              )}
            >
              <span>⚙️</span>
              <span>{showSettings ? "Close Settings" : "Configure Simulation"}</span>
            </button>
          </div>
        </div>

        {/* Quick Type Selection Tabs */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">
              Filter by Attacking Type:
            </span>
            <span className="text-xs font-mono text-gray-400">
              Showing {Math.min(rankedAttackers.length, 100)} of {rankedAttackers.length} attackers • Lv {pokemonLevel} • {typeAffinity ? "Type Affinity ON" : "Neutral Target"}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedType("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer",
                selectedType === "all"
                  ? "bg-yellow-400 text-slate-950 border-yellow-400 shadow-md ring-2 ring-yellow-400/30"
                  : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10 hover:border-white/20"
              )}
            >
              <span>🌟</span>
              <span>All Types</span>
            </button>

            {ALL_TYPES.map((t) => {
              const isActive = selectedType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedType(t)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer capitalize",
                    isActive
                      ? "bg-yellow-400 text-slate-950 border-yellow-400 shadow-md ring-2 ring-yellow-400/30"
                      : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10 hover:border-white/20"
                  )}
                >
                  <TypeBadge type={t} size="xs" variant={isActive ? "solid" : "pill"} />
                  <span>{t}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Expandable Advanced Simulation Settings */}
        {showSettings && (
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Attacker Level */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                  Attacker Level
                </label>
                <select
                  value={pokemonLevel}
                  onChange={(e) => setPokemonLevel(Number(e.target.value) as 30 | 40 | 50 | 51)}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value={40}>Level 40 (Standard Benchmark)</option>
                  <option value={50}>Level 50 (Max XL)</option>
                  <option value={51}>Level 51 (Best Buddy)</option>
                  <option value={30}>Level 30 (Budget)</option>
                </select>
              </div>

              {/* Weather Boost */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                  Weather Condition (+20%)
                </label>
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as WeatherCondition | "none")}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  {WEATHER_OPTIONS.map((w) => (
                    <option key={w.id} value={w.id} className="bg-slate-900 text-white">
                      {w.icon} {w.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mega Level */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 mb-1.5">
                  <span>Mega Level (Plus Move Power)</span>
                  <InfoTooltip
                    title="Mega Level & Plus Moves"
                    label="About Mega Level and Plus Moves"
                    text="Mega Tier 4 (Super Max) boosts eligible Mega Pokémon's exclusive Plus (+) charged moves by up to 1.3× damage. Lower tiers scale down to 1.2× (Tier 3), 1.1× (Tier 2), and 1.0× (Tier 1)."
                  />
                </label>
                <select
                  value={megaLevel}
                  onChange={(e) => setMegaLevel(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value={4}>Level 4: Super Max (1.3×)</option>
                  <option value={3}>Level 3: Max (1.2×)</option>
                  <option value={2}>Level 2: High (1.1×)</option>
                  <option value={1}>Level 1: Base (1.0×)</option>
                </select>
              </div>

              {/* Party Size / Party Power */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 mb-1.5">
                  <span>Party Power</span>
                  <InfoTooltip
                    title="Party Power Bonus"
                    label="About Party Power"
                    text="When raiding in a party of 2–4+ trainers, filling the Party Power bar doubles (2.0×) your next charged move. 1-bar nukes (like Crush Grip or Future Sight+) benefit the most, capped at 2.0×."
                  />
                </label>
                <select
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value={1}>Solo (Party Power OFF)</option>
                  <option value={2}>2 Trainers (Duo)</option>
                  <option value={3}>3 Trainers (Trio)</option>
                  <option value={4}>4+ Trainers (Quad)</option>
                </select>
              </div>

              {/* Comparison Baseline */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 mb-1.5">
                  <span>% Comparison Baseline</span>
                  <InfoTooltip
                    title="% of Best Baseline"
                    label="About comparison baseline"
                    text="Compare everyone against the #1 overall attacker (including Megas/Legendaries) or against the #1 non-Legendary/non-Mega budget pick so everyday counters are easy to judge."
                  />
                </label>
                <select
                  value={compareBaseline}
                  onChange={(e) => setCompareBaseline(e.target.value as "top" | "budget")}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value="top">Top #1 = 100%</option>
                  <option value="budget">Budget Non-Legend #1 = 100%</option>
                </select>
              </div>

              {/* Relobby Time */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 mb-1.5">
                  <span>Relobby Penalty (sec / 6 faints)</span>
                  <InfoTooltip
                    title="Relobby Penalty"
                    label="About relobby penalty"
                    text="Seconds spent reviving or switching teams after every 6 faints. Higher penalty favors tankier Pokémon; lower penalty favors glass cannons."
                  />
                </label>
                <select
                  value={relobbyTimeSec}
                  onChange={(e) => setRelobbyTimeSec(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value={10}>10s Relobby (Default)</option>
                  <option value={15}>15s Relobby (Slow Lobby)</option>
                  <option value={5}>5s Relobby (Fast Pre-made)</option>
                  <option value={0}>0s Relobby (Respawn 1s Only)</option>
                </select>
              </div>

              {/* Mixed Moveset Filter */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-400 mb-1.5">
                  <span>Moveset Type Filter</span>
                  <InfoTooltip
                    title="Mixed vs. Pure Movesets"
                    label="About mixed movesets"
                    text="Allow Mixed includes any attacker where either the fast OR charged move hits the selected type (for example, Shadow Regigigas with Hidden Power + Crush Grip). Switch to Pure Same-Type Only if you want matching moves of one element."
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setAllowMixedMoves(!allowMixedMoves)}
                  className={cn(
                    "w-full text-xs font-semibold py-2 px-3 rounded-lg border flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    allowMixedMoves
                      ? "bg-amber-500/20 text-yellow-300 border-amber-500/40"
                      : "bg-blue-500/20 text-blue-300 border-blue-500/40"
                  )}
                >
                  <span>{allowMixedMoves ? "⚔️ Allow Mixed Types" : "🛡️ Pure Same-Type Only"}</span>
                </button>
              </div>

              {/* Sort Metric */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                  Sort Rankings By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "edps" | "dps" | "tdo" | "ttw" | "faints" | "er" | "cp")
                  }
                  className="w-full bg-slate-900 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
                >
                  <option value="edps">Effective DPS (eDPS ↓)</option>
                  <option value="dps">Comprehensive DPS (DPS ↓)</option>
                  <option value="tdo">Total Damage Output (TDO ↓)</option>
                  <option value="ttw">Time To Win (TTW ↑)</option>
                  <option value="faints">Fewest Faints (Faints ↑)</option>
                  <option value="er">Equivalent Rating (ER ↓)</option>
                  <option value="cp">Maximum CP (CP ↓)</option>
                </select>
              </div>
            </div>

            {/* Toggle checkboxes */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap gap-4 text-xs text-gray-300">
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={typeAffinity}
                  onChange={(e) => setTypeAffinity(e.target.checked)}
                  className="rounded bg-white/10 border-white/20 text-emerald-400"
                />
                <span>Use Type Affinity</span>
                <InfoTooltip
                  title="Type Affinity (Boss Matchups)"
                  label="What does Use Type Affinity do?"
                  text="Does NOT boost your attack damage. Instead, it simulates real released raid bosses weak to the selected type and applies how hard they hit your Pokémon back. Resisting bosses means fewer faints and relobbies, which raises TDO and eDPS (taking super-effective hits lowers them)."
                />
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={includeShadows}
                  onChange={(e) => setIncludeShadows(e.target.checked)}
                  className="rounded bg-white/10 border-white/20 text-yellow-400"
                />
                <span>Include Shadows</span>
                <InfoTooltip
                  title="Shadow Pokémon Multiplier"
                  label="About Shadow bonus"
                  text="Uses exact Pokémon GO GameMaster multipliers: 1.2× Attack (+20%) and 5/6 Defense (~0.833×, −16.7%). Shadows deal huge DPS while fainting faster."
                />
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={includeMegas}
                  onChange={(e) => setIncludeMegas(e.target.checked)}
                  className="rounded bg-white/10 border-white/20 text-yellow-400"
                />
                <span>Include Mega &amp; Primal Evolutions</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={showUnreleased}
                  onChange={(e) => setShowUnreleased(e.target.checked)}
                  className="rounded bg-white/10 border-white/20 text-amber-400"
                />
                <span>Show Unreleased Pokémon</span>
                <InfoTooltip
                  title="Projected Rankings"
                  label="About Show Unreleased Pokémon"
                  text="Adds upcoming or unreleased forms with confirmed GameMaster movesets so you can preview where they'll land. Type Affinity stays locked to released bosses so released Pokémon DPS never shifts."
                />
              </label>

              <Link
                href="/move-pool/#impact"
                className="ml-auto text-xs font-semibold text-yellow-400 hover:underline"
              >
                Preview Confirmed New Move Impact →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Confirmed Releases Strip (shown when Show Unreleased is ON) */}
      {showUnreleased && upcomingProjections.length > 0 && (
        <div className="card p-3.5 border-amber-500/35 bg-amber-950/15 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-200 uppercase tracking-wider">
              Upcoming Confirmed Releases — Pre-Ranked Projections
            </span>
            <span className="text-[11px] text-amber-200/75">
              Released Pokémon DPS/TDO stays locked to the released raid boss pool
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {upcomingProjections.map((row) => (
              <Link
                key={row.pokemon.id}
                href={`/pokedex/${row.pokemon.id}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/80 border border-amber-400/30 hover:border-yellow-400 px-3 py-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {row.pokemon.name}
                  </div>
                  <div className="text-[10px] text-amber-300 font-mono">
                    {row.pokemon.releaseDate} · {row.bestFast.name} / {row.bestCharged.name}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded border text-[10px] font-bold",
                      getTierBadgeStyle(row.tier)
                    )}
                  >
                    #{row.globalRank} {row.tier}
                  </span>
                  <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                    {row.edps.toFixed(2)} eDPS
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Rankings Table */}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-white/10 text-xs uppercase tracking-wider">
              <th className="pb-3 pr-2.5">Tier</th>
              <th className="pb-3 pr-3">#</th>
              <th className="pb-3 pr-4">Pokémon</th>
              <th className="pb-3 pr-3">Fast Attack</th>
              <th className="pb-3 pr-4">Charged Attack</th>
              <th
                onClick={() => setSortBy("edps")}
                className={cn("pb-3 pr-3 text-right cursor-pointer hover:text-white whitespace-nowrap", sortBy === "edps" && "text-emerald-400")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  eDPS {sortBy === "edps" && "↓"}
                  <InfoTooltip
                    title="Effective DPS (eDPS)"
                    label="About eDPS"
                    text="Real-world raid damage per second after counting fainting time and relobbies (15,000 HP ÷ total Time To Win). The best overall metric for raid speed."
                  />
                </span>
              </th>
              <th
                onClick={() => setSortBy("dps")}
                className={cn("pb-3 pr-3 text-right cursor-pointer hover:text-white whitespace-nowrap", sortBy === "dps" && "text-yellow-400")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  DPS {sortBy === "dps" && "↓"}
                  <InfoTooltip
                    title="Damage Per Second (DPS)"
                    label="About DPS"
                    text="Average damage dealt per second while alive, ignoring relobby delays."
                  />
                </span>
              </th>
              <th
                onClick={() => setSortBy("tdo")}
                className={cn("pb-3 pr-3 text-right cursor-pointer hover:text-white whitespace-nowrap", sortBy === "tdo" && "text-yellow-400")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  TDO {sortBy === "tdo" && "↓"}
                  <InfoTooltip
                    title="Total Damage Output (TDO)"
                    label="About TDO"
                    text="Total damage a single Pokémon deals before fainting (DPS × survival time). Measures bulk & efficiency."
                  />
                </span>
              </th>
              <th
                onClick={() => setSortBy("ttw")}
                className={cn("pb-3 pr-3 text-right cursor-pointer hover:text-white whitespace-nowrap", sortBy === "ttw" && "text-yellow-400")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  TTW {sortBy === "ttw" && "↑"}
                  <InfoTooltip
                    title="Time To Win (TTW)"
                    label="About TTW"
                    text="Estimated solo seconds to deal 15,000 damage (including fainting and relobbies). Lower is faster."
                  />
                </span>
              </th>
              <th
                onClick={() => setSortBy("faints")}
                className={cn("pb-3 pr-3 text-right cursor-pointer hover:text-white whitespace-nowrap", sortBy === "faints" && "text-yellow-400")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  Faints {sortBy === "faints" && "↑"}
                  <InfoTooltip
                    title="Estimated Faints"
                    label="About Faints"
                    text="How many times this Pokémon would faint dealing 15,000 total boss damage."
                  />
                </span>
              </th>
              <th className="pb-3 text-right">% of Best</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rankedAttackers.slice(0, 100).map((row, index) => {
              const p = row.pokemon;
              const isPrimal = (p.form || "").toUpperCase().includes("PRIMAL");
              const rank = row.globalRank;

              return (
                <tr key={`${p.id}-${index}`} className="hover:bg-white/5 transition-colors">
                  {/* Tier */}
                  <td className="py-3 pr-2.5">
                    <span
                      className={cn(
                        "inline-flex items-center justify-center min-w-[2.1rem] px-1.5 py-0.5 rounded text-xs font-extrabold border",
                        getTierBadgeStyle(row.tier)
                      )}
                    >
                      {row.tier}
                    </span>
                  </td>

                  {/* Rank */}
                  <td className="py-3 pr-3 font-mono">
                    <span
                      title={`Global Rank #${rank}`}
                      className={cn(
                        "w-6 h-6 rounded-full inline-flex items-center justify-center font-bold text-xs",
                        rank === 1
                          ? "bg-yellow-400 text-slate-950 shadow-md"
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

                  {/* Pokémon Name & Sprite */}
                  <td className="py-3 pr-4">
                    <Link href={`/pokedex/${p.id}`} className="flex items-center gap-2.5 group">
                      <div className="relative w-9 h-9 shrink-0">
                        <img
                          src={
                            p.customSpriteUrl ||
                            `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.pokedexNumber}.png`
                          }
                          alt={p.name}
                          className={cn(
                            "w-full h-full object-contain group-hover:scale-110 transition-transform",
                            p.isShadow && "filter drop-shadow-[0_0_10px_rgba(168,85,247,0.7)]"
                          )}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className={cn(
                              "font-bold transition-colors whitespace-nowrap",
                              p.isShadow
                                ? "text-purple-300 group-hover:text-purple-200"
                                : "text-white group-hover:text-yellow-400"
                            )}
                          >
                            {p.name}
                          </p>
                          {p.isMega && (
                            <span className="text-[10px] px-1 py-0.2 rounded font-bold bg-amber-500/20 text-yellow-300 border border-yellow-400/40">
                              Mega
                            </span>
                          )}
                          {isPrimal && !p.isMega && (
                            <span className="text-[10px] px-1 py-0.2 rounded font-bold bg-orange-500/20 text-orange-300 border border-orange-400/40">
                              Primal
                            </span>
                          )}
                          {p.isApex && (
                            <span className="text-[10px] px-1 py-0.2 rounded font-bold bg-amber-500/20 text-amber-200 border border-amber-400/50">
                              Apex
                            </span>
                          )}
                          {p.releaseStatus === "unreleased" && p.releaseDate && (
                            <span className="text-[9px] px-1 py-0.5 rounded font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/40 whitespace-nowrap">
                              Upcoming · {p.releaseDate}
                            </span>
                          )}
                          {p.releaseStatus === "unreleased" && !p.releaseDate && (
                            <span
                              title="Not yet released — projected from confirmed GameMaster moveset"
                              className="text-[9px] px-1 py-0.5 rounded font-semibold bg-sky-500/15 text-sky-200 border border-sky-400/35 whitespace-nowrap"
                            >
                              Projected
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </td>

                  {/* Fast Attack */}
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      {isUntypedHiddenPower(row.bestFast) ? (
                        <VariableTypeBadge size="xs" label="Variable" />
                      ) : (
                        <TypeBadge type={row.bestFast.type} size="xs" variant="pill" />
                      )}
                      <span className="font-medium text-white text-xs">{row.bestFast.name}</span>
                      {(p.eliteFastMoveIds || []).includes(row.bestFast.id) && (
                        <span className="text-yellow-400 text-[11px]" title="Elite Fast TM">*</span>
                      )}
                    </div>
                  </td>

                  {/* Charged Attack */}
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <TypeBadge type={row.bestCharged.type} size="xs" variant="pill" />
                      <span className="font-medium text-white text-xs">{row.bestCharged.name}</span>
                      {(p.eliteChargedMoveIds || []).includes(row.bestCharged.id) && (
                        <span className="text-yellow-400 text-[11px]" title="Elite Charged TM">*</span>
                      )}
                      {row.isPlus && (
                        <span className="text-[10px] font-bold px-1 rounded bg-purple-500/25 text-purple-200 border border-purple-400/30">
                          Lv{megaLevel}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* eDPS */}
                  <td className="py-3 pr-3 text-right font-mono font-extrabold text-emerald-400 text-sm">
                    {row.edps.toFixed(2)}
                  </td>

                  {/* DPS */}
                  <td className="py-3 pr-3 text-right font-mono font-semibold text-gray-200 text-xs">
                    {row.dps.toFixed(2)}
                  </td>

                  {/* TDO */}
                  <td className="py-3 pr-3 text-right font-mono text-gray-300 text-xs">
                    {row.tdo.toFixed(1)}
                  </td>

                  {/* TTW */}
                  <td className="py-3 pr-3 text-right font-mono text-gray-300 text-xs">
                    {row.ttw.toFixed(1)}s
                  </td>

                  {/* Faints */}
                  <td className="py-3 pr-3 text-right font-mono text-gray-300 text-xs">
                    {row.faints.toFixed(1)}
                  </td>

                  {/* % of best */}
                  <td className="py-3 text-right font-mono font-bold text-white text-xs">
                    {row.pctOfBest.toFixed(1)}%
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
