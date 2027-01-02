import { Move, Pokemon } from "./types";
import { isMegaOrPrimalPokemon, isUnavailableRaidForm, LEVEL_CPMS } from "./raid-tiering";
import { matchesPokemonSearch } from "@/lib/utils";

/**
 * Canonical National Dex sets for Pokémon GO gym eligibility.
 *
 * Rules enforced:
 *  - NO Legendary Pokémon (including Sub-Legendaries)
 *  - NO Mythical Pokémon EXCEPT Meltan (#808) & Melmetal (#809), which Niantic
 *    explicitly allows in gyms
 *  - NO Ultra Beasts
 *  - NO Mega / Primal / Dynamax / Gigantamax / battle-only forms
 *  - NO unreleased Pokémon
 *  - Shedinja (#292) is excluded from tank rankings (10 HP / historically restricted)
 */
export const LEGENDARY_DEX_NUMBERS = new Set<number>([
  // Gen 1
  144, 145, 146, 150,
  // Gen 2
  243, 244, 245, 249, 250,
  // Gen 3
  377, 378, 379, 380, 381, 382, 383, 384,
  // Gen 4
  480, 481, 482, 483, 484, 485, 486, 487, 488,
  // Gen 5
  638, 639, 640, 641, 642, 643, 644, 645, 646,
  // Gen 6
  716, 717, 718,
  // Gen 7 (incl. Type: Null & Silvally — legendary by Pokémon classification, banned from GO gyms)
  772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800,
  // Gen 8
  888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905,
  // Gen 9
  1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024,
]);

export const MYTHICAL_BANNED_DEX_NUMBERS = new Set<number>([
  // Gen 1–2
  151, 251,
  // Gen 3
  385, 386,
  // Gen 4
  489, 490, 491, 492, 493,
  // Gen 5
  494, 647, 648, 649,
  // Gen 6
  719, 720, 721,
  // Gen 7 (Meltan #808 & Melmetal #809 are intentionally ALLOWED!)
  801, 802, 807,
  // Gen 8
  893,
  // Gen 9
  1025,
]);

export const GYM_LEGAL_MYTHICAL_DEX = new Set<number>([808, 809]);

export const ULTRA_BEAST_DEX_NUMBERS = new Set<number>([
  793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806,
]);

export const GYM_SPECIAL_EXCLUDED_DEX = new Set<number>([
  292, // Shedinja (10 HP / Wonder Guard mechanic)
]);

export type GymIneligibleReason =
  | "legendary"
  | "mythical"
  | "ultra_beast"
  | "mega_or_primal"
  | "max_form"
  | "unreleased"
  | "special_form";

export function getGymIneligibleReason(p: Pokemon): GymIneligibleReason | null {
  if (p.pokedexNumber <= 0) return "special_form";
  if (p.isDynamax || p.isGigantamax) return "max_form";
  if (isMegaOrPrimalPokemon(p)) return "mega_or_primal";
  if (p.releaseStatus === "unreleased" || isUnavailableRaidForm(p)) return "unreleased";
  if (LEGENDARY_DEX_NUMBERS.has(p.pokedexNumber)) return "legendary";
  if (ULTRA_BEAST_DEX_NUMBERS.has(p.pokedexNumber)) return "ultra_beast";
  if (MYTHICAL_BANNED_DEX_NUMBERS.has(p.pokedexNumber)) return "mythical";
  if (GYM_SPECIAL_EXCLUDED_DEX.has(p.pokedexNumber)) return "special_form";
  // Armored Mewtwo is already covered by #150; guard against alternate non-gym battle forms
  if (/MEWTWO_A|PRIMAL|ORIGIN|THERIAN|CROWNED|ETERNAMAX|ZEN|BLADE|PIROUETTE/.test((p.form || "").toUpperCase())) {
    return "special_form";
  }
  return null;
}

export function isGymEligible(p: Pokemon): boolean {
  return getGymIneligibleReason(p) === null;
}

export type GymDecayTier = "Slow (<2000 CP)" | "Moderate (2000–2999)" | "Fast (3000+ CP)";
export type GymDefenderTier = "S" | "A+" | "A" | "B+" | "B" | "C";

export interface GymDefenderResult {
  pokemon: Pokemon;
  gymHp: number;
  effectiveDef: number;
  effectiveAtk: number;
  bulk: number;
  defDps: number;
  tankScore: number;
  tier: GymDefenderTier;
  globalRank: number;
  decayTier: GymDecayTier;
  isLegalMythical: boolean;
  bestFast: Move | null;
  bestCharged: Move | null;
  level40Cp: number;
}

export interface GymDefenderOptions {
  level?: 40 | 50;
  includeShadows?: boolean;
  searchQuery?: string;
  limit?: number;
}

/**
 * Compute Gym Defender Tank Rankings:
 *  - In gyms, HP is doubled: GymHP = 2 × floor((BaseStamina + 15) × CPM)
 *  - Effective DEF takes the 0.8× Shadow penalty (Shadows take 20% more damage)
 *  - Pure Bulk (proportional to Time-to-Defeat) = (EffectiveDEF × GymHP) / 1000
 *  - Gym Defender AI waits ~2.0s between attacks:
 *      FastDefDPS = (Power × STAB) / (DurationSec + 2.0)
 *      ChargedThreat = (Power × STAB) / (DurationSec + 2.0) weighted by energy cycle
 *  - Tank Score = Bulk × (0.70 + 0.30 × (DefDPS / MaxDefDPS))
 *    so genuine walls (Blissey, Chansey, Snorlax, Melmetal, Slaking, Lapras, Milotic)
 *    lead while hard-hitting bulky defenders (Togekiss, Gardevoir, Metagross) get fair credit.
 */
