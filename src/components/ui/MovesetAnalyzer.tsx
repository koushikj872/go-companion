"use client";

import { useState, useMemo } from "react";
import { Pokemon, Move } from "@/lib/data/types";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { PokemonType, WeatherCondition } from "@/lib/types/game";
import {
  HIDDEN_POWER_ID,
  HIDDEN_POWER_TYPES,
  createHiddenPowerVariant,
  isApexMoveId,
  isMegaPlusMoveId,
  isUntypedHiddenPower,
  isValidHiddenPowerType,
} from "@/lib/data/raid-tiering";
import { cn } from "@/lib/utils";

interface MovesetAnalyzerProps {
  pokemon: Pokemon;
  moves: Move[];
  maxBattleData?: {
    gmaxMoveId?: string;
    gmaxMoveName?: string;
    gmaxMoveType?: PokemonType;
    gmaxMovePower?: { 1: number; 2: number; 3: number };
    maxMovePower?: { 1: number; 2: number; 3: number };
  };
}

interface MovesetCombo {
  fast: Move;
  charged: Move;
  dps: number;
  edps: number;
  tdo: number;
  nFast: number;
  isPureStab: boolean;
  isSameType: boolean;
  isElite: boolean;
  isSpecial: boolean;
  isPlus: boolean;
  isWeatherFast: boolean;
  isWeatherCharged: boolean;
  score: number;
}

const WEATHER_BOOSTS: Record<WeatherCondition, PokemonType[]> = {
  clear: ["fire", "grass", "ground"],
  rainy: ["water", "electric", "bug"],
  partly_cloudy: ["normal", "rock"],
  cloudy: ["fairy", "fighting", "poison"],
  windy: ["dragon", "flying", "psychic"],
  fog: ["dark", "ghost"],
  snow: ["ice", "steel"],
};

const WEATHER_OPTIONS: Array<{ id: WeatherCondition | "none"; label: string; icon: string }> = [
  { id: "none", label: "No Weather", icon: "🌤️" },
  { id: "clear", label: "Clear / Sunny", icon: "☀️" },
  { id: "rainy", label: "Rainy", icon: "🌧️" },
  { id: "partly_cloudy", label: "Partly Cloudy", icon: "⛅" },
  { id: "cloudy", label: "Cloudy", icon: "☁️" },
  { id: "windy", label: "Windy", icon: "💨" },
  { id: "fog", label: "Fog", icon: "🌫️" },
  { id: "snow", label: "Snow", icon: "❄️" },
];

