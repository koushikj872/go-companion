"use client";

import { useState } from "react";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { formatMultiplier, getDualTypeEffectiveness } from "@/lib/types/type-chart";
import { TypeBadge } from "@/components/ui/TypeBadge";

interface TypeMatchupChartProps {
  types: PokemonType[];
  weaknesses?: Array<{ type: PokemonType; multiplier: number }>;
  resistances?: Array<{ type: PokemonType; multiplier: number }>;
  immunities?: PokemonType[];
}

export function TypeMatchupChart({ types }: TypeMatchupChartProps) {
  const [filter, setFilter] = useState<"all" | "weak" | "resist">("all");

  // Always compute live using exact Pokémon GO multipliers (1.6× / 2.56× / 0.625× / 0.39× / 0.24×)
  const list = ALL_TYPES.map((type) => ({
    type,
    mult: getDualTypeEffectiveness(type, types),
  })).sort((a, b) => b.mult - a.mult);

  const filtered = list.filter((item) => {
    if (filter === "weak") return item.mult > 1.0;
    if (filter === "resist") return item.mult < 1.0;
    return true;
  });

  const getMultiplierStyle = (mult: number) => {
    const labelMult = formatMultiplier(mult);
    if (mult >= 2.5) {
      return {
        bg: "bg-red-500/20 text-red-300 border-red-500/40",
        label: `${labelMult} (2× Weak)`,
        tag: "Double Weakness",
      };
    }
    if (mult > 1.0) {
      return {
        bg: "bg-orange-500/20 text-orange-300 border-orange-500/40",
        label: `${labelMult} (Weak)`,
        tag: "Weakness",
      };
    }
    if (mult < 0.3) {
      return {
        bg: "bg-sky-500/20 text-sky-300 border-sky-500/40",
        label: `${labelMult} (3× Resist)`,
        tag: "Triple Resist",
      };
    }
    if (mult < 0.5) {
      return {
        bg: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
        label: `${labelMult} (2× Resist)`,
        tag: "Double Resist",
      };
    }
    if (mult < 1.0) {
      return {
        bg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        label: `${labelMult} (Resist)`,
        tag: "Resistance",
      };
    }
    return {
      bg: "bg-white/5 text-gray-400 border-white/10",
      label: "1× (Normal)",
      tag: "Neutral",
    };
  };

  return (
    <section className="card">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <span>🛡️</span>
            <span>Type Matchup & Defense Demo Chart</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Damage multipliers taken when defending against all 18 Pokémon attack types.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 text-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] font-medium ${
              filter === "all" ? "bg-yellow-400 text-slate-950 font-bold shadow-sm" : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            All (18)
          </button>
          <button
            type="button"
            onClick={() => setFilter("weak")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] font-medium ${
              filter === "weak" ? "bg-red-500/30 text-red-300 font-bold border border-red-500/40 shadow-sm" : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            Weaknesses ({list.filter((x) => x.mult > 1.0).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("resist")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] font-medium ${
              filter === "resist" ? "bg-emerald-500/30 text-emerald-300 font-bold border border-emerald-500/40 shadow-sm" : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            Resistances ({list.filter((x) => x.mult < 1.0).length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-2">
        {filtered.map((item) => {
          const style = getMultiplierStyle(item.mult);
          return (
            <div
              key={item.type}
              className={`p-2.5 rounded-lg border flex flex-col items-center justify-center text-center gap-1.5 transition-transform hover:scale-105 ${style.bg}`}
            >
              <TypeBadge type={item.type} size="sm" variant="pill" />
              <div className="font-mono text-xs font-bold">{style.label}</div>
              <span className="text-[10px] text-gray-400">{style.tag}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
