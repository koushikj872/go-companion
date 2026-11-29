"use client";

import { useState, useEffect } from "react";
import { Pokemon, PokemonFormSummary, MegaLevelPerk, MegaPlusMove } from "@/lib/data/types";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { getCP } from "@/lib/data/cp-multipliers";
import { cn } from "@/lib/utils";

interface MegaLevelViewerProps {
  pokemon: Pokemon;
  allForms?: PokemonFormSummary[];
}

export function MegaLevelViewer({ pokemon, allForms = [] }: MegaLevelViewerProps) {
  // Find all Mega forms for this Pokémon
  const megaForms = allForms.filter((p) => p.isMega);
  const activeMegaPokemon = pokemon.isMega ? pokemon : (megaForms[0] || pokemon);
  
  // State for selected Mega form (e.g. Mega X vs Mega Y)
  const [selectedFormId, setSelectedFormId] = useState<string>(activeMegaPokemon.id);

  useEffect(() => {
    setSelectedFormId(activeMegaPokemon.id);
  }, [activeMegaPokemon.id]);

  const currentForm = megaForms.find((f) => f.id === selectedFormId) || activeMegaPokemon;
  const megaData = currentForm.megaData || pokemon.megaData;

  // Initial level: if Super Max is unlocked/eligible, start on 4 (Super Max) or 3
  const initialLevel = megaData?.hasSuperMax ? 4 : 3;
  const [selectedLevel, setSelectedLevel] = useState<number>(initialLevel);

  useEffect(() => {
    if (megaData?.hasSuperMax) {
      setSelectedLevel(4);
    } else {
      setSelectedLevel(3);
    }
  }, [currentForm.id, megaData?.hasSuperMax]);

  if (!megaData || (!pokemon.isMega && !pokemon.isMegaEligible && megaForms.length === 0)) {
    return null;
  }

  const levels = megaData.levels || [];
  const currentPerk = levels.find((l) => l.level === selectedLevel) || levels[levels.length - 1];
  const plusMove = currentForm.megaData?.plusMove || megaData.plusMove;

  // Defensive: a partially populated megaData object must never crash a page.
  const cooldownDays = currentPerk?.cooldownDays;
  const bypassEnergyCost = currentPerk?.bypassEnergyCost ?? 0;
  const catchCandyBonus = currentPerk?.catchCandyBonus ?? 0;
  const catchXpBonus = currentPerk?.catchXpBonus ?? 0;
  const xlCandyChanceBonus = currentPerk?.xlCandyChanceBonus ?? 0;
  const plusMoveMultiplier = currentPerk?.plusMoveMultiplier ?? 1;

  // Calculate dynamic CP based on Mega Level
  // Standard Level 50 and Level 51 (Best Buddy)
  const baseAtk = currentForm.baseAttack;
  const baseDef = currentForm.baseDefense;
  const baseSta = currentForm.baseStamina;

  const normalCP50 = getCP(baseAtk, baseDef, baseSta, 15, 15, 15, 50);
  const normalCP51 = getCP(baseAtk, baseDef, baseSta, 15, 15, 15, 51);

  // At Super Max (Level 4), +2 Pokémon levels boost!
  const hasCpBoost = selectedLevel === 4;
  const effectiveLevel50 = hasCpBoost ? 52 : 50;
  const effectiveLevel51 = hasCpBoost ? 53 : 51;

  const boostedCP50 = getCP(baseAtk, baseDef, baseSta, 15, 15, 15, effectiveLevel50);
  const boostedCP51 = getCP(baseAtk, baseDef, baseSta, 15, 15, 15, effectiveLevel51);

  // Plus move power at currently selected level
  const plusMovePower = plusMove
    ? plusMove.powersByLevel[selectedLevel as 1 | 2 | 3 | 4] || plusMove.basePower
    : 0;

  // Percent increase over base non-plus move
  const percentBoostOverBase = plusMove && plusMove.baseMovePower > 0
    ? Math.round(((plusMovePower - plusMove.baseMovePower) / plusMove.baseMovePower) * 100)
    : 0;

  return (
    <section className="card relative overflow-hidden border-amber-500/30 bg-gradient-to-b from-amber-500/5 via-transparent to-transparent">
      {/* Background Glow */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 relative z-10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">🧬</span>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <span>Mega Levels & Plus Moves</span>
              {megaData.hasSuperMax && (
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-gradient-to-r from-amber-400/20 to-yellow-500/20 text-yellow-300 border border-yellow-400/40">
                  Super Max (Tier 4)
                </span>
              )}
            </h2>
          </div>
          <p className="text-xs text-gray-400">
            Switch between Mega Levels (1–4) to inspect cooldowns, catch bonuses, CP multipliers, and enhanced Plus Move power.
          </p>
        </div>

        {/* Mega Form Switcher (e.g. Mega X vs Mega Y) */}
        {megaForms.length > 1 && (
          <div className="flex items-center gap-1.5 p-1 bg-white/5 rounded-xl border border-white/10 self-start sm:self-auto">
            {megaForms.map((mf) => {
              const label = mf.form.includes("_X") ? "Mega X" : mf.form.includes("_Y") ? "Mega Y" : "Mega";
              const isActive = currentForm.id === mf.id;
              return (
                <button
                  key={mf.id}
                  onClick={() => setSelectedFormId(mf.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                    isActive
                      ? "bg-amber-500 text-black shadow-lg shadow-amber-500/30"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  )}
                >
                  {label}
                  {mf.megaData?.plusMove && <span className="ml-1 text-[10px] text-yellow-950 font-extrabold">+</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Level Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6 relative z-10">
        {levels.map((lvl) => {
          const isSelected = selectedLevel === lvl.level;
          const isSuperMax = lvl.level === 4;

          return (
            <button
              key={lvl.level}
              onClick={() => setSelectedLevel(lvl.level)}
              className={cn(
                "p-3 rounded-xl border text-left transition-all relative overflow-hidden",
                isSelected
                  ? isSuperMax
                    ? "bg-gradient-to-br from-amber-500/30 via-yellow-500/20 to-amber-600/10 border-yellow-400 text-white shadow-lg shadow-yellow-500/20"
                    : "bg-white/15 border-white/40 text-white shadow-md shadow-white/10"
                  : isSuperMax
                  ? "bg-amber-950/20 border-amber-500/30 text-amber-200/70 hover:border-amber-400/50 hover:text-amber-100"
                  : "bg-white/5 border-white/10 text-gray-400 hover:border-white/20 hover:text-gray-200"
              )}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400">
                  {isSuperMax ? "Tier 4" : `Tier ${lvl.level}`}
                </span>
                {isSuperMax && <span className="text-sm">👑</span>}
              </div>
              <div className="font-bold text-sm truncate flex items-center gap-1.5">
                <span>{lvl.name.replace(" 👑", "")}</span>
              </div>
              <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                {isSuperMax ? "30 Evos + 5k Energy" : `${lvl.evosRequired} Mega Evo${lvl.evosRequired > 1 ? "s" : ""}`}
              </div>

              {isSelected && (
                <div
                  className={cn(
                    "absolute bottom-0 left-0 right-0 h-1",
                    isSuperMax ? "bg-gradient-to-r from-yellow-400 to-amber-500" : "bg-white"
                  )}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Level Highlights Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 relative z-10">
        {/* Cooldown */}
        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
          <dt className="text-[11px] text-gray-400 font-medium mb-1 flex items-center gap-1">
            <span>⏱️</span> Rest Period
          </dt>
          <dd className="text-xl font-bold font-mono text-white">
            {cooldownDays === undefined ? "—" : cooldownDays === 1 ? "24 Hours" : `${cooldownDays} Days`}
          </dd>
          <span className="text-[10px] text-gray-500 font-mono">
            {bypassEnergyCost} Energy bypass cost
          </span>
        </div>

        {/* Catch Candy */}
        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
          <dt className="text-[11px] text-gray-400 font-medium mb-1 flex items-center gap-1">
            <span>🍬</span> Catch Candy Bonus
          </dt>
          <dd className="text-xl font-bold font-mono text-pink-400">
            +{catchCandyBonus} Candy
          </dd>
          <span className="text-[10px] text-gray-500 font-mono">
            Same-type catches
          </span>
        </div>

        {/* Catch XP */}
        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
          <dt className="text-[11px] text-gray-400 font-medium mb-1 flex items-center gap-1">
            <span>✨</span> Catch XP Bonus
          </dt>
          <dd className="text-xl font-bold font-mono text-blue-400">
            +{catchXpBonus} XP
          </dd>
          <span className="text-[10px] text-gray-500 font-mono">
            {catchXpBonus > 0 ? "Boosted encounter XP" : "Standard XP"}
          </span>
        </div>

        {/* Candy XL Chance */}
        <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
          <dt className="text-[11px] text-gray-400 font-medium mb-1 flex items-center gap-1">
            <span>💎</span> XL Candy Chance
          </dt>
          <dd className="text-xl font-bold font-mono text-purple-400">
            +{xlCandyChanceBonus}%
          </dd>
          <span className="text-[10px] text-gray-500 font-mono">
            High-tier XL drop rate
          </span>
        </div>
      </div>

      {/* Combat Attack Boost & Super Max Level 4 Stat Boost */}
      <div className="grid sm:grid-cols-2 gap-3 mb-6 relative z-10">
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
          <span className="text-2xl mt-0.5">⚔️</span>
          <div>
            <div className="text-xs font-bold text-emerald-300 mb-0.5">Raid Attack Aura Boost</div>
            <div className="text-sm font-semibold text-white">
              <span className="text-emerald-400 font-bold">+30%</span> Same-Type Attacks &bull;{" "}
              <span className="text-emerald-400 font-bold">+10%</span> All Other Attacks
            </div>
            <div className="text-[11px] text-gray-400 mt-1">
              Active for all trainers battling alongside this Mega Pokémon in Raids and Gyms.
            </div>
          </div>
        </div>

        <div
          className={cn(
            "p-3.5 rounded-xl border flex items-start gap-3 transition-all",
            hasCpBoost
              ? "bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-transparent border-yellow-400/50 shadow-md shadow-yellow-500/10"
              : "bg-white/5 border-white/10"
          )}
        >
          <span className="text-2xl mt-0.5">{hasCpBoost ? "👑" : "📈"}</span>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className={cn("text-xs font-bold", hasCpBoost ? "text-yellow-300" : "text-gray-300")}>
                {hasCpBoost ? "Super Max CP Boost (+2 Levels!)" : "Mega CP Level Scaling"}
              </span>
              {hasCpBoost && (
                <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-yellow-400/20 text-yellow-200 border border-yellow-400/40">
                  Lv 50 → Lv 52
                </span>
              )}
            </div>
            <div className="text-sm font-mono text-white flex items-center gap-3">
              <div>
                <span className="text-xs text-gray-400">Lv 50: </span>
                <span className={cn("font-bold text-base", hasCpBoost ? "text-yellow-400" : "text-white")}>
                  {boostedCP50}
                </span>
              </div>
              <div className="border-l border-white/10 pl-3">
                <span className="text-xs text-gray-400">Buddy Lv 51: </span>
                <span className={cn("font-bold text-base", hasCpBoost ? "text-yellow-400" : "text-white")}>
                  {boostedCP51}
                </span>
              </div>
            </div>
            <div className="text-[11px] text-gray-400 mt-1">
              {hasCpBoost
                ? "Super Max grants 4 bonus power-ups (+2 Pokémon Levels), scaling above normal Level 50 limits!"
                : "Reaching Tier 4 Super Max permanently adds +2 levels to combat calculations."}
            </div>
          </div>
        </div>
      </div>

      {/* Plus Move Showcase (If available for this Mega Pokémon) */}
      {plusMove ? (
        <div className="p-4 rounded-xl bg-gradient-to-br from-purple-500/15 via-indigo-500/10 to-transparent border border-purple-500/30 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <TypeBadge type={plusMove.type} size="md" variant="pill" />
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span>{plusMove.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-extrabold bg-gradient-to-r from-amber-400 to-yellow-500 text-black shadow-sm">
                  Mega Plus Move
                </span>
              </h3>
            </div>

            {/* Level Power Multiplier Badge */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs text-gray-400">Tier {selectedLevel} Scaling:</span>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 text-yellow-300 border border-yellow-400/40">
                {(plusMoveMultiplier * 100).toFixed(0)}% ({plusMoveMultiplier}x)
              </span>
            </div>
          </div>

          {/* Damage & Metric Numbers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="p-3 rounded-lg bg-white/5 border border-white/10">
              <dt className="text-[11px] text-gray-400 mb-0.5">Raid PvE Power</dt>
              <dd className="text-2xl font-extrabold font-mono text-amber-400 flex items-baseline gap-1.5">
                <span>{plusMovePower}</span>
                <span className="text-xs text-gray-400 font-normal">dmg</span>
              </dd>
              <span className="text-[10px] text-emerald-400 font-mono">
                +{percentBoostOverBase}% vs {plusMove.baseMoveName} ({plusMove.baseMovePower})
              </span>
            </div>

            <div className="p-3 rounded-lg bg-white/5 border border-white/10">
              <dt className="text-[11px] text-gray-400 mb-0.5">Trainer Battle (PvP)</dt>
              <dd className="text-2xl font-extrabold font-mono text-purple-300 flex items-baseline gap-1.5">
                <span>{plusMove.combatPower}</span>
                <span className="text-xs text-gray-400 font-normal">dmg</span>
              </dd>
              <span className="text-[10px] text-gray-400 font-mono">
                PvP energy: {Math.abs(plusMove.energyDelta)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-white/5 border border-white/10">
              <dt className="text-[11px] text-gray-400 mb-0.5">Energy Delta</dt>
              <dd className="text-2xl font-extrabold font-mono text-cyan-300">
                {plusMove.energyDelta}
              </dd>
              <span className="text-[10px] text-gray-400 font-mono">
                {Math.abs(plusMove.energyDelta) >= 100 ? "1-bar charge move" : "Multi-bar charge move"}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-white/5 border border-white/10">
              <dt className="text-[11px] text-gray-400 mb-0.5">Move Duration</dt>
              <dd className="text-2xl font-extrabold font-mono text-blue-300">
                {(plusMove.durationMs / 1000).toFixed(1)}s
              </dd>
              <span className="text-[10px] text-gray-400 font-mono">
                Window: {(plusMove.damageWindowStartMs / 1000).toFixed(1)}s - {(plusMove.damageWindowEndMs / 1000).toFixed(1)}s
              </span>
            </div>
          </div>

          {/* Visual Power Progression Bar across all 4 levels */}
          <div className="p-3 rounded-lg bg-black/30 border border-white/5 mb-3">
            <div className="flex justify-between text-xs text-gray-400 mb-2">
              <span className="font-medium text-gray-300">Power by Mega Level:</span>
              <span className="font-mono text-yellow-300">
                Tier {selectedLevel}: <strong className="text-white">{plusMovePower} dmg</strong>
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((lvl) => {
                const p = plusMove.powersByLevel[lvl as 1 | 2 | 3 | 4] || plusMove.basePower;
                const isCur = selectedLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    className={cn(
                      "p-2.5 rounded-lg cursor-pointer border text-center transition-all min-h-[44px]",
                      isCur
                        ? "bg-amber-500/25 border-yellow-400 text-white shadow-sm ring-1 ring-yellow-400/40"
                        : "bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
                    )}
                  >
                    <div className="text-[10px] font-mono uppercase text-gray-400">
                      {lvl === 4 ? "Super Max" : `Tier ${lvl}`}
                    </div>
                    <div className="text-sm font-bold font-mono text-yellow-400">{p}</div>
                    <div className="text-[9px] text-gray-500 font-mono">
                      {lvl === 1 ? "1.0x" : lvl === 2 ? "1.1x" : lvl === 3 ? "1.2x" : "1.3x"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Adventure Effect / Special Combat Perk Callout */}
          {plusMove.adventureEffect && (
            <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-start gap-2.5">
              <span className="text-xl mt-0.5">🔮</span>
              <div className="text-xs text-indigo-200 leading-relaxed">
                <strong className="text-indigo-100 font-bold block mb-0.5">Special Mega Ability & Adventure Effect</strong>
                {plusMove.adventureEffect}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-center relative z-10">
          <div className="text-xs text-gray-400">
            This Mega Pokémon operates on the standard 3-tier Mega Level system (Base, High, Max).
            Super Max (Tier 4) and Plus Moves unlock when featured in Super Mega Evolution events.
          </div>
        </div>
      )}
    </section>
  );
}
