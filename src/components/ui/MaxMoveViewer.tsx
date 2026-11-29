"use client";

import { useState } from "react";
import Link from "next/link";
import { Pokemon, Move } from "@/lib/data/types";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { cn } from "@/lib/utils";
import { BENCHMARK_BOSS_DEF, CPM_LEVEL_40 } from "@/lib/data/raid-tiering";

interface MaxMoveViewerProps {
  pokemon: Pokemon;
  maxMoves: Move[];
  relatedMaxForms?: Pokemon[];
}

export function MaxMoveViewer({ pokemon, maxMoves, relatedMaxForms = [] }: MaxMoveViewerProps) {
  const [maxLevel, setMaxLevel] = useState<1 | 2 | 3>(3);

  const gmaxMove = maxMoves.find((m) => m.isGmaxMove);
  const atk = (pokemon.baseAttack + 15) * CPM_LEVEL_40;

  return (
    <section className="card space-y-5 border border-rose-500/30 bg-gradient-to-br from-rose-950/20 via-slate-900/80 to-slate-950/90">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2 text-white">
            <span>⚡</span>
            <span>
              {pokemon.isGigantamax
                ? "Gigantamax & Max Battle Moves"
                : "Dynamax & Max Battle Moves"}
            </span>
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Max Move damage scales across Levels 1–3. Dynamax Max Attack type matches the equipped Fast Move; Gigantamax uses a locked signature G-Max Move (350–450 Power).
          </p>
        </div>

        {/* Max Level Switcher */}
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 self-start">
          {([1, 2, 3] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setMaxLevel(lvl)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                maxLevel === lvl
                  ? "bg-rose-500 text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              )}
            >
              Max Lv {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Quick links to Dynamax / Gigantamax forms */}
      {relatedMaxForms.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-400 font-semibold">Max Forms:</span>
          {relatedMaxForms.map((f) => (
            <Link
              key={f.id}
              href={`/pokedex/${f.id}`}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold border transition-all",
                f.id === pokemon.id
                  ? "bg-rose-500 text-white border-rose-400 shadow"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/15 hover:text-white"
              )}
            >
              {f.isGigantamax ? "🌋 " : "⚡ "}
              {f.name}
            </Link>
          ))}
        </div>
      )}

      {/* Signature G-Max / Legendary Max Move Highlight */}
      {gmaxMove && (
        <div className="p-4 rounded-xl bg-pink-500/10 border border-pink-500/40">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-pink-500/30 text-pink-200 border border-pink-400/50">
                G-Max Signature
              </span>
              <span className="text-base font-extrabold text-white">{gmaxMove.name}</span>
              <TypeBadge type={gmaxMove.type} size="xs" variant="pill" />
            </div>
            <span className="text-sm font-mono font-extrabold text-pink-300">
              Power: {gmaxMove.maxPowers?.[maxLevel] ?? gmaxMove.power}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs mt-3">
            {[1, 2, 3].map((l) => {
              const pwr = gmaxMove.maxPowers?.[l as 1 | 2 | 3] ?? gmaxMove.power;
              const stab = pokemon.types.includes(gmaxMove.type) ? 1.2 : 1.0;
              const se = gmaxMove.type === "normal" ? 1.0 : 1.6;
              const dmg = Math.floor((pwr * atk * stab * se) / (BENCHMARK_BOSS_DEF * 2)) + 1;
              return (
                <div
                  key={l}
                  className={cn(
                    "p-2 rounded-lg border text-center font-mono",
                    maxLevel === l
                      ? "bg-pink-500/20 border-pink-400 text-white"
                      : "bg-white/5 border-white/10 text-gray-400"
                  )}
                >
                  <div className="text-[10px]">Level {l}</div>
                  <div className="font-bold text-sm">{pwr} Pwr</div>
                  <div className="text-[10px] text-emerald-300">~{dmg} SE Dmg</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Available Max Attacks + Max Guard / Max Spirit */}
      <div className="grid sm:grid-cols-2 gap-3">
        {maxMoves
          .filter((m) => !m.isGmaxMove)
          .map((m) => {
            const pwr = m.maxPowers?.[maxLevel] ?? m.power;
            const stab = pokemon.types.includes(m.type) ? 1.2 : 1.0;
            const se = m.type === "normal" ? 1.0 : 1.6;
            const dmg = Math.floor((pwr * atk * stab * se) / (BENCHMARK_BOSS_DEF * 2)) + 1;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10"
              >
                <div className="flex items-center gap-2.5">
                  <TypeBadge type={m.type} size="xs" variant="pill" />
                  <div>
                    <div className="text-sm font-bold text-white">{m.name}</div>
                    <div className="text-[11px] text-gray-400 font-mono">
                      {pokemon.types.includes(m.type) ? "STAB 1.2×" : "Non-STAB"}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-extrabold text-yellow-400">{pwr} Pwr</div>
                  <div className="text-[11px] text-emerald-400">~{dmg} SE Dmg</div>
                </div>
              </div>
            );
          })}

        {/* Support Max Moves */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-blue-500/10 border border-blue-500/25">
          <div>
            <div className="text-sm font-bold text-blue-200">🛡️ Max Guard</div>
            <div className="text-[11px] text-gray-400">Self barrier absorbing Max Boss attacks</div>
          </div>
          <div className="text-right font-mono text-xs font-bold text-blue-300">
            {maxLevel === 1 ? "20 HP" : maxLevel === 2 ? "40 HP" : "60 HP"} Shield
          </div>
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
          <div>
            <div className="text-sm font-bold text-emerald-200">💚 Max Spirit</div>
            <div className="text-[11px] text-gray-400">Heals active squad allies during Max Phase</div>
          </div>
          <div className="text-right font-mono text-xs font-bold text-emerald-300">
            {maxLevel === 1 ? "8%" : maxLevel === 2 ? "12%" : "16%"} Max HP
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Link
          href="/db/best/dynamax-attackers-per-type"
          className="text-xs font-semibold text-rose-300 hover:text-rose-200 underline"
        >
          View Full Dynamax &amp; Gigantamax Tier List →
        </Link>
      </div>
    </section>
  );
}
