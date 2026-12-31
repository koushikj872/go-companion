"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchLiveRocketLineups,
  LiveRocketMon,
  LiveRocketProfile,
  LiveRocketSnapshot,
} from "@/lib/data/live";
import { useGameData } from "@/lib/data/use-game-data";
import { computeBossCounters, getTierBadgeStyle } from "@/lib/data/raid-tiering";
import { Pokemon } from "@/lib/data/types";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn, safeExternalUrl } from "@/lib/utils";

const STORAGE_KEY = "go-companion-rocket-radar-v1";

interface RadarState {
  components: number;
  radars: number;
  superRadars: number;
  caughtShinies: string[];
}

const DEFAULT_RADAR: RadarState = {
  components: 0,
  radars: 0,
  superRadars: 0,
  caughtShinies: [],
};

function computeTopCounterTypes(profile: LiveRocketProfile): Array<{ type: PokemonType; score: number }> {
  const scores = new Map<PokemonType, number>();
  for (const slot of profile.slots) {
    for (const mon of slot.pokemon) {
      for (const t of mon.doubleWeaknesses) {
        scores.set(t, (scores.get(t) || 0) + 2);
      }
      for (const t of mon.singleWeaknesses) {
        scores.set(t, (scores.get(t) || 0) + 1);
      }
    }
  }
  return Array.from(scores.entries())
    .map(([type, score]) => ({ type, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

function getRoleAccent(role: LiveRocketProfile["role"]): string {
  switch (role) {
    case "boss":
      return "border-rose-500/40 bg-gradient-to-br from-rose-950/35 via-slate-900/95 to-slate-950";
    case "leader":
      return "border-amber-500/35 bg-gradient-to-br from-amber-950/25 via-slate-900/95 to-slate-950";
    case "decoy":
      return "border-purple-500/30 bg-gradient-to-br from-purple-950/20 via-slate-900/90 to-slate-950";
    default:
      return "border-white/10 bg-slate-900/70";
  }
}

function getRoleBadge(role: LiveRocketProfile["role"]): { label: string; className: string } {
  switch (role) {
    case "boss":
      return { label: "Boss", className: "bg-rose-500/20 text-rose-300 border-rose-400/40" };
    case "leader":
      return { label: "Leader", className: "bg-amber-500/20 text-amber-300 border-amber-400/40" };
    case "decoy":
      return { label: "Decoy", className: "bg-purple-500/20 text-purple-300 border-purple-400/40" };
    default:
      return { label: "Grunt", className: "bg-slate-700/50 text-gray-300 border-white/15" };
  }
}

function resolvePokemonId(mon: LiveRocketMon, byName: Map<string, Pokemon>, byDex: Map<number, Pokemon>): string | null {
  const lower = mon.name.toLowerCase();
  const exact = byName.get(`shadow ${lower}`) || byName.get(lower);
  if (exact) return exact.id;
  if (mon.pokedexNumber && byDex.has(mon.pokedexNumber)) {
    return byDex.get(mon.pokedexNumber)!.id;
  }
  return null;
}

export function RocketHub() {
  const { pokemon, moves } = useGameData();
  const [snapshot, setSnapshot] = useState<LiveRocketSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<"all" | "leaders" | "grunt" | "decoy" | "shiny">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [activeCounterTarget, setActiveCounterTarget] = useState<Record<string, LiveRocketMon | null>>({});

  // localStorage-backed Radar Tracker state
  const [radar, setRadar] = useState<RadarState>(DEFAULT_RADAR);
  const [radarLoaded, setRadarLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<RadarState>;
        setRadar({
          components: Math.max(0, Math.min(6, Number(parsed.components) || 0)),
          radars: Math.max(0, Number(parsed.radars) || 0),
          superRadars: Math.max(0, Number(parsed.superRadars) || 0),
          caughtShinies: Array.isArray(parsed.caughtShinies)
            ? parsed.caughtShinies.filter((x): x is string => typeof x === "string")
            : [],
        });
      }
    } catch {
      // Ignore storage read errors
    }
    setRadarLoaded(true);

    let cancelled = false;
    fetchLiveRocketLineups()
      .then((res) => {
        if (!cancelled) setSnapshot(res);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!radarLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(radar));
    } catch {
      // Ignore storage quota errors
    }
  }, [radar, radarLoaded]);

  const movesMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves]);
  const { byName, byDex } = useMemo(() => {
    const nMap = new Map<string, Pokemon>();
    const dMap = new Map<number, Pokemon>();
    for (const p of pokemon ?? []) {
      const key = p.name.toLowerCase();
      if (!nMap.has(key)) nMap.set(key, p);
      if (!p.isMega && !p.isDynamax && !p.isGigantamax && !p.isShadow && !dMap.has(p.pokedexNumber)) {
        dMap.set(p.pokedexNumber, p);
      }
    }
    return { byName: nMap, byDex: dMap };
  }, [pokemon]);

  const profiles = snapshot?.profiles ?? [];

  const counts = useMemo(() => {
    let leaders = 0;
    let grunts = 0;
    let decoys = 0;
    let shinyTotal = 0;
    for (const p of profiles) {
      if (p.role === "boss" || p.role === "leader") leaders++;
      else if (p.role === "decoy") decoys++;
      else grunts++;
      for (const s of p.slots) {
        if (s.isEncounter) {
          for (const m of s.pokemon) if (m.shiny) shinyTotal++;
        }
      }
    }
    return { total: profiles.length, leaders, grunts, decoys, shinyTotal };
  }, [profiles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter === "leaders" && p.role !== "boss" && p.role !== "leader") return false;
      if (roleFilter === "grunt" && p.role !== "grunt") return false;
      if (roleFilter === "decoy" && p.role !== "decoy") return false;
      if (
        roleFilter === "shiny" &&
        !p.slots.some((s) => s.isEncounter && s.pokemon.some((m) => m.shiny))
      ) {
        return false;
      }
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (q) {
        const hitName = p.name.toLowerCase().includes(q);
        const hitQuote = p.quote.toLowerCase().includes(q);
        const hitType = (p.type || "").toLowerCase().includes(q);
        const hitMon = p.slots.some((s) =>
          s.pokemon.some((m) => m.name.toLowerCase().includes(q))
        );
        if (!hitName && !hitQuote && !hitType && !hitMon) return false;
      }
      return true;
    });
  }, [profiles, roleFilter, typeFilter, query]);

  const addComponent = () => {
    setRadar((prev) => {
      if (prev.components + 1 >= 6) {
        return { ...prev, components: 0, radars: prev.radars + 1 };
      }
      return { ...prev, components: prev.components + 1 };
    });
  };

  const toggleShinyCaught = (key: string) => {
    setRadar((prev) => {
      const exists = prev.caughtShinies.includes(key);
      return {
        ...prev,
        caughtShinies: exists
          ? prev.caughtShinies.filter((x) => x !== key)
          : [...prev.caughtShinies, key],
      };
    });
  };

  const sourceUrl = safeExternalUrl(snapshot?.source) || "https://leekduck.com/rocket-lineups/";
  const updatedLabel = useMemo(() => {
    if (!snapshot?.updatedAt) return "";
    const dt = new Date(snapshot.updatedAt);
    return Number.isNaN(dt.getTime())
      ? ""
      : dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }, [snapshot?.updatedAt]);

  return (
    <div className="space-y-5">
      {/* Personal Rocket Radar Tracker (localStorage) */}
      <section className="card p-4 bg-gradient-to-br from-slate-900 via-slate-950 to-purple-950/20 border-purple-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-purple-200">
                My Rocket Radar Progress
              </h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-gray-400 border border-white/10">
                Saved in browser
              </span>
            </div>
            <p className="text-xs text-gray-400">
              Track Mysterious Components (auto-crafts a Radar at 6/6), active Radars, and caught Shadow Shinies.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {/* Mysterious Components */}
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2 space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Components</div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-yellow-400 text-sm">
                  {radar.components}/6
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={addComponent}
                    className="px-2 py-0.5 rounded bg-yellow-400/20 text-yellow-300 hover:bg-yellow-400/30 border border-yellow-400/40 font-bold cursor-pointer"
                    title="Add 1 Mysterious Component"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadar((r) => ({ ...r, components: 0 }))}
                    className="px-1.5 py-0.5 rounded bg-white/5 text-gray-400 hover:text-white cursor-pointer"
                    title="Reset components"
                  >
                    ↺
                  </button>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-yellow-400 transition-all"
                  style={{ width: `${(radar.components / 6) * 100}%` }}
                />
              </div>
            </div>

            {/* Rocket Radars */}
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2 space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Rocket Radars</div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-amber-300 text-sm">{radar.radars}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setRadar((r) => ({ ...r, radars: Math.max(0, r.radars - 1) }))}
                    className="px-2 py-0.5 rounded bg-white/10 text-gray-200 hover:bg-white/20 cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadar((r) => ({ ...r, radars: r.radars + 1 }))}
                    className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-400/30 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Super Rocket Radars */}
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2 space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Super Radars</div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-rose-300 text-sm">
                  {radar.superRadars}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setRadar((r) => ({ ...r, superRadars: Math.max(0, r.superRadars - 1) }))
                    }
                    className="px-2 py-0.5 rounded bg-white/10 text-gray-200 hover:bg-white/20 cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadar((r) => ({ ...r, superRadars: r.superRadars + 1 }))}
                    className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-400/30 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Caught Shadow Shinies */}
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2 space-y-1">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Shadow Shinies</div>
              <div className="font-mono font-bold text-emerald-300 text-sm">
                {radar.caughtShinies.length}
                <span className="text-gray-500 font-normal"> / {counts.shinyTotal}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filter Controls */}
      <section className="card p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search quote, Grunt, Leader, or Pokémon (e.g. treacherous, Cliff, Zekrom)…"
            className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-3.5 py-2 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
          />
          <select
            aria-label="Filter by Grunt type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white cursor-pointer sm:w-44"
          >
            <option value="all">All Types</option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t} className="capitalize">
                {t.charAt(0).toUpperCase() + t.slice(1)} Grunt
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: "all", label: `All (${counts.total})` },
              { id: "leaders", label: `Boss & Leaders (${counts.leaders})` },
              { id: "grunt", label: `Grunts (${counts.grunts})` },
              { id: "decoy", label: `Decoy (${counts.decoys})` },
              { id: "shiny", label: "✨ Shiny Encounters" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setRoleFilter(chip.id as typeof roleFilter)}
                className={cn(
                  "px-2.5 py-1 rounded-md border font-semibold transition-colors cursor-pointer",
                  roleFilter === chip.id
                    ? "bg-yellow-400 text-slate-950 border-yellow-400"
                    : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10 hover:text-white"
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="text-[11px] text-gray-400 flex items-center gap-2">
            {updatedLabel && <span>Synced {updatedLabel}</span>}
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-yellow-400 hover:underline"
            >
              Source: LeekDuck ↗
            </a>
          </div>
        </div>
      </section>

      {/* Trainer Lineups */}
      {loading ? (
        <div className="card text-center py-12 text-gray-400 text-sm">
          Loading active Team GO Rocket lineups…
        </div>
      ) : error ? (
        <div className="card text-center py-12 text-red-400 text-sm">
          Could not load Rocket lineups: {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12 text-gray-400 text-sm">
          No matching Rocket trainers or quotes found.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((profile) => {
            const badge = getRoleBadge(profile.role);
            const topTypes = computeTopCounterTypes(profile);
            const selectedMon = activeCounterTarget[profile.id] || null;

            const topCounters =
              selectedMon && pokemon && pokemon.length > 0 && selectedMon.types.length > 0
                ? computeBossCounters(
                    pokemon,
                    movesMap,
                    {
                      name: selectedMon.name,
                      types: selectedMon.types,
                      tier: profile.role === "boss" ? 5 : 3,
                      pokedexNumber: selectedMon.pokedexNumber,
                    },
                    { pokemonLevel: 40, showUnreleased: false }
                  ).slice(0, 5)
                : [];

            return (
              <article
                key={profile.id}
                className={cn("card p-4 space-y-3 border", getRoleAccent(profile.role))}
              >
                {/* Trainer Header */}
                <div className="flex items-start gap-3">
                  {safeExternalUrl(profile.avatarUrl) && (
                    <img
                      src={safeExternalUrl(profile.avatarUrl)!}
                      alt={profile.name}
                      width={52}
                      height={52}
                      loading="lazy"
                      className="w-13 h-13 object-contain rounded-lg bg-slate-950/60 border border-white/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-bold text-white">{profile.name}</h3>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wide",
                          badge.className
                        )}
                      >
                        {badge.label}
                      </span>
                      {profile.type && (
                        <TypeBadge type={profile.type} size="xs" variant="solid" />
                      )}
                    </div>
                    {profile.quote && (
                      <p className="text-xs text-gray-300 italic leading-snug">
                        “{profile.quote}”
                      </p>
                    )}
                    {topTypes.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <span className="text-[10px] text-gray-400 mr-0.5">Bring:</span>
                        {topTypes.map((ct) => (
                          <TypeBadge key={ct.type} type={ct.type} size="xs" variant="pill" />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3 Slots */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {profile.slots.map((slot) => (
                    <div
                      key={slot.slot}
                      className={cn(
                        "rounded-lg p-2 border space-y-1.5",
                        slot.isEncounter
                          ? "bg-emerald-950/20 border-emerald-500/35"
                          : "bg-slate-950/50 border-white/10"
                      )}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide">
                        <span className="text-gray-400">Slot {slot.slot}</span>
                        {slot.isEncounter && (
                          <span className="text-emerald-300">● Catchable</span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {slot.pokemon.map((mon) => {
                          const targetId = resolvePokemonId(mon, byName, byDex);
                          const shinyKey = `${profile.id}:${slot.slot}:${mon.name.toLowerCase()}`;
                          const isCaught = radar.caughtShinies.includes(shinyKey);
                          const isSelected = selectedMon?.name === mon.name;
                          const imgUrl = safeExternalUrl(mon.assetUrl);

                          return (
                            <div
                              key={`${slot.slot}-${mon.name}`}
                              className={cn(
                                "rounded-md p-1.5 bg-slate-900/80 border transition-colors",
                                isSelected ? "border-yellow-400" : "border-white/5"
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                {imgUrl && (
                                  <img
                                    src={imgUrl}
                                    alt={mon.name}
                                    width={30}
                                    height={30}
                                    loading="lazy"
                                    className="w-7.5 h-7.5 object-contain shrink-0"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1">
                                    {targetId ? (
                                      <Link
                                        href={`/pokedex/${targetId}`}
                                        className="text-xs font-semibold text-white hover:text-yellow-400 truncate"
                                      >
                                        {mon.name}
                                      </Link>
                                    ) : (
                                      <span className="text-xs font-semibold text-white truncate">
                                        {mon.name}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-0.5 mt-0.5">
                                    {mon.doubleWeaknesses.map((w) => (
                                      <span
                                        key={`2x-${w}`}
                                        className="px-1 rounded bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40 text-[9px] font-semibold capitalize"
                                      >
                                        2.56× {w}
                                      </span>
                                    ))}
                                    {mon.singleWeaknesses.slice(0, 3).map((w) => (
                                      <span
                                        key={`1x-${w}`}
                                        className="px-1 rounded bg-emerald-500/15 text-emerald-300 text-[9px] capitalize"
                                      >
                                        {w}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-1 mt-1 pt-1 border-t border-white/5">
                                {mon.shiny && slot.isEncounter ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleShinyCaught(shinyKey)}
                                    className={cn(
                                      "text-[9px] px-1.5 py-0.5 rounded border font-semibold cursor-pointer",
                                      isCaught
                                        ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50"
                                        : "bg-yellow-400/10 text-yellow-300 border-yellow-400/30 hover:bg-yellow-400/20"
                                    )}
                                  >
                                    {isCaught ? "✨ Caught" : "✨ Track Shiny"}
                                  </button>
                                ) : (
                                  <span />
                                )}
                                {mon.types.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveCounterTarget((prev) => ({
                                        ...prev,
                                        [profile.id]: isSelected ? null : mon,
                                      }))
                                    }
                                    className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white cursor-pointer"
                                  >
                                    {isSelected ? "Hide counters" : "Counters"}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* On-demand Top 5 Counters Drawer */}
                {selectedMon && (
                  <div className="rounded-lg bg-slate-950/90 border border-yellow-400/30 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-yellow-300">
                          Top Raid-Style Reference vs Shadow {selectedMon.name}
                        </span>
                        <p className="text-[10px] text-amber-200/80 mt-0.5">
                          Note: Ranked by raid-style eDPS as a quick type-matchup reference. Team GO Rocket battles use Trainer Battle turns, energy, shields, and ~2s attack pauses — prefer fast-charging moves and resistances.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveCounterTarget((prev) => ({ ...prev, [profile.id]: null }))
                        }
                        className="text-gray-400 hover:text-white cursor-pointer"
                      >
                        ✕ Close
                      </button>
                    </div>
                    {topCounters.length === 0 ? (
                      <p className="text-xs text-gray-400">Loading counter simulation…</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {topCounters.map((row) => (
                          <Link
                            key={row.pokemon.id}
                            href={`/pokedex/${row.pokemon.id}`}
                            className="rounded-md bg-slate-900 border border-white/10 hover:border-yellow-400/40 p-2.5 text-xs space-y-0.5 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-white truncate">
                                {row.pokemon.name}
                              </span>
                              <span
                                className={cn(
                                  "px-1 rounded border text-[9px] font-bold shrink-0",
                                  getTierBadgeStyle(row.tier)
                                )}
                              >
                                {row.tier}
                              </span>
                            </div>
                            <div className="text-[10px] text-gray-400 truncate">
                              {row.bestFast.name} / {row.bestCharged.name}
                            </div>
                            <div className="text-[10px] font-mono text-yellow-400">
                              eDPS {row.edps.toFixed(1)}
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