// Format a raw move ID (e.g. "MOONBLAST_PLUS") into a readable name (e.g. "Moonblast +")
function formatMoveId(id: string): string {
  return id
    .replace(/_FAST$/, "")
    .replace(/_CHARGED$/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function makeFallbackMove(id: string): Move {
  return {
    id,
    name: formatMoveId(id),
    type: "normal",
    power: 0,
    energyDelta: 0,
    durationMs: 1000,
    damageWindowStartMs: 0,
    damageWindowEndMs: 1000,
    moveType: id.endsWith("_FAST") ? "fast" : "charged",
    isElite: false,
    isLegacy: false,
    isSpecial: false,
  };
}

export function MovesetAnalyzer({ pokemon, moves, maxBattleData }: MovesetAnalyzerProps) {
  const movesMap = useMemo(() => new Map(moves.map((m) => [m.id, m])), [moves]);

  // Simulation settings state
  const [selectedTypeTab, setSelectedTypeTab] = useState<string>("all");
  const [hiddenPowerType, setHiddenPowerType] = useState<PokemonType | "auto">("auto");
  const [allowMixedMoves, setAllowMixedMoves] = useState<boolean>(true);
  const [weather, setWeather] = useState<WeatherCondition | "none">("none");
  const [partyPower, setPartyPower] = useState<boolean>(false);
  const [shadowBoost, setShadowBoost] = useState<boolean>(pokemon.isShadow);
  const [bestBuddy, setBestBuddy] = useState<boolean>(false);
  const [megaLevel, setMegaLevel] = useState<number>(pokemon.megaData?.hasSuperMax ? 4 : 3);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Table filtering and pagination state
  const [filterQuery, setFilterQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const pageSize = 7;

  // Sorting state
  const [sortField, setSortField] = useState<"dps" | "edps" | "fast" | "charged">("edps");
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // 1. Gather all Fast Moves
  const fastMoves = useMemo(() => {
    const ids = Array.from(
      new Set([
        ...(pokemon.fastMoveIds || []),
        ...(pokemon.eliteFastMoveIds || []),
        ...(pokemon.specialMoveIds || []).filter((id) => id.endsWith("_FAST")),
      ])
    );
    return ids.map((id) => {
      const m = movesMap.get(id);
      return m ?? makeFallbackMove(id);
    });
  }, [pokemon, movesMap]);

  const learnsHiddenPower = useMemo(
    () => fastMoves.some((m) => m.id === HIDDEN_POWER_ID),
    [fastMoves]
  );

  // 2. Gather all Charged Moves
  const chargedMoves = useMemo(() => {
    const ids = Array.from(
      new Set([
        ...(pokemon.chargedMoveIds || []),
        ...(pokemon.eliteChargedMoveIds || []),
        ...(pokemon.specialMoveIds || []).filter((id) => !id.endsWith("_FAST")),
      ])
    );

    const list = ids.map((id) => {
      const m = movesMap.get(id);
      if (m) return m;
      return makeFallbackMove(id);
    }).filter((m): m is Move => {
      if (!m || m.isMaxMove) return false;
      if (!pokemon.isMega && isMegaPlusMoveId(m.id)) {
        return false;
      }
      if (!pokemon.isApex && isApexMoveId(m.id)) {
        return false;
      }
      return true;
    });

    // Only Mega Pokemon with Plus Move receive their Mega-exclusive Plus Move
    if (pokemon.isMega && pokemon.megaData?.plusMove) {
      const pm = pokemon.megaData.plusMove;
      if (!list.some((m) => m.id === pm.moveId)) {
        list.push({
          id: pm.moveId,
          name: pm.name,
          type: pm.type,
          power: pm.basePower,
          energyDelta: pm.energyDelta,
          durationMs: pm.durationMs,
          damageWindowStartMs: pm.damageWindowStartMs,
          damageWindowEndMs: pm.damageWindowEndMs,
          moveType: "charged",
          isElite: false,
          isLegacy: false,
          isSpecial: true,
        });
      }
    }
    return list;
  }, [pokemon, movesMap]);

  // Determine available attack type tabs
  const availableAttackTypes = useMemo(() => {
    const typeSet = new Set<PokemonType>();
    (pokemon.types || []).forEach((t) => typeSet.add(t));
    chargedMoves.forEach((c) => typeSet.add(c.type));
    return Array.from(typeSet);
  }, [pokemon.types, chargedMoves]);

  // Mega Plus multiplier
  const megaMultiplier = useMemo(() => {
    if (megaLevel === 4) return 1.3;
    if (megaLevel === 3) return 1.2;
    if (megaLevel === 2) return 1.1;
    return 1.0;
  }, [megaLevel]);

  // Attacker Stats at Level 40 / Level 51 Best Buddy
  const { atk, def, hp } = useMemo(() => {
    const cpm = bestBuddy ? 0.84570001 : 0.79030001;
    const a = (pokemon.baseAttack + 15) * cpm * (shadowBoost ? 1.2 : 1.0);
    // Exact GameMaster shadowPokemonDefenseBonusMultiplier = 5/6 (~0.8333, -16.7% DEF)
    const d = (pokemon.baseDefense + 15) * cpm * (shadowBoost ? 5 / 6 : 1.0);
    const h = Math.max(10, Math.floor((pokemon.baseStamina + 15) * cpm));
    return { atk: a, def: d, hp: h };
  }, [pokemon.baseAttack, pokemon.baseDefense, pokemon.baseStamina, bestBuddy, shadowBoost]);

  // Compute all move combinations using 0.5s PvE turns, 1-bar penalty, and 15,000 HP TTW/Faints eDPS
  const buildCombos = useMemo(() => {
    const types = pokemon.types || [];
    const boostedTypes = weather !== "none" ? WEATHER_BOOSTS[weather] || [] : [];
    const targetDef = 180;
    const y = 1970 / def;
    const inCm = 11670 / def;
    const tof = hp / y;

    const procDur = (ms: number) => Math.max(0.5, Math.round((ms / 1000) * 2) / 2);
    const procPwr = (pwr: number, ms: number, mult = 1.0) => {
      const nd = procDur(ms);
      const mod = (nd - ms / 1000) / nd;
      return (Math.abs(mod) >= 0.199 ? pwr * (1 + mod) : pwr) * mult;
    };

    const evalPair = (f: Move, c: Move): MovesetCombo => {
      const untypedHp = isUntypedHiddenPower(f);
      const tFast = procDur(f.durationMs);
      const fPwr = procPwr(f.power, f.durationMs, 1.0);
      const stabFast = !untypedHp && types.includes(f.type) ? 1.2 : 1.0;
      const isWeatherFast = !untypedHp && boostedTypes.includes(f.type);
      const weatherMultFast = isWeatherFast ? 1.2 : 1.0;
      const seMultFast = untypedHp ? 1.0 : 1.6;

      const fDmg = 0.5 * fPwr * (atk / targetDef) * stabFast * weatherMultFast * seMultFast + 0.5;
      const fe = Math.max(f.energyDelta, 1);
      const fDPS = fDmg / tFast;
      const fEPS = fe / tFast;

      const tCharged = procDur(c.durationMs);
      const isPlus = pokemon.isMega && isMegaPlusMoveId(c.id);
      const cPwr = procPwr(c.power, c.durationMs, isPlus ? megaMultiplier : 1.0);
      const stabCharged = types.includes(c.type) ? 1.2 : 1.0;
      const isWeatherCharged = boostedTypes.includes(c.type);
      const weatherMultCharged = isWeatherCharged ? 1.2 : 1.0;
      const partyMult = partyPower ? 1.5 : 1.0;

      const cDmg = 0.5 * cPwr * (atk / targetDef) * stabCharged * weatherMultCharged * partyMult * 1.6 + 0.5;
      const ce = Math.max(Math.abs(c.energyDelta), 33);
      const cDPS = cDmg / tCharged;
      let cEPS = ce / tCharged;
      if (Math.round(c.energyDelta) === -100) {
        cEPS = (ce + 0.5 * fe) / tCharged;
      }

      const dps0 = (fDPS * cEPS + cDPS * fEPS) / (cEPS + fEPS);
      const ex = 0.5 * ce + 0.5 * fe + 0.5 * inCm;
      const compDps = Math.max(fDPS, dps0 + ((cDPS - fDPS) / (cEPS + fEPS)) * (0.5 - ex / hp) * y);
      const dps = Math.round(compDps * 100) / 100;

      const tdoVal = compDps * tof;
      const tdo = Math.round(tdoVal * 10) / 10;
      const lives = 15000 / Math.max(1, tdoVal);
      const deaths = Math.max(0, lives - 0.5);
      const relobbies = Math.max(0, deaths / 6 - 0.5);
      const ttw = lives * tof + Math.max(0, deaths - relobbies) * 1.0 + 10 * relobbies;
      const edps = Math.round((15000 / Math.max(1, ttw)) * 100) / 100;

      const isPureStab = !untypedHp && types.includes(f.type) && types.includes(c.type);
      const isSameType = !untypedHp && f.type === c.type;
      const isElite = f.isElite || c.isElite || (pokemon.eliteFastMoveIds || []).includes(f.id) || (pokemon.eliteChargedMoveIds || []).includes(c.id);
      const isSpecial = f.isSpecial || c.isSpecial || (pokemon.specialMoveIds || []).includes(c.id) || (pokemon.specialMoveIds || []).includes(f.id);

      const score = edps;
      const nFast = Math.ceil(ce / fe);

      return {
        fast: f,
        charged: c,
        dps,
        edps,
        tdo,
        nFast,
        isPureStab,
        isSameType,
        isElite,
        isSpecial,
        isPlus,
        isWeatherFast,
        isWeatherCharged,
        score,
      };
    };

    return (tabOverride: string): MovesetCombo[] => {
      const list: MovesetCombo[] = [];

      for (const f of fastMoves) {
        if (f.id === "TRANSFORM_FAST") continue;

        for (const c of chargedMoves) {
          if (c.power <= 0 || c.id === "FRUSTRATION") continue;

          if (f.id !== HIDDEN_POWER_ID) {
            list.push(evalPair(f, c));
            continue;
          }

          if (hiddenPowerType !== "auto") {
            list.push(evalPair(createHiddenPowerVariant(f, hiddenPowerType), c));
            continue;
          }

          if (tabOverride !== "all") {
            if (isValidHiddenPowerType(tabOverride)) {
              list.push(evalPair(createHiddenPowerVariant(f, tabOverride), c));
            } else {
              list.push(evalPair({ ...f, name: "Hidden Power (Any)" }, c));
            }
            continue;
          }

          // Auto mode on "All Movesets": evaluate all 16 valid types and pick the best
          // (preferring matching charged move type on ties). Collapse neutral ties to "Any".
          let bestCombo: MovesetCombo | null = null;
          for (const hpType of HIDDEN_POWER_TYPES) {
            const cand = evalPair(createHiddenPowerVariant(f, hpType), c);
            if (
              !bestCombo ||
              cand.edps > bestCombo.edps + 1e-9 ||
              (Math.abs(cand.edps - bestCombo.edps) <= 1e-9 &&
                cand.isSameType &&
                !bestCombo.isSameType)
            ) {
              bestCombo = cand;
            }
          }
          if (bestCombo) {
            const isNeutralUntied =
              !types.includes(bestCombo.fast.type) &&
              !boostedTypes.includes(bestCombo.fast.type) &&
              bestCombo.fast.type !== c.type;
            if (isNeutralUntied) {
              list.push(evalPair({ ...f, name: "Hidden Power (Any)" }, c));
            } else {
              list.push(bestCombo);
            }
          }
        }
      }

      list.sort((a, b) => b.edps - a.edps);
      return list;
    };
  }, [
    fastMoves,
    chargedMoves,
    pokemon.isMega,
    pokemon.types,
    pokemon.eliteFastMoveIds,
    pokemon.eliteChargedMoveIds,
    pokemon.specialMoveIds,
    weather,
    partyPower,
    megaMultiplier,
    hiddenPowerType,
    atk,
    def,
    hp,
  ]);

  const allCombos = useMemo(() => buildCombos("all"), [buildCombos]);
  const tabCombos = useMemo(
    () =>
      !learnsHiddenPower || hiddenPowerType !== "auto" || selectedTypeTab === "all"
        ? allCombos
        : buildCombos(selectedTypeTab),
    [allCombos, buildCombos, learnsHiddenPower, hiddenPowerType, selectedTypeTab]
  );

  // Filter combos by Attack Type tab and "Allow Mixed" setting
  const filteredCombos = useMemo(() => {
    return tabCombos.filter((combo) => {
      // 1. Attack Type Tab filter
      if (selectedTypeTab !== "all" && combo.charged.type !== selectedTypeTab) {
        return false;
      }
      // 2. Allow Mixed Moveset filter
      if (!allowMixedMoves && !combo.isSameType) {
        return false;
      }
      // 3. Search query filter
      if (filterQuery) {
        const q = filterQuery.toLowerCase();
        const matchesFast = combo.fast.name.toLowerCase().includes(q);
        const matchesCharged = combo.charged.name.toLowerCase().includes(q);
        if (!matchesFast && !matchesCharged) return false;
      }
      return true;
    });
  }, [tabCombos, selectedTypeTab, allowMixedMoves, filterQuery]);

  // Sort filtered combos
  const sortedCombos = useMemo(() => {
    const copy = [...filteredCombos];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortField === "dps") diff = a.dps - b.dps;
      else if (sortField === "edps") diff = a.edps - b.edps;
      else if (sortField === "fast") diff = a.fast.name.localeCompare(b.fast.name);
      else if (sortField === "charged") diff = a.charged.name.localeCompare(b.charged.name);
      return sortAsc ? diff : -diff;
    });
    return copy;
  }, [filteredCombos, sortField, sortAsc]);

  // Paginated combos
  const totalPages = Math.max(1, Math.ceil(sortedCombos.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedCombos = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedCombos.slice(start, start + pageSize);
  }, [sortedCombos, currentPage, pageSize]);

  // Top moveset per type (best eDPS combo for each charged move type)
  const topByType = useMemo(() => {
    const byType = new Map<PokemonType, (typeof allCombos)[number]>();
    for (const combo of allCombos) {
      const t = combo.charged.type as PokemonType;
      const existing = byType.get(t);
      if (!existing || combo.edps > existing.edps) {
        byType.set(t, combo);
      }
    }
    return Array.from(byType.entries()).map(([type, entry]) => ({ type, entry }));
  }, [allCombos]);

  if (allCombos.length === 0) return null;

  const gmaxPower = maxBattleData?.gmaxMovePower;

  return (
    <div id="moveset" className="space-y-6">
      {/* 1. Header with Title & Quick Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <span>{pokemon.name} Moveset</span>
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Comprehensive battle simulation.
          </p>
        </div>

        {/* Quick Type Selection Pills */}
        <div className="flex flex-wrap gap-1.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedTypeTab("all");
              setPage(1);
            }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer",
              selectedTypeTab === "all"
                ? "bg-yellow-400 text-slate-950 border-yellow-400 shadow-md ring-2 ring-yellow-400/30"
                : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10 hover:border-white/20"
            )}
          >
            <span>All Movesets</span>
          </button>

          {availableAttackTypes.map((t) => {
            const isActive = selectedTypeTab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setSelectedTypeTab(t);
                  setPage(1);
                }}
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

      {/* Hidden Power 16-Type Selector (only shown for Hidden Power learners) */}
      {learnsHiddenPower && (
        <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-bold text-cyan-200">
              <VariableTypeBadge size="xs" label="Variable (16 Types)" />
              <span>Hidden Power Type Simulator</span>
              <InfoTooltip
                title="Hidden Power Mechanic"
                label="About Hidden Power"
                text="Each Pokémon with Hidden Power rolls one permanent type on catch/evolution from 16 types (never Normal or Fairy). Fast TMs cannot change it, and STAB only applies if the rolled type matches the Pokémon's own typing."
              />
            </div>
            <p className="text-[11px] text-gray-300">
              Hidden Power rolls 1 of 16 types on catch/evolution — <strong>never Normal or Fairy</strong>, and cannot be rerolled with a Fast TM.
            </p>
          </div>
          <select
            aria-label="Hidden Power type"
            value={hiddenPowerType}
            onChange={(e) => {
              setHiddenPowerType(e.target.value as PokemonType | "auto");
              setPage(1);
            }}
            className="bg-slate-950 border border-cyan-400/40 rounded-lg px-3 py-1.5 text-xs text-white cursor-pointer shrink-0"
          >
            <option value="auto">Auto (Best / Matching Type)</option>
            {HIDDEN_POWER_TYPES.map((t) => (
              <option key={t} value={t}>
                Hidden Power ({t.charAt(0).toUpperCase() + t.slice(1)})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* G-Max Move Info (Gigantamax only) */}
      {pokemon.isGigantamax && maxBattleData?.gmaxMoveId && gmaxPower && (
        <div className="card border-amber-500/30 bg-gradient-to-b from-amber-500/5 via-transparent to-transparent">
          <div className="p-4">
            <h3 className="text-sm font-bold text-amber-300 mb-2 flex items-center gap-2">
              <span>✦</span>
              <span>G-Max Move (Species-Locked)</span>
            </h3>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xl font-bold text-white">{maxBattleData.gmaxMoveName}</p>
                <p className="text-xs text-gray-400">
                  {maxBattleData.gmaxMoveType} • Base power by level
                </p>
              </div>
              <div className="flex gap-2">
                {[1, 2, 3].map((lvl) => (
                  <span
                    key={lvl}
                    className="text-xs font-mono px-2 py-1 rounded bg-white/5 border border-white/10 text-center min-w-[48px]"
                  >
                    L{lvl}: {gmaxPower[lvl as 1 | 2 | 3]}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Gigantamax Pokémon use their unique G-Max Move instead of standard type-based Max Moves.
              This move cannot be changed with a Fast TM — it is inherent to the species.
            </p>
          </div>
        </div>
      )}

      {/* Toolbar Row: Filter by move, Pagination, Settings */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {/* Search input */}
        <div className="relative flex-1 max-w-sm">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">🔍</span>
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => {
              setFilterQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by move..."
            className="w-full bg-slate-900 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />
        </div>

        {/* Right side: Pagination + Settings Toggle */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          {/* Pagination */}
          <div className="flex items-center gap-1.5 text-xs text-gray-400 font-mono">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              className="w-6 h-6 rounded border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none text-white cursor-pointer"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              className="w-6 h-6 rounded border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none text-white cursor-pointer"
            >
              &rsaquo;
            </button>
          </div>

          {/* Settings Button */}
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className={cn(
              "btn-secondary text-xs flex items-center gap-1.5 py-1.5 px-3 cursor-pointer",
              showSettings && "border-yellow-400 text-yellow-300 bg-yellow-400/10"
            )}
          >
            <span>⚙️</span>
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* 4. Expandable Simulation Settings Panel */}
      {showSettings && (
        <div className="p-4 rounded-xl bg-slate-900/90 border border-white/15 space-y-4">
          <div className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-2">
            <span>🎮</span>
            <span>Simulation Parameters</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Weather Boost Selector */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                Weather Condition (+20%)
              </label>
              <select
                value={weather}
                onChange={(e) => setWeather(e.target.value as WeatherCondition | "none")}
                className="w-full bg-slate-950 border border-white/20 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
              >
                {WEATHER_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id} className="bg-slate-900 text-white">
                    {w.icon} {w.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Allow Mixed Moveset Toggle */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                Moveset Filter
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

            {/* Party Power Toggle (2.0x Charged DMG) */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                Party Power (Raid Bonus)
              </label>
              <button
                type="button"
                onClick={() => setPartyPower(!partyPower)}
                className={cn(
                  "w-full text-xs font-semibold py-2 px-3 rounded-lg border flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                  partyPower
                    ? "bg-purple-500/25 text-purple-200 border-purple-400 shadow-sm"
                    : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                )}
              >
                <span>👥</span>
                <span>{partyPower ? "Party Power 2.0×: ON" : "Party Power: OFF"}</span>
              </button>
            </div>

            {/* Shadow / Best Buddy Toggles */}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                  Shadow (+20% Atk)
                </label>
                <button
                  type="button"
                  onClick={() => setShadowBoost(!shadowBoost)}
                  className={cn(
                    "w-full text-xs font-semibold py-2 px-2 rounded-lg border flex items-center justify-center gap-1 transition-all cursor-pointer",
                    shadowBoost
                      ? "bg-purple-900/40 text-purple-200 border-purple-500/50"
                      : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                  )}
                >
                  <span>👻</span>
                  <span>{shadowBoost ? "Shadow" : "Regular"}</span>
                </button>
              </div>

              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-gray-400 mb-1.5">
                  Level Benchmark
                </label>
                <button
                  type="button"
                  onClick={() => setBestBuddy(!bestBuddy)}
                  className={cn(
                    "w-full text-xs font-semibold py-2 px-2 rounded-lg border flex items-center justify-center gap-1 transition-all cursor-pointer",
                    bestBuddy
                      ? "bg-yellow-500/20 text-yellow-300 border-yellow-400/50"
                      : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                  )}
                >
                  <span>⭐</span>
                  <span>{bestBuddy ? "Lv 51" : "Lv 40"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Mega Level Adjustment if Pokemon has Mega/Plus Move */}
          {pokemon.megaData && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="text-gray-400 font-medium">Mega Level Multiplier Scaling:</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setMegaLevel(lvl)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border transition-all cursor-pointer",
                      megaLevel === lvl
                        ? lvl === 4
                          ? "bg-amber-500 text-black border-amber-400 shadow-md"
                          : "bg-white/20 text-white border-white/40"
                        : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                    )}
                  >
                    {lvl === 4 ? "Tier 4 Super Max 👑" : `Tier ${lvl}`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Interactive Moveset Table */}
      <div className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60 shadow-lg">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 text-gray-400 font-bold uppercase tracking-wider text-[11px]">
              <th
                className="py-3 px-3 cursor-pointer hover:text-white w-12 text-center"
                onClick={() => {
                  setSortField("dps");
                  setSortAsc(!sortAsc);
                }}
              >
                <span># ⇅</span>
              </th>

              <th
                className="py-3 px-4 cursor-pointer hover:text-white"
                onClick={() => {
                  setSortField("fast");
                  setSortAsc(!sortAsc);
                }}
              >
                <span>Fast Attack ⇅</span>
              </th>

              <th
                className="py-3 px-4 cursor-pointer hover:text-white"
                onClick={() => {
                  setSortField("charged");
                  setSortAsc(!sortAsc);
                }}
              >
                <span>Charged Attack ⇅</span>
              </th>

              <th
                className="py-3 px-4 cursor-pointer hover:text-white text-right"
                onClick={() => {
                  setSortField("edps");
                  setSortAsc(!sortAsc);
                }}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  <span>eDPS</span>
                  <InfoTooltip
                    title="Effective DPS (eDPS)"
                    label="About eDPS"
                    text="Real-world raid DPS factoring in fainting time and relobbies against a 15,000 HP raid boss."
                  />
                  <span>⇅</span>
                </span>
              </th>

              <th
                className="py-3 px-4 cursor-pointer hover:text-white text-right"
                onClick={() => {
                  setSortField("dps");
                  setSortAsc(!sortAsc);
                }}
              >
                <span>DPS ⇅</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/5">
            {paginatedCombos.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-400">
                  No moveset combinations found matching your filters.
                </td>
              </tr>
            ) : (
              paginatedCombos.map((combo, idx) => {
                const globalRank = (currentPage - 1) * pageSize + idx + 1;
                const isFastElite = (pokemon.eliteFastMoveIds || []).includes(combo.fast.id);
                const isChargedElite = (pokemon.eliteChargedMoveIds || []).includes(combo.charged.id);

                return (
                  <tr
                    key={`${combo.fast.id}-${combo.fast.type}-${combo.charged.id}-${idx}`}
                    className="hover:bg-white/5 transition-colors group"
                  >
                    {/* Rank */}
                    <td className="py-3 px-3 text-center text-gray-400 font-mono font-medium">
                      {globalRank}.
                    </td>

                    {/* Fast Move */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {isUntypedHiddenPower(combo.fast) ? (
                          <VariableTypeBadge size="xs" label="Variable" />
                        ) : (
                          <TypeBadge type={combo.fast.type} size="xs" variant="solid" />
                        )}
                        <span className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                          {combo.fast.name}
                        </span>
                        {isFastElite && (
                          <span className="text-amber-400 font-bold" title="Elite TM / Legacy Move">
                            *
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Charged Move */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <TypeBadge type={combo.charged.type} size="xs" variant="solid" />
                        <span className="font-semibold text-white group-hover:text-yellow-400 transition-colors">
                          {combo.charged.name}
                        </span>
                        {isChargedElite && (
                          <span className="text-amber-400 font-bold" title="Elite TM / Legacy Move">
                            *
                          </span>
                        )}
                        {combo.isPlus && (
                          <span className="text-[10px] px-1 py-0.2 rounded bg-amber-500/20 text-yellow-300 font-bold">
                            +
                          </span>
                        )}
                      </div>
                    </td>

                    {/* eDPS */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-gray-300 text-xs">
                      {combo.edps.toFixed(2)}
                    </td>

                    {/* DPS */}
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-yellow-400 text-xs">
                      {combo.dps.toFixed(2)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Top Attacks per Type */}
      <section className="card mt-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-white">
          <span>🎯</span>
          <span>Top Moveset per Type</span>
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {topByType.map(({ type, entry }) => (
            <div key={type} className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2">
              <div className="flex items-center justify-between mb-1">
                <TypeBadge type={type} size="sm" variant="pill" />
                <span className="text-xs font-bold text-gray-300 uppercase">{type}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-white">{entry.fast.name}</span>
                <span className="text-gray-400 text-xs">+</span>
                <span className="font-semibold text-white">{entry.charged.name}</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <span>eDPS {entry.edps.toFixed(2)}</span>
                <span>•</span>
                <span>DPS {entry.dps.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

