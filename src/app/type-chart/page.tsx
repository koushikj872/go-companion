"use client";

import { useState } from "react";
import { ALL_TYPES, PokemonType, TYPE_HEX } from "@/lib/types/game";
import {
  TYPE_CHART,
  formatMultiplier,
  getDualTypeEffectiveness,
  roundMultiplier,
} from "@/lib/types/type-chart";
import { cn } from "@/lib/utils";

const DEFENSIVE_GROUPS = [
  { label: "2.56× Double Weakness", color: "#f87171", bg: "#450a0a", match: (m: number) => m >= 2.5 },
  { label: "1.6× Weakness", color: "#fb923c", bg: "#431407", match: (m: number) => m > 1 && m < 2.5 },
  { label: "1× Neutral", color: "#94a3b8", bg: "#0f172a", match: (m: number) => m === 1 },
  { label: "0.625× Resistance", color: "#34d399", bg: "#064e3b", match: (m: number) => m < 1 && m >= 0.5 },
  { label: "0.39× Double Resistance", color: "#22d3ee", bg: "#083344", match: (m: number) => m < 0.5 && m >= 0.3 },
  { label: "0.24× Triple Resistance", color: "#38bdf8", bg: "#0c4a6e", match: (m: number) => m < 0.3 },
];

export default function TypeChartPage() {
  const [defenderTypes, setDefenderTypes] = useState<PokemonType[]>([]);
  const [viewMode, setViewMode] = useState<"defensive" | "offensive">("defensive");

  const toggleType = (type: PokemonType) => {
    setDefenderTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type].slice(0, 2)
    );
  };

  const effectiveness =
    defenderTypes.length > 0
      ? ALL_TYPES.map((attacker) => ({
          type: attacker,
          multiplier: roundMultiplier(getDualTypeEffectiveness(attacker, defenderTypes)),
        })).sort((a, b) => b.multiplier - a.multiplier)
      : [];

  return (
    <div className="container-main py-8">
      <header className="mb-8">
        <h1 className="section-title">Pokémon GO Type Chart</h1>
        <p className="text-gray-400 mt-2">
          Accurate Pokémon GO multipliers (1.6× super effective, 2.56× double weak, 0.625× resist, 0.39× double resist). Select up to 2 types.
        </p>
      </header>

      <section className="card mb-8">
        <h2 className="text-lg font-semibold mb-4">Select Type(s)</h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {ALL_TYPES.map((type) => {
            const hex = TYPE_HEX[type];
            const isSelected = defenderTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleType(type)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all border cursor-pointer",
                  isSelected ? "text-white shadow-lg ring-2 ring-white/40" : "text-white/85 hover:text-white"
                )}
                style={{ backgroundColor: isSelected ? hex : `${hex}33`, borderColor: hex }}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            );
          })}
        </div>
        {defenderTypes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-400">
            <span>Selected:</span>
            {defenderTypes.map((t, i) => (
              <span key={t} className="flex items-center gap-1">
                <span
                  className="px-2 py-0.5 rounded text-xs font-medium text-white capitalize"
                  style={{ backgroundColor: TYPE_HEX[t] }}
                >
                  {t}
                </span>
                {i < defenderTypes.length - 1 && <span>/</span>}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setDefenderTypes([])}
              className="ml-2 text-gray-400 hover:text-white cursor-pointer underline"
            >
              Clear
            </button>
          </div>
        )}
      </section>

      {defenderTypes.length > 0 && (
        <>
          <section className="card mb-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-semibold">
                {viewMode === "defensive"
                  ? "Defensive Matchups (Damage taken)"
                  : "Offensive Matchups (Damage dealt)"}
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode("defensive")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                    viewMode === "defensive"
                      ? "bg-yellow-500 text-slate-950"
                      : "bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  Defensive
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("offensive")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                    viewMode === "offensive"
                      ? "bg-yellow-500 text-slate-950"
                      : "bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  Offensive
                </button>
              </div>
            </div>

            {viewMode === "defensive" ? (
              <div className="space-y-4">
                {DEFENSIVE_GROUPS.map((group) => {
                  const matches = effectiveness.filter((e) => group.match(e.multiplier));
                  if (matches.length === 0) return null;
                  return (
                    <div
                      key={group.label}
                      className="rounded-lg border border-white/10 bg-white/5 overflow-hidden"
                    >
                      <div
                        className="px-3 py-2 font-semibold text-xs uppercase tracking-wider border-b border-white/5"
                        style={{ color: group.color, backgroundColor: group.bg }}
                      >
                        {group.label} ({matches.length})
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 p-3">
                        {matches.map(({ type, multiplier }) => (
                          <div
                            key={type}
                            className="flex items-center justify-center gap-2 rounded bg-white/5 p-2 border border-white/10"
                          >
                            <span
                              className="text-xs font-medium text-white px-2 py-0.5 rounded capitalize"
                              style={{ backgroundColor: TYPE_HEX[type] }}
                            >
                              {type}
                            </span>
                            <span className="text-xs font-mono text-gray-300">
                              {formatMultiplier(multiplier)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                {defenderTypes.map((attacker) => (
                  <div
                    key={attacker}
                    className="rounded-lg border border-white/10 bg-white/5 overflow-hidden"
                  >
                    <div
                      className="px-3 py-2 font-semibold text-xs uppercase tracking-wider border-b border-white/5 capitalize"
                      style={{ backgroundColor: TYPE_HEX[attacker], color: "white" }}
                    >
                      {attacker} attacks
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 p-3">
                      {ALL_TYPES.map((defender) => {
                        const multiplier = TYPE_CHART[attacker][defender];
                        return (
                          <div
                            key={defender}
                            className="flex items-center justify-center gap-2 rounded bg-white/5 p-2 border border-white/10"
                          >
                            <span
                              className="text-xs font-medium text-white px-2 py-0.5 rounded capitalize"
                              style={{ backgroundColor: TYPE_HEX[defender] }}
                            >
                              {defender}
                            </span>
                            <span
                              className="text-xs font-mono font-semibold"
                              style={{
                                color:
                                  multiplier > 1
                                    ? "#fb923c"
                                    : multiplier < 0.5
                                    ? "#22d3ee"
                                    : multiplier < 1
                                    ? "#34d399"
                                    : "#94a3b8",
                              }}
                            >
                              {formatMultiplier(multiplier)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="text-lg font-semibold mb-4">Quick Reference</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {DEFENSIVE_GROUPS.map((group) => {
                const matches = effectiveness.filter((e) => group.match(e.multiplier));
                if (matches.length === 0) return null;
                return (
                  <div key={group.label} className="bg-white/5 rounded-lg p-4">
                    <h3 className="font-medium text-xs text-gray-300 mb-2">{group.label}</h3>
                    <div className="flex flex-wrap gap-1">
                      {matches.map(({ type }) => (
                        <span
                          key={type}
                          className="px-2 py-0.5 rounded text-xs font-medium text-white capitalize"
                          style={{ backgroundColor: TYPE_HEX[type] }}
                        >
                          {type}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {defenderTypes.length === 0 && (
        <section className="card">
          <h2 className="text-lg font-semibold mb-4">Full 18×18 Pokémon GO Type Chart</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-400 border-b border-white/10">
                  <th className="pb-1 sticky left-0 bg-slate-950 z-10 w-24">Defending →</th>
                  {ALL_TYPES.map((t) => (
                    <th key={t} className="pb-1 text-center w-16">
                      <span
                        className="px-1 py-0.5 rounded text-[10px] font-medium text-white"
                        style={{ backgroundColor: TYPE_HEX[t] }}
                      >
                        {t.slice(0, 3).toUpperCase()}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_TYPES.map((attacker) => (
                  <tr key={attacker} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-1 px-2 sticky left-0 bg-slate-950 z-10 font-medium capitalize">
                      <span
                        className="px-1.5 py-0.5 rounded text-xs font-medium text-white"
                        style={{ backgroundColor: TYPE_HEX[attacker] }}
                      >
                        {attacker}
                      </span>
                    </td>
                    {ALL_TYPES.map((defender) => {
                      const mult = TYPE_CHART[attacker][defender];
                      return (
                        <td
                          key={defender}
                          className="py-1 text-center font-mono"
                          style={{
                            color:
                              mult > 1
                                ? "#fb923c"
                                : mult < 0.5
                                ? "#22d3ee"
                                : mult < 1
                                ? "#34d399"
                                : "#64748b",
                            fontWeight: mult !== 1 ? 600 : 400,
                          }}
                        >
                          {mult === 1 ? "·" : mult === 1.6 ? "1.6" : mult === 0.625 ? ".63" : ".39"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
