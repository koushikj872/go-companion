"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useGameData } from "@/lib/data/use-game-data";
import {
  computeRaidAttackers,
  getTypeEffectiveness,
  isUntypedHiddenPower,
} from "@/lib/data/raid-tiering";
import { Pokemon } from "@/lib/data/types";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";

const POKEAPI_ART =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

const DEFAULT_COMPARE = ["mewtwo-mega_y", "rayquaza-mega", "dragonite-mega"];

export function PokemonComparer() {
  const { pokemon, moves, loading } = useGameData();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idsParam = params.get("ids");
    if (idsParam) {
      const parsed = idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);
      setSelectedIds(parsed.length > 0 ? parsed : DEFAULT_COMPARE);
    } else {
      setSelectedIds(DEFAULT_COMPARE);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = `${window.location.pathname}?ids=${encodeURIComponent(selectedIds.join(","))}`;
    window.history.replaceState(null, "", url);
  }, [ready, selectedIds]);

  const byId = useMemo(() => new Map((pokemon ?? []).map((p) => [p.id, p])), [pokemon]);
  const movesMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves]);

  const selected = useMemo(
    () =>
      selectedIds
        .map((id) => byId.get(id))
        .filter((p): p is Pokemon => Boolean(p)),
    [selectedIds, byId]
  );

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !pokemon || selectedIds.length >= 4) return [];
    return pokemon
      .filter(
        (p) =>
          !selectedIds.includes(p.id) &&
          (p.name.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q) ||
            String(p.pokedexNumber) === q)
      )
      .slice(0, 8);
  }, [search, pokemon, selectedIds]);

  const raidStatsById = useMemo(() => {
    if (selected.length === 0 || !moves || moves.length === 0) return new Map();
    const res = computeRaidAttackers(selected, movesMap, {
      selectedType: "all",
      pokemonLevel: 40,
      megaLevel: 4,
      includeShadows: true,
      includeMegas: true,
      includeUnavailable: true,
      typeAffinity: false,
    });
    return new Map(res.map((r) => [r.pokemon.id, r]));
  }, [selected, moves, movesMap]);

  const bestOf = useMemo(() => {
    const max = (fn: (p: Pokemon) => number) =>
      selected.length > 0 ? Math.max(...selected.map(fn)) : 0;
    const maxRaid = (fn: (id: string) => number) =>
      selected.length > 0 ? Math.max(...selected.map((p) => fn(p.id))) : 0;
    return {
      maxCP: max((p) => p.maxCP),
      atk: max((p) => p.baseAttack),
      def: max((p) => p.baseDefense),
      sta: max((p) => p.baseStamina),
      edps: maxRaid((id) => raidStatsById.get(id)?.edps || 0),
      dps: maxRaid((id) => raidStatsById.get(id)?.dps || 0),
      tdo: maxRaid((id) => raidStatsById.get(id)?.tdo || 0),
      er: maxRaid((id) => raidStatsById.get(id)?.er || 0),
    };
  }, [selected, raidStatsById]);

  const addMon = (id: string) => {
    if (selectedIds.length >= 4 || selectedIds.includes(id)) return;
    setSelectedIds((prev) => [...prev, id]);
    setSearch("");
  };

  const removeMon = (id: string) => {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const statRow = (label: string, valFn: (p: Pokemon) => number, winner: number, maxBar: number) => (
    <tr className="border-b border-white/5">
      <td className="py-2.5 pr-3 text-gray-400 font-semibold whitespace-nowrap">{label}</td>
      {selected.map((p) => {
        const val = valFn(p);
        const isBest = selected.length > 1 && val === winner && winner > 0;
        const pct = maxBar > 0 ? Math.min(100, Math.round((val / maxBar) * 100)) : 0;
        return (
          <td key={p.id} className="py-2.5 px-3">
            <div className="space-y-1">
              <div className={cn("font-mono font-bold", isBest ? "text-emerald-300" : "text-white")}>
                {val.toLocaleString()} {isBest && "★"}
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={cn("h-full rounded-full", isBest ? "bg-emerald-400" : "bg-yellow-400/70")}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </td>
        );
      })}
    </tr>
  );

  return (
    <div className="space-y-4">
      {/* Picker Bar */}
      <section className="card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs text-gray-300">
            Selected <strong className="text-yellow-400">{selected.length}/4</strong> Pokémon (shareable URL updates automatically)
          </div>
          <div className="relative w-full sm:w-80">
            <input
              type="search"
              value={search}
              disabled={selectedIds.length >= 4}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                selectedIds.length >= 4
                  ? "Remove a Pokémon to add another…"
                  : "Add Pokémon (e.g. Shadow Mewtwo, Lucario)…"
              }
              className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-500 disabled:opacity-50 focus:outline-none focus:ring-1 focus:ring-yellow-400"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-slate-900 border border-white/15 shadow-xl overflow-hidden">
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addMon(p.id)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-white/10 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold text-white truncate">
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

        <div className="flex flex-wrap gap-2">
          {selected.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 border border-white/15 px-3 py-1 text-xs text-white"
            >
              <span>{p.name}</span>
              <button
                type="button"
                onClick={() => removeMon(p.id)}
                className="text-gray-400 hover:text-rose-400 cursor-pointer"
                aria-label={`Remove ${p.name}`}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Comparison Table */}
      {loading ? (
        <div className="card py-12 text-center text-gray-400 text-sm">Loading comparison data…</div>
      ) : selected.length === 0 ? (
        <div className="card py-12 text-center text-gray-400 text-sm">
          Search above to add up to 4 Pokémon to compare side by side.
        </div>
      ) : (
        <section className="card p-4 overflow-x-auto">
          <table className="w-full text-xs sm:text-sm min-w-[600px]">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left text-gray-400 pb-3 pr-3 w-36 align-bottom text-xs uppercase tracking-wider">
                  Metric
                </th>
                {selected.map((p) => (
                  <th key={p.id} className="pb-3 px-3 text-left align-top">
                    <Link href={`/pokedex/${p.id}`} className="group block space-y-1.5">
                      <img
                        src={p.customSpriteUrl || `${POKEAPI_ART}/${p.pokedexNumber}.png`}
                        alt={p.name}
                        width={72}
                        height={72}
                        className="w-18 h-18 object-contain group-hover:scale-105 transition-transform"
                      />
                      <div className="text-sm font-bold text-white group-hover:text-yellow-400">
                        {p.name}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {p.types.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" variant="solid" />
                        ))}
                        {p.releaseStatus === "unreleased" && (
                          <span className="px-1 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] border border-red-400/30">
                            Unreleased
                          </span>
                        )}
                      </div>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {statRow("Max CP (Lv.50)", (p) => p.maxCP, bestOf.maxCP, 6000)}
              {statRow("Base Attack", (p) => p.baseAttack, bestOf.atk, 420)}
              {statRow("Base Defense", (p) => p.baseDefense, bestOf.def, 400)}
              {statRow("Base Stamina", (p) => p.baseStamina, bestOf.sta, 500)}

              <tr className="border-b border-white/5">
                <td className="py-2.5 pr-3 text-gray-400 font-semibold">Best Moveset (Lv.40)</td>
                {selected.map((p) => {
                  const rs = raidStatsById.get(p.id);
                  return (
                    <td key={p.id} className="py-2.5 px-3 text-xs">
                      {rs ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            {isUntypedHiddenPower(rs.bestFast) ? (
                              <VariableTypeBadge size="xs" label="Variable" />
                            ) : (
                              <TypeBadge type={rs.bestFast.type} size="xs" variant="solid" />
                            )}
                            <span className="text-gray-200">{rs.bestFast.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <TypeBadge type={rs.bestCharged.type} size="xs" variant="solid" />
                            <span className="text-gray-200">{rs.bestCharged.name}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>

              {(["edps", "dps", "tdo", "er"] as const).map((metric) => {
                const label =
                  metric === "edps"
                    ? "Raid eDPS"
                    : metric === "dps"
                    ? "Raid DPS"
                    : metric === "tdo"
                    ? "Raid TDO"
                    : "Equiv. Rating (ER)";
                const winner = bestOf[metric];
                return (
                  <tr key={metric} className="border-b border-white/5">
                    <td className="py-2.5 pr-3 text-gray-400 font-semibold">{label}</td>
                    {selected.map((p) => {
                      const val = raidStatsById.get(p.id)?.[metric] ?? 0;
                      const isBest = selected.length > 1 && val === winner && winner > 0;
                      return (
                        <td
                          key={p.id}
                          className={cn(
                            "py-2.5 px-3 font-mono font-bold",
                            isBest ? "text-emerald-300" : "text-yellow-400/90"
                          )}
                        >
                          {val > 0 ? `${val.toFixed(metric === "tdo" ? 0 : 2)}${isBest ? " ★" : ""}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              <tr className="border-b border-white/5">
                <td className="py-2.5 pr-3 text-gray-400 font-semibold">Plus Move (Lv.1 → 4)</td>
                {selected.map((p) => (
                  <td key={p.id} className="py-2.5 px-3 text-xs">
                    {p.megaData?.plusMove ? (
                      <div className="space-y-0.5">
                        <div className="font-semibold text-fuchsia-300">
                          {p.megaData.plusMove.name}
                        </div>
                        <div className="font-mono text-gray-300">
                          {p.megaData.plusMove.powersByLevel[1]} →{" "}
                          {p.megaData.plusMove.powersByLevel[4]}
                        </div>
                      </div>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="py-2.5 pr-3 text-gray-400 font-semibold align-top">Weaknesses</td>
                {selected.map((p) => {
                  const dbl: PokemonType[] = [];
                  const single: PokemonType[] = [];
                  for (const atk of ALL_TYPES) {
                    const eff = getTypeEffectiveness(atk, p.types);
                    if (eff >= 2.5) dbl.push(atk);
                    else if (eff >= 1.5) single.push(atk);
                  }
                  return (
                    <td key={p.id} className="py-2.5 px-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {dbl.map((t) => (
                          <span
                            key={`2-${t}`}
                            className="px-1.5 py-0.5 rounded bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40 text-[10px] font-semibold capitalize"
                          >
                            2.56× {t}
                          </span>
                        ))}
                        {single.map((t) => (
                          <TypeBadge key={`1-${t}`} type={t} size="xs" variant="pill" />
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