export function computeGymDefenders(
  pokemonList: Pokemon[],
  movesMap: Map<string, Move>,
  options: GymDefenderOptions = {}
): GymDefenderResult[] {
  const { level = 40, includeShadows = false, searchQuery = "", limit = 100 } = options;
  const cpm = LEVEL_CPMS[level] ?? LEVEL_CPMS[40];
  const q = searchQuery.trim();

  const preliminary: Array<Omit<GymDefenderResult, "tankScore" | "tier" | "globalRank">> = [];
  let maxDefDps = 0;

  for (const p of pokemonList) {
    if (!isGymEligible(p)) continue;
    if (!includeShadows && p.isShadow) continue;

    const effectiveAtk = (p.baseAttack + 15) * cpm * (p.isShadow ? 1.2 : 1.0);
    // Exact GameMaster shadowPokemonDefenseBonusMultiplier = 5/6 (~0.8333, -16.7% DEF)
    const effectiveDef = (p.baseDefense + 15) * cpm * (p.isShadow ? 5 / 6 : 1.0);
    const baseHp = Math.max(10, Math.floor((p.baseStamina + 15) * cpm));
    const gymHp = baseHp * 2;
    const bulk = (effectiveDef * gymHp) / 1000;

    const level40Cp = Math.max(
      10,
      Math.floor(
        ((p.baseAttack + 15) * Math.sqrt(p.baseDefense + 15) * Math.sqrt(p.baseStamina + 15) * cpm * cpm) /
          10
      )
    );

    const fastMoves = (p.fastMoveIds || [])
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.id !== "TRANSFORM_FAST");
    const chargedMoves = (p.chargedMoveIds || [])
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.id !== "FRUSTRATION" && m.power > 0);

    let bestFast: Move | null = null;
    let bestFastDps = 0;
    for (const f of fastMoves) {
      // Unrolled Hidden Power can be any of 16 types (excl. Normal/Fairy); assume neutral 1.0× STAB.
      const stab = p.types.includes(f.type) && f.id !== "HIDDEN_POWER_FAST" ? 1.2 : 1.0;
      const tFast = f.durationMs / 1000 + 2.0; // Gym defender ~2s AI delay
      const fDmg = 0.5 * f.power * (effectiveAtk / 180) * stab + 0.5;
      const dps = fDmg / tFast;
      if (dps > bestFastDps) {
        bestFastDps = dps;
        bestFast = f.id === "HIDDEN_POWER_FAST" ? { ...f, name: "Hidden Power (Any)" } : f;
      }
    }

    let bestCharged: Move | null = null;
    let bestComboDps = bestFastDps;
    if (bestFast && chargedMoves.length > 0) {
      const fe = Math.max(bestFast.energyDelta, 1);
      const tFast = bestFast.durationMs / 1000 + 2.0;
      const fStab = p.types.includes(bestFast.type) && bestFast.id !== "HIDDEN_POWER_FAST" ? 1.2 : 1.0;
      const fDmg = 0.5 * bestFast.power * (effectiveAtk / 180) * fStab + 0.5;

      for (const c of chargedMoves) {
        const ce = Math.max(Math.abs(c.energyDelta), 33);
        const tCharged = c.durationMs / 1000 + 2.0;
        const cStab = p.types.includes(c.type) ? 1.2 : 1.0;
        const cDmg = 0.5 * c.power * (effectiveAtk / 180) * cStab + 0.5;
        const fastsPerCharge = Math.max(1, ce / fe);
        const cycleDmg = fDmg * fastsPerCharge + cDmg;
        const cycleTime = tFast * fastsPerCharge + tCharged;
        const comboDps = cycleDmg / cycleTime;
        if (comboDps > bestComboDps) {
          bestComboDps = comboDps;
          bestCharged = c;
        }
      }
    }

    if (bestComboDps > maxDefDps) maxDefDps = bestComboDps;

    const decayTier: GymDecayTier =
      level40Cp >= 3000
        ? "Fast (3000+ CP)"
        : level40Cp >= 2000
        ? "Moderate (2000–2999)"
        : "Slow (<2000 CP)";

    preliminary.push({
      pokemon: p,
      gymHp,
      effectiveDef: Math.round(effectiveDef * 10) / 10,
      effectiveAtk: Math.round(effectiveAtk * 10) / 10,
      bulk: Math.round(bulk * 10) / 10,
      defDps: Math.round(bestComboDps * 100) / 100,
      decayTier,
      isLegalMythical: GYM_LEGAL_MYTHICAL_DEX.has(p.pokedexNumber),
      bestFast,
      bestCharged,
      level40Cp,
    });
  }

  const scored = preliminary.map((row) => {
    const threatFactor = maxDefDps > 0 ? row.defDps / maxDefDps : 0.5;
    const tankScore = Math.round(row.bulk * (0.7 + 0.3 * threatFactor) * 10) / 10;
    return { ...row, tankScore };
  });

  scored.sort((a, b) => b.tankScore - a.tankScore);
  const topScore = scored[0]?.tankScore ?? 1;

  const fullRanked = scored.map((row, idx) => {
    const ratio = row.tankScore / Math.max(1, topScore);
    const tier: GymDefenderTier =
      ratio >= 0.72
        ? "S"
        : ratio >= 0.56
        ? "A+"
        : ratio >= 0.45
        ? "A"
        : ratio >= 0.36
        ? "B+"
        : ratio >= 0.28
        ? "B"
        : "C";
    return { ...row, tier, globalRank: idx + 1 };
  });

  // Always compute normalized Tank Score, Tier, and globalRank across the FULL eligible
  // dataset before applying search filters so searching never inflates a Pokémon's score.
  const filtered = q
    ? fullRanked.filter((row) => matchesPokemonSearch(row.pokemon, q))
    : fullRanked;
  return filtered.slice(0, limit);
}
