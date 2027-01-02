"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchLiveRaidSchedule, LiveRaidBoss } from "@/lib/data/live";
import { useGameData } from "@/lib/data/use-game-data";
import {
  BossCounterTarget,
  computeBossCounters,
  getRaidBossParams,
  getTierBadgeStyle,
  getTypeEffectiveness,
  isUntypedHiddenPower,
  WEATHER_BOOSTS,
} from "@/lib/data/raid-tiering";
import { Pokemon } from "@/lib/data/types";
import { ALL_TYPES, PokemonType, WeatherCondition } from "@/lib/types/game";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { cn, matchesPokemonSearch, normalizeSearchText } from "@/lib/utils";

const WEATHER_OPTIONS: Array<{ id: WeatherCondition | "none"; label: string }> = [
  { id: "none", label: "No Weather" },
  { id: "clear", label: "Clear / Sunny" },
  { id: "rainy", label: "Rainy" },
  { id: "partly_cloudy", label: "Partly Cloudy" },
  { id: "cloudy", label: "Cloudy" },
  { id: "windy", label: "Windy" },
  { id: "fog", label: "Fog" },
  { id: "snow", label: "Snow" },
];

const POKEAPI_ART =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

function formatEstimator(est: number, partySize: 1 | 2 | 3 | 4): { label: string; className: string } {
  if (partySize >= 2) {
    // With Party Power enabled, a single player cannot activate it solo — express
    // time-to-win as trainer-equivalents with Party Power active (never "Solo").
    const label = `${est.toFixed(2)}× (PP ${partySize}p)`;
    if (est <= 1.0) return { label, className: "text-emerald-300" };
    if (est <= 2.0) return { label, className: "text-teal-300" };
    if (est <= 3.0) return { label, className: "text-yellow-300" };
    return { label, className: "text-orange-300" };
  }
  if (est < 0.05) return { label: "<1 / Solo", className: "text-emerald-300" };
  if (est <= 1.0) return { label: `Solo (${est.toFixed(1)})`, className: "text-emerald-300" };
  if (est <= 2.0) return { label: `Duo (${est.toFixed(1)})`, className: "text-teal-300" };
  if (est <= 3.0) return { label: `Trio (${est.toFixed(1)})`, className: "text-yellow-300" };
  return { label: `${est.toFixed(1)} trainers`, className: "text-orange-300" };
}

