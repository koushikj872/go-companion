"use client";

import { useState } from "react";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { TYPE_CHART, getDualTypeEffectiveness, getTypeMatchupDescription } from "@/lib/types/type-chart";
import { TYPE_COLORS, TYPE_HEX } from "@/lib/types/game";
import { cn } from "@/lib/utils";

export default function TypeChartPage() {
  const [defenderTypes, setDefenderTypes] = useState<PokemonType[]>([]);
  const [viewMode, setViewMode] = useState<"defensive" | "offensive">("defensive");

  const toggleType = (type: PokemonType) => {
    setDefenderTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type].slice(0, 2)
    );
  };

  const effectiveness = defenderTypes.length > 0
    ? ALL_TYPES.map((attacker) => ({
        type: attacker,
        multiplier: defenderTypes.length === 1
          ? TYPE_CHART[attacker][defenderTypes[0]]
          : getDualTypeEffectiveness(attacker, defenderTypes),
      })).sort((a, b) => b.multiplier - a.multiplier)
    : [];

  const offensiveEffectiveness = defenderTypes.length > 0
    ? defenderTypes.flatMap((attacker) =>
        ALL_TYPES.map((defender) => ({
          attacker,
          defender,
          multiplier: TYPE_CHART[attacker][defender],
        }))
      )
    : [];

  return (
    <div className="container-main py-8">
      <header className="mb-8">
        <h1 className="section-title">Type Chart</h1>
        <p className="text-gray-400 mt-2">
          Explore type matchups. Select up to 2 types to see matchups.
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
                onClick={() => toggleType(type)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all",
                  isSelected
                    ? `text-white shadow-lg`
                    : `text-white/80 hover:text-white`,
                  isSelected ? `bg-[${hex}]` : `bg-[${hex}]/20 border border-[${hex}]/30`
                )}
                style={{ backgroundColor: isSelected ? hex : hex + "33", borderColor: hex }}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            );
          })}
        </div>
        {defenderTypes.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            Selected:{" "}
            {defenderTypes.map((t, i) => (
              <span key={t} className="flex items-center gap-1">
                <span
                  className="px-2 py-0.5 rounded text-xs font-medium text-white"
                  style={{ backgroundColor: TYPE_HEX[t] }}
                >
                  {t}
                </span>
                {i < defenderTypes.length - 1 && <span>/</span>}
              </span>
            ))}
            <button
              onClick={() => setDefenderTypes([])}
              className="ml-2 text-gray-500 hover:text-white"
            >
              Clear
            </button>
          </div>
        )}
      </section>

      {defenderTypes.length > 0 && (
        <>
          <section className="card mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">
                {viewMode === "defensive" ? "Defensive Matchups (What hits these types)" : "Offensive Matchups (What these types hit)"}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setViewMode("defensive")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-sm font-medium transition-colors",
                    viewMode === "defensive"
                      ? "bg-yellow-500 text-slate-950"
                      : "bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  Defensive
                </button>
                <button
                  onClick={() => setViewMode("offensive")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-sm font-medium transition-colors",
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
              <div className="space-y-6">
                {[
                  { mult: 4, label: "4× Weakness", color: "#dc2626", bg: "#7f1d1d", border: "#b91c1c" },
                  { mult: 2.56, label: "2.56× Weakness", color: "#ef4444", bg: "#7f1d1d", border: "#ef4444" },
                  { mult: 2, label: "2× Weakness", color: "#ef4444", bg: "#7f1d1d", border: "#ef4444" },
                  { mult: 1.6, label: "1.6× Weakness (PvP)", color: "#f97316", bg: "#431407", border: "#f97316" },
                  { mult: 1, label: "Neutral (1×)", color: "#94a3b8", bg: "#0f172a", border: "#334155" },
                  { mult: 0.5, label: "Resist (0.5×)", color: "#22c55e", bg: "#064e3b", border: "#22c55e" },
                  { mult: 0.25, label: "Resist (0.25×)", color: "#22c55e", bg: "#064e3b", border: "#22c55e" },
                  { mult: 0, label: "Immune (0×)", color: "#64748b", bg: "#1e293b", border: "#475569" },
                ].map((group) => {
                  const matches = effectiveness.filter((e) => e.multiplier === group.mult);
                  if (matches.length === 0) return null;
                  return (
                    <div key={group.mult} className="rounded-lg border border-white/10 bg-white/5 overflow-hidden">
                      <div className={`px-3 py-2 font-medium text-xs uppercase tracking-wider border-b border-white/5`} style={{ color: group.color, backgroundColor: group.bg }}>
                        {group.label} ({matches.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 p-3">
                        {matches.map(({ type }) => {
                          const hex = TYPE_HEX[type];
                          return (
                            <div key={type} className="flex items-center justify-center gap-2 rounded bg-white/5 p-2 border border-white/10 hover:bg-white/10 transition-colors">
                              <span className="text-xs font-medium text-white px-2 py-0.5 rounded" style={{ backgroundColor: hex }}>
                                {type.charAt(0).toUpperCase() + type.slice(1)}
                              </span>
                              <span className="text-xs font-mono text-gray-400">{group.mult === 0 ? "Immune" : group.mult === 1 ? "1×" : `${group.mult}×`}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-6">
                {defenderTypes.map((attacker) => {
                  const attackerHex = TYPE_HEX[attacker];
                  const attackerMatches = ALL_TYPES.map((defender) => ({
                    type: defender,
                    multiplier: TYPE_CHART[attacker][defender],
                  }));
                  return (
                    <div key={attacker} className="rounded-lg border border-white/10 bg-white/5 overflow-hidden">
                      <div className={`px-3 py-2 font-medium text-xs uppercase tracking-wider border-b border-white/5`} style={{ backgroundColor: attackerHex, color: "white" }}>
                        {attacker.charAt(0).toUpperCase() + attacker.slice(1)} attacks
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 p-3">
                        {attackerMatches.map(({ type, multiplier }) => {
                          const hex = TYPE_HEX[type];
                          return (
                            <div key={type} className="flex items-center justify-center gap-2 rounded bg-white/5 p-2 border border-white/10 hover:bg-white/10 transition-colors">
                              <span className="text-xs font-medium text-white px-2 py-0.5 rounded" style={{ backgroundColor: hex }}>
                                {type.charAt(0).toUpperCase() + type.slice(1)}
                              </span>
                              <span className="text-xs font-mono" style={{ color: multiplier >= 2 ? "#ef4444" : multiplier <= 0.5 ? "#f97316" : "inherit" }}>
                                {multiplier === 0 ? "Immune" : multiplier === 0.5 ? "0.5×" : multiplier === 1 ? "1×" : multiplier === 1.6 ? "1.6×" : multiplier === 2 ? "2×" : multiplier === 2.56 ? "2.56×" : multiplier === 4 ? "4×" : `${multiplier}×`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="text-lg font-semibold mb-4">Quick Reference</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {["Super Effective (2×)", "Super Effective (1.6×)", "Normal (1×)", "Not Very Effective (0.5×)", "Immune (0×)"].map((label, i) => {
                const mult = [2, 1.6, 1, 0.5, 0][i];
                const matches = effectiveness.filter((e) => e.multiplier === mult).map((e) => e.type);
                if (matches.length === 0) return null;
                return (
                  <div key={label} className="bg-white/5 rounded-lg p-4">
                    <h3 className="font-medium text-sm text-gray-400 mb-2">{label}</h3>
                    <div className="flex flex-wrap gap-1">
                      {matches.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded text-xs font-medium text-white"
                          style={{ backgroundColor: TYPE_HEX[t] }}
                        >
                          {t}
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
          <h2 className="text-lg font-semibold mb-4">Full 18×18 Type Chart</h2>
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
                    <td className="py-1 px-2 sticky left-0 bg-slate-950 z-10 font-medium">
                      <span
                        className="px-1.5 py-0.5 rounded text-xs font-medium text-white"
                        style={{ backgroundColor: TYPE_HEX[attacker] }}
                      >
                        {attacker.charAt(0).toUpperCase() + attacker.slice(1)}
                      </span>
                    </td>
                    {ALL_TYPES.map((defender) => {
                      const mult = TYPE_CHART[attacker][defender];
                      return (
                        <td key={defender} className="py-1 text-center font-mono" style={{
                          color: mult >= 2 ? "#ef4444" : mult <= 0.5 ? "#f97316" : mult === 0 ? "#64748b" : "inherit",
                          fontWeight: mult !== 1 ? 600 : 400,
                        }}>
                          {mult === 0 ? "—" : mult === 0.5 ? "½" : mult === 1 ? "1" : mult === 1.6 ? "1.6" : mult === 2 ? "2" : mult === 2.56 ? "2.56" : mult === 4 ? "4" : mult}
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