function getEffBadge(eff: number): { text: string; className: string } | null {
  if (eff >= 2.5) return { text: "2.56×", className: "bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/50" };
  if (eff >= 1.5) return { text: "1.6×", className: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" };
  if (eff <= 0.4) return { text: "0.39×", className: "bg-red-900/40 text-red-300 border-red-500/40" };
  if (eff < 0.9) return { text: "0.63×", className: "bg-amber-900/30 text-amber-300 border-amber-500/30" };
  return null;
}

export function LiveRaidCounters() {
  const { pokemon, moves, loading: dataLoading } = useGameData();
  const [liveBosses, setLiveBosses] = useState<LiveRaidBoss[]>([]);
  const [liveLoading, setLiveLoading] = useState(true);

  const [selectedLiveBossId, setSelectedLiveBossId] = useState<string | null>(null);
  const [customBoss, setCustomBoss] = useState<Pokemon | null>(null);
  const [customTier, setCustomTier] = useState<number>(5);
  const [bossQuery, setBossQuery] = useState("");

  // Simulation settings
  const [weather, setWeather] = useState<WeatherCondition | "none">("none");
  const [partySize, setPartySize] = useState<1 | 2 | 3 | 4>(1);
  const [pokemonLevel, setPokemonLevel] = useState<30 | 40 | 50 | 51>(40);
  const [megaLevel, setMegaLevel] = useState<1 | 2 | 3 | 4>(4);
  const [includeShadows, setIncludeShadows] = useState(true);
  const [includeMegas, setIncludeMegas] = useState(true);
  const [allowMixedMoves, setAllowMixedMoves] = useState(true);
  const [showUnreleased, setShowUnreleased] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"edps" | "dps" | "tdo" | "ttw" | "faints" | "er">("edps");
  const [initialParam, setInitialParam] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInitialParam(params.get("boss")?.trim().toLowerCase() || null);

    let cancelled = false;
    fetchLiveRaidSchedule()
      .then((res) => {
        if (cancelled) return;
        const sorted = [...res.bosses].sort(
          (a, b) => Number(a.isShadow) - Number(b.isShadow) || b.tier - a.tier || a.name.localeCompare(b.name)
        );
        setLiveBosses(sorted);
      })
      .catch(() => {
        // Fallback to custom boss picker if live feed fails
      })
      .finally(() => {
        if (!cancelled) setLiveLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Wait for liveBosses to finish loading before falling back to a custom 5-star raid
  // so direct links like `?boss=aggron` or `?boss=dratini-shadow` preserve their exact live tier & CP.
  useEffect(() => {
    if (selectedLiveBossId || customBoss) return;
    if (liveLoading) return;

    if (initialParam) {
      const normParam = normalizeSearchText(initialParam);
      const liveMatch =
        liveBosses.find(
          (b) =>
            (b.pokedexId && b.pokedexId.toLowerCase() === initialParam) ||
            b.id.toLowerCase() === initialParam ||
            b.name.toLowerCase() === initialParam ||
            normalizeSearchText(b.name) === normParam
        ) ||
        liveBosses.find(
          (b) =>
            (b.pokedexId && normalizeSearchText(b.pokedexId) === normParam) ||
            normalizeSearchText(b.name).includes(normParam) ||
            normParam.includes(normalizeSearchText(b.name))
        );
      if (liveMatch) {
        setSelectedLiveBossId(liveMatch.id);
        return;
      }
      if (pokemon && pokemon.length > 0) {
        const pokeMatch =
          pokemon.find((p) => p.id.toLowerCase() === initialParam || p.name.toLowerCase() === initialParam) ||
          pokemon.find((p) => matchesPokemonSearch(p, initialParam));
        if (pokeMatch) {
          setCustomBoss(pokeMatch);
          setCustomTier(pokeMatch.isMega ? 6 : 5);
          return;
        }
      }
    }

    if (liveBosses.length > 0) {
      const preferred =
        liveBosses.find((b) => b.tier >= 5 && !b.isShadow) || liveBosses[0];
      setSelectedLiveBossId(preferred.id);
    }
  }, [initialParam, liveLoading, liveBosses, pokemon, selectedLiveBossId, customBoss]);

  const movesMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves]);
  const pokemonMap = useMemo(() => new Map((pokemon ?? []).map((p) => [p.id, p])), [pokemon]);

  const selectedLiveBoss = useMemo(
    () => liveBosses.find((b) => b.id === selectedLiveBossId) || null,
    [liveBosses, selectedLiveBossId]
  );

  const activeBossInfo = useMemo<{
    target: BossCounterTarget;
    spriteUrl: string | null;
    pokedexId: string | null;
    cpMin: number | null;
    cpMax: number | null;
    boostedCpMin: number | null;
    boostedCpMax: number | null;
    tierLabel: string;
    isShadow: boolean;
  } | null>(() => {
    if (customBoss) {
      return {
        target: {
          name: customBoss.name,
          types: customBoss.types,
          tier: customTier,
          pokedexNumber: customBoss.pokedexNumber,
          baseDefense: customBoss.baseDefense,
          baseAttack: customBoss.baseAttack,
        },
        spriteUrl: customBoss.customSpriteUrl || `${POKEAPI_ART}/${customBoss.pokedexNumber}.png`,
        pokedexId: customBoss.id,
        cpMin: null,
        cpMax: null,
        boostedCpMin: null,
        boostedCpMax: null,
        tierLabel: customTier === 6 ? "Mega Raid" : `${customTier}-Star Raid`,
        isShadow: customBoss.isShadow,
      };
    }

    if (selectedLiveBoss) {
      const matched = selectedLiveBoss.pokedexId ? pokemonMap.get(selectedLiveBoss.pokedexId) : undefined;
      return {
        target: {
          name: selectedLiveBoss.name,
          types: selectedLiveBoss.types.length > 0 ? selectedLiveBoss.types : matched?.types || [],
          tier: selectedLiveBoss.tier,
          pokedexNumber: matched?.pokedexNumber ?? null,
          baseDefense: matched?.baseDefense,
          baseAttack: matched?.baseAttack,
        },
        spriteUrl:
          selectedLiveBoss.assetUrl ||
          matched?.customSpriteUrl ||
          (matched ? `${POKEAPI_ART}/${matched.pokedexNumber}.png` : null),
        pokedexId: selectedLiveBoss.pokedexId,
        cpMin: selectedLiveBoss.cpMin,
        cpMax: selectedLiveBoss.cpMax,
        boostedCpMin: selectedLiveBoss.boostedCpMin,
        boostedCpMax: selectedLiveBoss.boostedCpMax,
        tierLabel: selectedLiveBoss.tierLabel,
        isShadow: selectedLiveBoss.isShadow,
      };
    }

    return null;
  }, [customBoss, customTier, selectedLiveBoss, pokemonMap]);

  // Mirror selected boss in URL for easy sharing
  useEffect(() => {
    const key = activeBossInfo?.pokedexId || activeBossInfo?.target.name;
    if (!key) return;
    const url = `${window.location.pathname}?boss=${encodeURIComponent(key.toLowerCase())}`;
    window.history.replaceState(null, "", url);
  }, [activeBossInfo?.pokedexId, activeBossInfo?.target.name]);

  const weaknessSummary = useMemo(() => {
    if (!activeBossInfo) return { dbl: [] as PokemonType[], single: [] as PokemonType[], resist: [] as PokemonType[] };
    const dbl: PokemonType[] = [];
    const single: PokemonType[] = [];
    const resist: PokemonType[] = [];
    for (const atkType of ALL_TYPES) {
      const eff = getTypeEffectiveness(atkType, activeBossInfo.target.types);
      if (eff >= 2.5) dbl.push(atkType);
      else if (eff >= 1.5) single.push(atkType);
      else if (eff < 0.9) resist.push(atkType);
    }
    return { dbl, single, resist };
  }, [activeBossInfo]);

  const counters = useMemo(() => {
    if (!activeBossInfo || !pokemon || pokemon.length === 0) return [];
    return computeBossCounters(pokemon, movesMap, activeBossInfo.target, {
      weather,
      partySize,
      pokemonLevel,
      megaLevel,
      includeShadows,
      includeMegas,
      allowMixedMoves,
      showUnreleased,
      searchQuery,
      sortBy,
    });
  }, [
    activeBossInfo,
    pokemon,
    movesMap,
    weather,
    partySize,
    pokemonLevel,
    megaLevel,
    includeShadows,
    includeMegas,
    allowMixedMoves,
    showUnreleased,
    searchQuery,
    sortBy,
  ]);

  const bossSearchResults = useMemo(() => {
    const q = bossQuery.trim();
    if (!q || !pokemon) return [];
    return pokemon
      .filter((p) => !p.isDynamax && !p.isGigantamax && matchesPokemonSearch(p, q))
      .slice(0, 8);
  }, [bossQuery, pokemon]);

  const raidParams = activeBossInfo
    ? getRaidBossParams(activeBossInfo.target.tier, activeBossInfo.target.pokedexNumber)
    : null;

  const bossBoostedByWeather = useMemo(() => {
    if (!activeBossInfo) return [];
    return (Object.entries(WEATHER_BOOSTS) as Array<[WeatherCondition, PokemonType[]]>)
      .filter(([, types]) => types.some((t) => activeBossInfo.target.types.includes(t)))
      .map(([w]) => w.replace("_", " "));
  }, [activeBossInfo]);

  return (
    <div className="space-y-4">
      {/* Active Live Raid Bosses Strip */}
      <section className="card px-3.5 py-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
              Active Live Raid Bosses (LeekDuck)
            </h2>
            <DataFreshnessBadge feedKey="raids" label="Raids" maxAgeHours={36} />
          </div>
          <div className="relative w-full sm:w-64">
            <input
              type="search"
              value={bossQuery}
              onChange={(e) => setBossQuery(e.target.value)}
              placeholder="Simulate any boss (e.g. Mega Froslass)…"
              className="w-full bg-slate-900 border border-white/15 rounded-md px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
            />
            {bossSearchResults.length > 0 && (
              <div className="absolute right-0 left-0 top-full mt-1 z-30 rounded-lg border border-white/15 bg-slate-900 shadow-xl overflow-hidden">
                {bossSearchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCustomBoss(p);
                      setCustomTier(p.isMega ? 6 : 5);
                      setSelectedLiveBossId(null);
                      setBossQuery("");
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-white/10 text-white cursor-pointer"
                  >
                    <span className="truncate font-medium">
                      {p.name} <span className="text-gray-500 font-mono">#{p.pokedexNumber}</span>
                    </span>
                    <div className="flex gap-1">
                      {p.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" variant="pill" />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {liveLoading ? (
          <div className="text-xs text-gray-400 py-2">Loading active raid lineup…</div>
        ) : liveBosses.length === 0 ? (
          <div className="text-xs text-gray-400 py-2">
            Live raid schedule unavailable — use the search box above to pick any boss.
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {liveBosses.map((boss) => {
              const isSelected = !customBoss && selectedLiveBossId === boss.id;
              return (
                <button
                  key={boss.id}
                  type="button"
                  onClick={() => {
                    setSelectedLiveBossId(boss.id);
                    setCustomBoss(null);
                  }}
                  className={cn(
                    "shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer",
                    isSelected
                      ? "bg-yellow-400/15 border-yellow-400 text-white"
                      : "bg-slate-900/70 border-white/10 text-gray-300 hover:border-white/30"
                  )}
                >
                  {boss.assetUrl && (
                    <img
                      src={boss.assetUrl}
                      alt={boss.name}
                      width={28}
                      height={28}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold whitespace-nowrap">{boss.name}</div>
                    <div className="text-[10px] text-gray-400">
                      {boss.isShadow ? "Shadow " : ""}
                      {boss.tierLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Boss Summary Card */}
      {activeBossInfo && (
        <section className="card p-4 bg-gradient-to-br from-rose-950/20 via-slate-900/90 to-slate-950 border-rose-500/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {activeBossInfo.spriteUrl && (
                <img
                  src={activeBossInfo.spriteUrl}
                  alt={activeBossInfo.target.name}
                  width={84}
                  height={84}
                  className="w-20 h-20 object-contain drop-shadow shrink-0"
                />
              )}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-extrabold text-white">{activeBossInfo.target.name}</h2>
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                    {activeBossInfo.isShadow ? "Shadow " : ""}
                    {activeBossInfo.tierLabel}
                  </span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-semibold border",
                      customBoss
                        ? "bg-amber-500/15 text-amber-200 border-amber-400/35"
                        : "bg-emerald-500/15 text-emerald-200 border-emerald-400/35"
                    )}
                  >
                    {customBoss ? "Custom Simulation" : "Live Raid"}
                  </span>
                  {customBoss?.releaseStatus === "unreleased" && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">
                      Upcoming / Unreleased
                    </span>
                  )}
                  {customBoss && (
                    <select
                      aria-label="Custom boss raid tier"
                      value={customTier}
                      onChange={(e) => setCustomTier(Number(e.target.value))}
                      className="bg-slate-900 border border-white/15 rounded px-2 py-0.5 text-[11px] text-white cursor-pointer"
                    >
                      <option value={1}>1-Star (600 HP)</option>
                      <option value={3}>3-Star (3,600 HP)</option>
                      <option value={4}>4-Star / Mega (9,000 HP)</option>
                      <option value={5}>5-Star (15,000 HP)</option>
                      <option value={6}>Tier 6 Mega (9k / 22.5k HP)</option>
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeBossInfo.target.types.map((t) => (
                    <TypeBadge key={t} type={t} size="sm" variant="solid" />
                  ))}
                  {raidParams && (
                    <span className="text-xs text-gray-400 font-mono ml-1">
                      HP {raidParams.hp.toLocaleString()} · {raidParams.timerSec}s timer
                    </span>
                  )}
                </div>

                {activeBossInfo.cpMin !== null && activeBossInfo.cpMax !== null && (
                  <div className="text-xs font-mono text-gray-300 flex flex-wrap gap-3">
                    <span>
                      Lv.20 CP: <strong className="text-white">{activeBossInfo.cpMin}–{activeBossInfo.cpMax}</strong>
                    </span>
                    {activeBossInfo.boostedCpMin !== null && activeBossInfo.boostedCpMax !== null && (
                      <span className="text-emerald-400">
                        Lv.25 Boosted: <strong>{activeBossInfo.boostedCpMin}–{activeBossInfo.boostedCpMax}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 text-xs md:text-right">
              {weaknessSummary.dbl.length > 0 && (
                <div className="flex flex-wrap md:justify-end items-center gap-1">
                  <span className="text-fuchsia-300 font-semibold mr-1">2.56× Weak:</span>
                  {weaknessSummary.dbl.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" variant="solid" />
                  ))}
                </div>
              )}
              {weaknessSummary.single.length > 0 && (
                <div className="flex flex-wrap md:justify-end items-center gap-1">
                  <span className="text-emerald-300 font-semibold mr-1">1.6× Weak:</span>
                  {weaknessSummary.single.map((t) => (
                    <TypeBadge key={t} type={t} size="xs" variant="pill" />
                  ))}
                </div>
              )}
              <div className="text-[11px] text-gray-400">
                Boss boosted in: <span className="capitalize text-gray-200">{bossBoostedByWeather.join(", ")}</span>
              </div>
              {activeBossInfo.pokedexId && (
                <Link
                  href={`/pokedex/${activeBossInfo.pokedexId}`}
                  className="inline-block text-xs text-yellow-400 hover:underline"
                >
                  Open Pokédex page →
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Simulation Controls */}
      <section className="card px-3.5 py-3 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <select
            aria-label="Attacker level"
            value={pokemonLevel}
            onChange={(e) => setPokemonLevel(Number(e.target.value) as 30 | 40 | 50 | 51)}
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value={30}>Level 30</option>
            <option value={40}>Level 40</option>
            <option value={50}>Level 50</option>
            <option value={51}>Level 51 (Best Buddy)</option>
          </select>

          <select
            aria-label="Weather condition"
            value={weather}
            onChange={(e) => setWeather(e.target.value as WeatherCondition | "none")}
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white cursor-pointer"
          >
            {WEATHER_OPTIONS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Party size"
            value={partySize}
            onChange={(e) => setPartySize(Number(e.target.value) as 1 | 2 | 3 | 4)}
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value={1}>Solo (No Party Power)</option>
            <option value={2}>Party of 2</option>
            <option value={3}>Party of 3</option>
            <option value={4}>Party of 4</option>
          </select>

          <select
            aria-label="Mega level"
            value={megaLevel}
            onChange={(e) => setMegaLevel(Number(e.target.value) as 1 | 2 | 3 | 4)}
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value={1}>Mega Lv.1 (1.0×)</option>
            <option value={2}>Mega Lv.2 (1.1×)</option>
            <option value={3}>Mega Lv.3 (1.2×)</option>
            <option value={4}>Super Max Lv.4 (1.3×)</option>
          </select>

          <select
            aria-label="Sort counters"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white cursor-pointer"
          >
            <option value="edps">Sort: eDPS ↓</option>
            <option value="dps">Sort: DPS ↓</option>
            <option value="tdo">Sort: TDO ↓</option>
            <option value="ttw">Sort: TTW ↑</option>
            <option value="faints">Sort: Faints ↑</option>
            <option value="er">Sort: ER ↓</option>
          </select>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter counters…"
            className="bg-slate-900 border border-white/15 rounded-md px-2.5 py-1.5 text-white placeholder-gray-500"
          />
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-gray-300">
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={includeMegas}
              onChange={(e) => setIncludeMegas(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-yellow-400"
            />
            <span>Include Megas</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={includeShadows}
              onChange={(e) => setIncludeShadows(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-purple-400"
            />
            <span>Include Shadows</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={allowMixedMoves}
              onChange={(e) => setAllowMixedMoves(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-amber-400"
            />
            <span>Allow Mixed Movesets</span>
          <InfoTooltip
            title="Mixed Movesets"
            label="About mixed movesets"
            text="Allows combinations where the fast and charged moves are different types if that deals higher total damage against this boss."
          />
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={showUnreleased}
              onChange={(e) => setShowUnreleased(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-red-400"
            />
            <span>Show Unreleased</span>
          </label>
        </div>

        {partySize >= 2 && (
          <div className="rounded-lg bg-cyan-950/30 border border-cyan-500/30 px-3 py-2 text-[11px] text-cyan-100/90 leading-relaxed">
            <strong className="text-cyan-300">Party Power Active ({partySize} trainers):</strong>{" "}
            Charged moves gain up to <strong>2.0× damage (+100%)</strong> once the party fills the Party Power meter faster than one charged cycle.
            Adding a 4th trainer cannot boost a charged move past <strong>2.0×</strong> (so 1-bar nukes like <em>Future Sight+</em> cap identically at 3p and 4p).
            The <strong>Est.</strong> column shows trainer-equivalents with Party Power active (never Solo).
          </div>
        )}
      </section>

      {/* Counters Table */}
      <section className="card overflow-x-auto p-3.5">
        {dataLoading ? (
          <div className="text-center py-10 text-gray-400 text-sm">Loading counter simulation…</div>
        ) : counters.length === 0 ? (
          <div className="text-center py-10 text-gray-400 text-sm">
            No counters match the current filters.
          </div>
        ) : (
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="text-left text-gray-400 border-b border-white/10 text-[11px] uppercase tracking-wider">
                <th className="pb-2.5 pr-2">Tier</th>
                <th className="pb-2.5 pr-2">#</th>
                <th className="pb-2.5 pr-3">Counter</th>
                <th className="pb-2.5 pr-3">Fast Move</th>
                <th className="pb-2.5 pr-3">Charged Move</th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    eDPS
                    <InfoTooltip
                      title="Effective DPS (eDPS)"
                      label="About eDPS"
                      text="Boss HP divided by total Time To Win (includes fainting and relobby delays)."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right">DPS</th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    TDO
                    <InfoTooltip
                      title="Total Damage Output (TDO)"
                      label="About TDO"
                      text="Damage dealt by one Pokémon before fainting against this boss."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    TTW
                    <InfoTooltip
                      title="Time To Win (TTW)"
                      label="About TTW"
                      text="Total estimated solo seconds to defeat this boss (lower is faster)."
                    />
                  </span>
                </th>
                <th className="pb-2.5 pr-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    Est.
                    <InfoTooltip
                      title="Estimator (Trainers Needed)"
                      label="About Estimator"
                      text="TTW divided by the raid timer. Under 1.0 means soloable; e.g., 2.4 means ~3 trainers recommended (with Party Power applied if active)."
                    />
                  </span>
                </th>
                <th className="pb-2.5 text-right">% Best</th>
              </tr>
            </thead>
            <tbody>
              {counters.slice(0, 50).map((row, idx) => {
                const fEff = getEffBadge(row.fastEff);
                const cEff = getEffBadge(row.chargedEff);
                const est = formatEstimator(row.estimator, partySize);
                const sprite =
                  row.pokemon.customSpriteUrl || `${POKEAPI_ART}/${row.pokemon.pokedexNumber}.png`;
                const fastElite = (row.pokemon.eliteFastMoveIds || []).includes(row.bestFast.id);
                const chargedElite = (row.pokemon.eliteChargedMoveIds || []).includes(
                  row.bestCharged.id
                );

                return (
                  <tr
                    key={row.pokemon.id}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <td className="py-2 pr-2">
                      <span
                        className={cn(
                          "inline-flex items-center justify-center w-8 py-0.5 rounded border text-[11px] font-bold",
                          getTierBadgeStyle(row.tier)
                        )}
                      >
                        {row.tier}
                      </span>
                    </td>
                    <td className="py-2 pr-2 font-mono text-gray-400">
                      #{row.globalRank}
                    </td>
                    <td className="py-2 pr-3">
                      <Link
                        href={`/pokedex/${row.pokemon.id}`}
                        className="flex items-center gap-2 group min-w-[160px]"
                      >
                        <img
                          src={sprite}
                          alt={row.pokemon.name}
                          width={34}
                          height={34}
                          loading="lazy"
                          className="w-[34px] h-[34px] object-contain shrink-0 group-hover:scale-110 transition-transform"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white group-hover:text-yellow-400 transition-colors truncate flex items-center gap-1.5">
                            <span>{row.pokemon.name}</span>
                            {row.pokemon.isApex && (
                              <span className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[9px] border border-amber-400/40">
                                Apex
                              </span>
                            )}
                            {row.pokemon.releaseStatus === "unreleased" && (
                              <span className="px-1 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] border border-red-500/30">
                                Unrel.
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1 mt-0.5">
                            {row.pokemon.types.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" variant="pill" />
                            ))}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {isUntypedHiddenPower(row.bestFast) ? (
                          <VariableTypeBadge size="xs" label="Variable" />
                        ) : (
                          <TypeBadge type={row.bestFast.type} size="xs" variant="solid" />
                        )}
                        <span className="text-gray-200">
                          {row.bestFast.name}
                          {fastElite ? " *" : ""}
                        </span>
                        {fEff && (
                          <span className={cn("px-1 py-0.5 rounded border text-[9px] font-mono", fEff.className)}>
                            {fEff.text}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <TypeBadge type={row.bestCharged.type} size="xs" variant="solid" />
                        <span className="text-gray-200">
                          {row.bestCharged.name}
                          {chargedElite ? " *" : ""}
                        </span>
                        {cEff && (
                          <span className={cn("px-1 py-0.5 rounded border text-[9px] font-mono", cEff.className)}>
                            {cEff.text}
                          </span>
                        )}
                        {partySize >= 2 && row.ppBoost > 0 && (
                          <span
                            title={`Party Power boosts this charged move by +${Math.round(row.ppBoost * 100)}% (max +100% / 2.0×)`}
                            className="px-1 py-0.5 rounded border text-[9px] font-mono bg-cyan-500/20 text-cyan-200 border-cyan-400/40"
                          >
                            {row.ppBoost >= 0.999 ? "PP 2×" : `PP +${Math.round(row.ppBoost * 100)}%`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono font-bold text-yellow-400">
                      {row.edps.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono text-gray-200">
                      {row.dps.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono text-gray-300">
                      {row.tdo.toFixed(0)}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono text-gray-300">
                      {row.ttw.toFixed(0)}s
                    </td>
                    <td className={cn("py-2 pr-3 text-right font-mono font-semibold whitespace-nowrap", est.className)}>
                      {est.label}
                    </td>
                    <td className="py-2 text-right font-mono text-gray-400">
                      {row.pctOfBest.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
