import { Move, Pokemon } from "./types";
import { PokemonType, WeatherCondition } from "@/lib/types/game";
import { matchesPokemonSearch } from "@/lib/utils";

export const WEATHER_BOOSTS: Record<WeatherCondition, PokemonType[]> = {
  clear: ["fire", "grass", "ground"],
  rainy: ["water", "electric", "bug"],
  partly_cloudy: ["normal", "rock"],
  cloudy: ["fairy", "fighting", "poison"],
  windy: ["dragon", "flying", "psychic"],
  fog: ["dark", "ghost"],
  snow: ["ice", "steel"],
};

export const LEVEL_CPMS: Record<30 | 40 | 50 | 51, number> = {
  30: 0.73170000,
  40: 0.79030001,
  50: 0.84029999,
  51: 0.84570001,
};

export const CPM_LEVEL_40 = LEVEL_CPMS[40];
export const BENCHMARK_BOSS_DEF = 180;
export const T5_BOSS_HP = 15000;
export const DEFAULT_Y_NUMERATOR = 1970;
export const DEFAULT_CM_NUMERATOR = 11670;

export const POGO_TYPE_CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  normal: { rock: 0.625, ghost: 0.390625, steel: 0.625 },
  fire: { fire: 0.625, water: 0.625, grass: 1.6, ice: 1.6, bug: 1.6, rock: 0.625, dragon: 0.625, steel: 1.6 },
  water: { fire: 1.6, water: 0.625, grass: 0.625, ground: 1.6, rock: 1.6, dragon: 0.625 },
  electric: { water: 1.6, electric: 0.625, grass: 0.625, ground: 0.390625, flying: 1.6, dragon: 0.625 },
  grass: { fire: 0.625, water: 1.6, grass: 0.625, poison: 0.625, ground: 1.6, flying: 0.625, bug: 0.625, rock: 1.6, dragon: 0.625, steel: 0.625 },
  ice: { fire: 0.625, water: 0.625, grass: 1.6, ice: 0.625, ground: 1.6, flying: 1.6, dragon: 1.6, steel: 0.625 },
  fighting: { normal: 1.6, ice: 1.6, poison: 0.625, flying: 0.625, psychic: 0.625, bug: 0.625, rock: 1.6, ghost: 0.390625, dark: 1.6, steel: 1.6, fairy: 0.625 },
  poison: { grass: 1.6, poison: 0.625, ground: 0.625, rock: 0.625, ghost: 0.625, steel: 0.390625, fairy: 1.6 },
  ground: { fire: 1.6, electric: 1.6, grass: 0.625, poison: 1.6, flying: 0.390625, bug: 0.625, rock: 1.6, steel: 1.6 },
  flying: { electric: 0.625, grass: 1.6, fighting: 1.6, bug: 1.6, rock: 0.625, steel: 0.625 },
  psychic: { fighting: 1.6, poison: 1.6, psychic: 0.625, dark: 0.390625, steel: 0.625 },
  bug: { fire: 0.625, grass: 1.6, fighting: 0.625, poison: 0.625, flying: 0.625, psychic: 1.6, ghost: 0.625, dark: 1.6, steel: 0.625, fairy: 0.625 },
  rock: { fire: 1.6, ice: 1.6, fighting: 0.625, ground: 0.625, flying: 1.6, bug: 1.6, steel: 0.625 },
  ghost: { normal: 0.390625, psychic: 1.6, ghost: 1.6, dark: 0.625 },
  dragon: { dragon: 1.6, steel: 0.625, fairy: 0.390625 },
  dark: { fighting: 0.625, psychic: 1.6, ghost: 1.6, dark: 0.625, fairy: 0.625 },
  steel: { fire: 0.625, water: 0.625, electric: 0.625, ice: 1.6, rock: 1.6, steel: 0.625, fairy: 1.6 },
  fairy: { fire: 0.625, fighting: 1.6, poison: 0.625, dragon: 1.6, dark: 1.6, steel: 0.625 },
};

export const HIDDEN_POWER_ID = "HIDDEN_POWER_FAST";

// In Pokémon GO, Hidden Power rolls one of 16 types — NEVER Normal and NEVER Fairy.
export const HIDDEN_POWER_TYPES: PokemonType[] = [
  "bug",
  "dark",
  "dragon",
  "electric",
  "fighting",
  "fire",
  "flying",
  "ghost",
  "grass",
  "ground",
  "ice",
  "poison",
  "psychic",
  "rock",
  "steel",
  "water",
];

const HIDDEN_POWER_TYPE_SET = new Set<PokemonType>(HIDDEN_POWER_TYPES);

export function isHiddenPowerMove(move: Pick<Move, "id">): boolean {
  return move.id === HIDDEN_POWER_ID;
}

export function isValidHiddenPowerType(type: string): type is PokemonType {
  return HIDDEN_POWER_TYPE_SET.has(type as PokemonType);
}

export function isUntypedHiddenPower(move: Pick<Move, "id" | "name">): boolean {
  return (
    move.id === HIDDEN_POWER_ID &&
    (move.name === "Hidden Power" ||
      move.name === "Hidden Power (Any)" ||
      move.name === "Hidden Power (Variable)")
  );
}

export function createHiddenPowerVariant(baseMove: Move, hpType: PokemonType): Move {
  const label = hpType.charAt(0).toUpperCase() + hpType.slice(1);
  return {
    ...baseMove,
    type: hpType,
    name: `Hidden Power (${label})`,
  };
}

export function expandHiddenPowerFastMoves(
  fastMoves: Move[],
  targetType: PokemonType | "all" = "all"
): Move[] {
  const expanded: Move[] = [];
  for (const m of fastMoves) {
    if (!isHiddenPowerMove(m)) {
      expanded.push(m);
      continue;
    }
    if (targetType !== "all") {
      if (isValidHiddenPowerType(targetType)) {
        expanded.push(createHiddenPowerVariant(m, targetType));
      } else {
        // Hidden Power can never roll Normal or Fairy — keep untyped placeholder
        // (no STAB, no SE, no Weather boost, excluded from pure same-type filter).
        expanded.push({ ...m, name: "Hidden Power (Any)" });
      }
    } else {
      for (const hpType of HIDDEN_POWER_TYPES) {
        expanded.push(createHiddenPowerVariant(m, hpType));
      }
    }
  }
  return expanded;
}

export function getTypeEffectiveness(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1.0;
  for (const defType of defenderTypes) {
    mult *= POGO_TYPE_CHART[moveType]?.[defType] ?? 1.0;
  }
  return mult;
}

export function processMoveDuration(durationMs: number): number {
  return Math.max(0.5, Math.round((durationMs / 1000) * 2) / 2);
}

export function processMovePower(power: number, durationMs: number, megaPlusMult = 1.0): number {
  const nd = processMoveDuration(durationMs);
  const modifier = (nd - durationMs / 1000) / nd;
  const adjusted = Math.abs(modifier) >= 0.199 ? power * (1 + modifier) : power;
  return adjusted * megaPlusMult;
}

export function getPartyBoost(fToCRatio: number, partySize: 1 | 2 | 3 | 4): number {
  if (partySize <= 1) return 0;
  const fmNeeded = partySize === 2 ? 18 : partySize === 3 ? 9 : 6;
  return Math.max(0, Math.min(fToCRatio / fmNeeded, 1.0));
}

export type RaidTier = "SS" | "S" | "A+" | "A" | "B+" | "B" | "C";

export interface RaidRankOptions {
  selectedType?: string;
  weather?: WeatherCondition | "none";
  partySize?: 1 | 2 | 3 | 4;
  partyPower?: boolean; // Backwards-compatible alias for partySize = 2
  pokemonLevel?: 30 | 40 | 50 | 51;
  includeShadows?: boolean;
  includeMegas?: boolean;
  includeUnavailable?: boolean;
  showUnreleased?: boolean;
  affinityPokemonPool?: Pokemon[];
  allowMixedMoves?: boolean;
  megaLevel?: 1 | 2 | 3 | 4;
  typeAffinity?: boolean;
  relobbyTimeSec?: number;
  compareBaseline?: "top" | "budget";
  searchQuery?: string;
  sortBy?: "edps" | "dps" | "tdo" | "ttw" | "faints" | "er" | "cp";
}

export interface RaidAttackerResult {
  pokemon: Pokemon;
  bestFast: Move;
  bestCharged: Move;
  dps: number;
  edps: number;
  tdo: number;
  ttw: number;
  faints: number;
  er: number;
  pctOfBest: number;
  score: number;
  tier: RaidTier;
  globalRank: number;
  isPureStab: boolean;
  isElite: boolean;
  isSpecial: boolean;
  isPlus: boolean;
}

const UNRELEASED_OR_NON_RAID_PATTERN =
  /ETERNAMAX|NECROZMA_ULTRA|CALYREX_ICE|CALYREX_SHADOW|DARMANITAN(?:_GALARIAN)?_ZEN|ZYGARDE_COMPLETE|PALAFIN_HERO|AEGISLASH_BLADE|WISHIWASHI_SCHOOL|MELOETTA_PIROUETTE|MORPEKO_HANGRY|EISCUE_NOICE|URSALUNA_BLOODMOON|GIMMIGHOUL|KORAIDON|MIRAIDON|PECHARUNT|OGERPON|TERAPAGOS/;

// Known Legendary / Mythical / Ultra Beast dex numbers for "Budget" comparison baseline
const NON_BUDGET_DEX = new Set([
  144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381,
  382, 383, 384, 385, 386, 480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490,
  491, 492, 493, 494, 638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649,
  716, 717, 718, 719, 720, 721, 785, 786, 787, 788, 789, 790, 791, 792, 793, 794,
  795, 796, 797, 798, 799, 800, 801, 802, 803, 804, 805, 806, 807, 808, 809,
  888, 889, 890, 891, 892, 893, 894, 895, 896, 897, 898, 905,
]);

export const APEX_MOVE_IDS = new Set([
  "AEROBLAST_PLUS",
  "AEROBLAST_PLUS_PLUS",
  "SACRED_FIRE_PLUS",
  "SACRED_FIRE_PLUS_PLUS",
]);

export function isApexMoveId(moveId: string): boolean {
  return APEX_MOVE_IDS.has(moveId);
}

export function isMegaPlusMoveId(moveId: string): boolean {
  if (!moveId || typeof moveId !== "string") return false;
  // Apex Shadow/Purified moves (+/++) have fixed power and are NOT Mega Tier 4 scaling moves.
  if (APEX_MOVE_IDS.has(moveId)) return false;
  // Mega Plus moves are exclusive to Mega/Primal forms (e.g., DELPHOX_MEGA_PLUS, STARMIE_MEGA_PLUS).
  return moveId.endsWith("_PLUS") || moveId.endsWith("_PLUS_PLUS");
}

export function isMegaOrPrimalPokemon(p: Pokemon): boolean {
  return p.isMega || (p.form || "").toUpperCase().includes("PRIMAL");
}

export function isUnavailableRaidForm(p: Pokemon): boolean {
  const formUpper = (p.form || "").toUpperCase();
  const idUpper = (p.id || "").toUpperCase();
  return UNRELEASED_OR_NON_RAID_PATTERN.test(formUpper) || UNRELEASED_OR_NON_RAID_PATTERN.test(idUpper);
}

export function assignRaidTier(value: number, topValue: number): RaidTier {
  if (topValue <= 0) return "C";
  const ratio = value / topValue;
  if (ratio >= 0.93) return "SS";
  if (ratio >= 0.85) return "S";
  if (ratio >= 0.77) return "A+";
  if (ratio >= 0.69) return "A";
  if (ratio >= 0.60) return "B+";
  if (ratio >= 0.50) return "B";
  return "C";
}

export function getTierBadgeStyle(tier: RaidTier): string {
  switch (tier) {
    case "SS":
      return "bg-purple-500/25 text-purple-200 border-purple-400/60";
    case "S":
      return "bg-teal-500/25 text-teal-200 border-teal-400/60";
    case "A+":
      return "bg-emerald-500/25 text-emerald-200 border-emerald-400/50";
    case "A":
      return "bg-sky-500/25 text-sky-200 border-sky-400/50";
    case "B+":
      return "bg-blue-500/20 text-blue-200 border-blue-400/40";
    case "B":
      return "bg-indigo-500/20 text-indigo-200 border-indigo-400/40";
    default:
      return "bg-slate-700/40 text-gray-300 border-white/15";
  }
}

interface TypeAffinityProfile {
  yByBossMoveType: Partial<Record<PokemonType, { yNum: number; cmNum: number }>>;
}

const _affinityCache = new Map<string, TypeAffinityProfile>();

export function buildTypeAffinityProfile(
  pokemonList: Pokemon[],
  movesMap: Map<string, Move>,
  attackingType: string
): TypeAffinityProfile | null {
  // Build Type Affinity strictly from released, raid-available non-Shadow/non-Dynamax bosses
  // so toggling "Show Unreleased Pokémon", Shadows, or Megas NEVER mutates any attacker's DPS/TDO.
  const allBossCandidates = pokemonList.filter(
    (x) =>
      !x.isShadow &&
      !x.isDynamax &&
      !x.isGigantamax &&
      x.releaseStatus === "released" &&
      !isUnavailableRaidForm(x) &&
      x.pokedexNumber > 0 &&
      x.maxCP >= 3000 &&
      x.baseAttack >= 180
  );
  const cacheKey = `${allBossCandidates.length}:${movesMap.size}:${attackingType}`;
  if (_affinityCache.has(cacheKey)) return _affinityCache.get(cacheKey)!;
  if (allBossCandidates.length === 0) return null;

  let bosses =
    attackingType === "all" || attackingType === "normal"
      ? allBossCandidates
      : allBossCandidates.filter(
          (b) => getTypeEffectiveness(attackingType as PokemonType, b.types) > 1.01
        );

  if (bosses.length === 0) bosses = allBossCandidates;

  const acc: Partial<Record<PokemonType, { yNum: number; cmNum: number }>> = {};
  let totalBossWeights = 0;

  for (const b of bosses) {
    const fms = (b.fastMoveIds || [])
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.id !== "TRANSFORM_FAST");
    const cms = (b.chargedMoveIds || [])
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.power > 0);
    if (fms.length === 0 || cms.length === 0) continue;

    const bAtk = b.baseAttack + 15;
    const movesetCount = fms.length * cms.length;
    totalBossWeights += 1;

    for (const f of fms) {
      const fMult = b.types.includes(f.type) ? 1.2 : 1.0;
      const fNum = 0.5 * f.power * fMult * bAtk;
      const fDur = processMoveDuration(f.durationMs) + 1.75;

      for (const c of cms) {
        const cMult = b.types.includes(c.type) ? 1.2 : 1.0;
        const cNum = 0.5 * c.power * cMult * bAtk;
        const cDur = processMoveDuration(c.durationMs) + 0.5;
        const epsDmg = 0.5 * 50;
        const fmsPerCm =
          Math.max(0, (Math.abs(c.energyDelta) - epsDmg * cDur) / Math.max(1, f.energyDelta + epsDmg * fDur)) +
          (1 / 0.3 - 1);
        const cycleDur = fmsPerCm * fDur + cDur;
        const weight = 1 / movesetCount;

        if (!acc[f.type]) acc[f.type] = { yNum: 0, cmNum: 0 };
        acc[f.type]!.yNum += ((fmsPerCm * fNum) / cycleDur) * weight;

        if (!acc[c.type]) acc[c.type] = { yNum: 0, cmNum: 0 };
        acc[c.type]!.yNum += (cNum / cycleDur) * weight;
        acc[c.type]!.cmNum += cNum * weight;
      }
    }
  }

  if (totalBossWeights === 0) return null;
  for (const t of Object.keys(acc) as PokemonType[]) {
    acc[t]!.yNum /= totalBossWeights;
    acc[t]!.cmNum /= totalBossWeights;
  }

  const profile = { yByBossMoveType: acc };
  _affinityCache.set(cacheKey, profile);
  return profile;
}

export function computeRaidAttackers(
  pokemonList: Pokemon[],
  movesMap: Map<string, Move>,
  options: RaidRankOptions = {}
): RaidAttackerResult[] {
  const {
    selectedType = "all",
    weather = "none",
    partySize: rawPartySize,
    partyPower = false,
    pokemonLevel = 40,
    includeShadows = true,
    includeMegas = true,
    includeUnavailable = false,
    showUnreleased = true,
    affinityPokemonPool,
    allowMixedMoves = true,
    megaLevel = 4,
    typeAffinity = true,
    relobbyTimeSec = 10,
    compareBaseline = "top",
    searchQuery = "",
    sortBy = "edps",
  } = options;

  const partySize: 1 | 2 | 3 | 4 = rawPartySize ?? (partyPower ? 2 : 1);
  const cpm = LEVEL_CPMS[pokemonLevel] ?? LEVEL_CPMS[40];
  const boostedTypes = weather !== "none" ? WEATHER_BOOSTS[weather] || [] : [];
  const megaPlusMult = megaLevel === 4 ? 1.3 : megaLevel === 3 ? 1.2 : megaLevel === 2 ? 1.1 : 1.0;

  const poolForAffinity = affinityPokemonPool ?? pokemonList;
  const affinityProfile =
    typeAffinity && poolForAffinity.length > 20
      ? buildTypeAffinityProfile(poolForAffinity, movesMap, selectedType)
      : null;

  const results: Omit<RaidAttackerResult, "tier" | "pctOfBest" | "globalRank">[] = [];
  const q = searchQuery.trim();

  for (const p of pokemonList) {
    if (p.pokedexNumber <= 0) continue;
    if (p.isDynamax || p.isGigantamax) continue;
    if (!showUnreleased && p.releaseStatus !== "released") continue;
    if (!includeShadows && p.isShadow) continue;
    if (!includeMegas && isMegaOrPrimalPokemon(p)) continue;
    if (!includeUnavailable && isUnavailableRaidForm(p)) continue;

    const rawFastMoves = Array.from(
      new Set([
        ...(p.fastMoveIds || []),
        ...(p.eliteFastMoveIds || []),
        ...(p.specialMoveIds || []).filter((id) => id.endsWith("_FAST")),
      ])
    )
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.id !== "TRANSFORM_FAST");
    const fastMoves = expandHiddenPowerFastMoves(
      rawFastMoves,
      selectedType === "all" ? "all" : (selectedType as PokemonType)
    );

    const chargedMoves = Array.from(
      new Set([
        ...(p.chargedMoveIds || []),
        ...(p.eliteChargedMoveIds || []),
        ...(p.specialMoveIds || []).filter((id) => !id.endsWith("_FAST")),
      ])
    )
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => {
        if (!m || m.isMaxMove || m.id === "FRUSTRATION" || m.power <= 0) return false;
        if (!p.isMega && isMegaPlusMoveId(m.id)) return false;
        if (!p.isApex && isApexMoveId(m.id)) return false;
        return true;
      });

    if (p.isMega && p.megaData?.plusMove) {
      const pm = p.megaData.plusMove;
      if (!chargedMoves.some((m) => m.id === pm.moveId)) {
        chargedMoves.push({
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

    if (fastMoves.length === 0 || chargedMoves.length === 0) continue;

    const atk = (p.baseAttack + 15) * cpm * (p.isShadow ? 1.2 : 1.0);
    // Exact GameMaster shadowPokemonDefenseBonusMultiplier = 5/6 (~0.8333, -16.7% DEF)
    const def = (p.baseDefense + 15) * cpm * (p.isShadow ? 5 / 6 : 1.0);
    const hp = Math.max(10, Math.floor((p.baseStamina + 15) * cpm));

    let yNum = DEFAULT_Y_NUMERATOR;
    let cmNum = DEFAULT_CM_NUMERATOR;
    if (affinityProfile) {
      let sumY = 0;
      let sumCm = 0;
      for (const [bossMoveType, vals] of Object.entries(affinityProfile.yByBossMoveType) as Array<
        [PokemonType, { yNum: number; cmNum: number }]
      >) {
        const defMult = getTypeEffectiveness(bossMoveType, p.types);
        sumY += vals.yNum * defMult;
        sumCm += vals.cmNum * defMult;
      }
      if (sumY > 0) {
        yNum = sumY;
        cmNum = sumCm;
      }
    }

    const y = yNum / def;
    const inCm = cmNum / def;
    const tof = hp / y;

    let bestMetric = -Infinity;
    let bestSameType = false;
    let bestCombo: Omit<RaidAttackerResult, "tier" | "pctOfBest" | "globalRank"> | null = null;

    for (const f of fastMoves) {
      const untypedHp = isUntypedHiddenPower(f);
      const tFast = processMoveDuration(f.durationMs);
      const fPower = processMovePower(f.power, f.durationMs, 1.0);
      const stabFast = !untypedHp && p.types.includes(f.type) ? 1.2 : 1.0;
      const weatherFast = !untypedHp && boostedTypes.includes(f.type) ? 1.2 : 1.0;
      const fe = Math.max(f.energyDelta, 1);
      const fmEps = fe / tFast;

      for (const c of chargedMoves) {
        if (selectedType !== "all") {
          if (allowMixedMoves) {
            // Allow mixed movesets when either fast or charged move hits the selected type
            // (surfaces e.g. Shadow Regigigas with Hidden Power + Crush Grip).
            if ((untypedHp || f.type !== selectedType) && c.type !== selectedType) continue;
          } else {
            if (untypedHp || f.type !== selectedType || c.type !== selectedType) continue;
          }
        }
        if (!allowMixedMoves && (untypedHp || f.type !== c.type)) continue;

        const targetType = selectedType === "all" ? null : (selectedType as PokemonType);
        const seCharged =
          targetType === null || targetType === "normal"
            ? 1.0
            : c.type === targetType
            ? 1.6
            : 1.0;
        const seFast =
          targetType === null || targetType === "normal" || untypedHp
            ? 1.0
            : f.type === targetType
            ? 1.6
            : 1.0;

        const tCharged = processMoveDuration(c.durationMs);
        const isPlus = p.isMega && isMegaPlusMoveId(c.id);
        const cPower = processMovePower(c.power, c.durationMs, isPlus ? megaPlusMult : 1.0);
        const stabCharged = p.types.includes(c.type) ? 1.2 : 1.0;
        const weatherCharged = boostedTypes.includes(c.type) ? 1.2 : 1.0;

        const fDmg = 0.5 * fPower * (atk / BENCHMARK_BOSS_DEF) * stabFast * seFast * weatherFast + 0.5;
        const cDmg = 0.5 * cPower * (atk / BENCHMARK_BOSS_DEF) * stabCharged * seCharged * weatherCharged + 0.5;

        const fDps = fDmg / tFast;
        const ce = Math.max(Math.abs(c.energyDelta), 33);
        const cDps = cDmg / tCharged;

        // Incoming CM energy-loss adjustment + 1-bar (-100) cycle penalty
        const x = 0.5 * ce + 0.5 * fe + 0.5 * inCm;
        const fToCRatio =
          (tof * ce + tCharged * (x - 0.5 * hp)) /
          Math.max(1, tof * fe - tCharged * (x - 0.5 * hp));
        const ppBoost = getPartyBoost(fToCRatio, partySize);
        const cDpsAdj = cDps * (1 + ppBoost);

        let cmEps = ce / tCharged;
        if (Math.round(c.energyDelta) === -100) {
          cmEps = (ce + 0.5 * fe) / tCharged;
        }

        const dps0 = (fDps * cmEps + cDpsAdj * fmEps) / (cmEps + fmEps);
        const compDps = Math.max(
          fDps,
          dps0 + ((cDpsAdj - fDps) / (cmEps + fmEps)) * (0.5 - x / hp) * y
        );

        const tdo = compDps * tof;
        const lives = T5_BOSS_HP / Math.max(1, tdo);
        const deaths = Math.max(0, lives - 0.5);
        const relobbies = Math.max(0, deaths / 6 - 0.5);
        const ttw = lives * tof + Math.max(0, deaths - relobbies) * 1.0 + relobbyTimeSec * relobbies;
        const edps = T5_BOSS_HP / Math.max(1, ttw);
        const er = Math.pow(compDps, 0.75) * Math.pow(tdo, 0.25);

        const rankMetric =
          sortBy === "dps"
            ? compDps
            : sortBy === "tdo"
            ? tdo
            : sortBy === "ttw"
            ? -ttw
            : sortBy === "faints"
            ? -lives
            : sortBy === "er"
            ? er
            : edps;

        const isSameType = !untypedHp && f.type === c.type;
        const isTieBreakWin =
          Math.abs(rankMetric - bestMetric) <= 1e-9 && isSameType && !bestSameType;
        if (rankMetric > bestMetric + 1e-9 || isTieBreakWin) {
          bestMetric = rankMetric;
          bestSameType = isSameType;
          const isNeutralUntiedHp =
            selectedType === "all" &&
            isHiddenPowerMove(f) &&
            !untypedHp &&
            !p.types.includes(f.type) &&
            !boostedTypes.includes(f.type) &&
            f.type !== c.type;
          const displayFast = isNeutralUntiedHp ? { ...f, name: "Hidden Power (Any)" } : f;
          bestCombo = {
            pokemon: p,
            bestFast: displayFast,
            bestCharged: c,
            dps: Math.round(compDps * 100) / 100,
            edps: Math.round(edps * 100) / 100,
            tdo: Math.round(tdo * 10) / 10,
            ttw: Math.round(ttw * 10) / 10,
            faints: Math.round(lives * 10) / 10,
            er: Math.round(er * 100) / 100,
            score: Math.round(edps * 100) / 100,
            isPureStab:
              !isUntypedHiddenPower(displayFast) &&
              p.types.includes(displayFast.type) &&
              p.types.includes(c.type),
            isElite:
              (p.eliteFastMoveIds || []).includes(f.id) || (p.eliteChargedMoveIds || []).includes(c.id),
            isSpecial:
              (p.specialMoveIds || []).includes(f.id) ||
              (p.specialMoveIds || []).includes(c.id) ||
              isPlus,
            isPlus,
          };
        }
      }
    }

    if (bestCombo) results.push(bestCombo);
  }

  results.sort((a, b) => {
    if (sortBy === "dps") return b.dps - a.dps;
    if (sortBy === "tdo") return b.tdo - a.tdo;
    if (sortBy === "ttw") return a.ttw - b.ttw;
    if (sortBy === "faints") return a.faints - b.faints;
    if (sortBy === "er") return b.er - a.er;
    if (sortBy === "cp") return b.pokemon.maxCP - a.pokemon.maxCP;
    return b.edps - a.edps;
  });

  const topEdps = results.reduce((max, r) => Math.max(max, r.edps), 0);
  const budgetMon = results.find(
    (r) =>
      !r.pokemon.isShadow &&
      !isMegaOrPrimalPokemon(r.pokemon) &&
      !NON_BUDGET_DEX.has(r.pokemon.pokedexNumber)
  );
  const compareRef =
    compareBaseline === "budget" && budgetMon ? budgetMon.edps : topEdps;

  const fullRanked = results.map((r, idx) => ({
    ...r,
    globalRank: idx + 1,
    pctOfBest: compareRef > 0 ? Math.round((r.edps / compareRef) * 1000) / 10 : 100,
    tier: assignRaidTier(r.edps, topEdps),
  }));
  return q ? fullRanked.filter((r) => matchesPokemonSearch(r.pokemon, q)) : fullRanked;
}

export interface MaxAttackerResult {
  pokemon: Pokemon;
  maxMove: Move;
  fastMove: Move | null;
  movePower: number;
  maxDamage: number;
  tankScore: number;
  tier: RaidTier;
  globalRank: number;
  isGmax: boolean;
}

export function computeMaxBattleAttackers(
  pokemonList: Pokemon[],
  movesMap: Map<string, Move>,
  options: {
    selectedType?: string;
    maxMoveLevel?: 1 | 2 | 3;
    weather?: WeatherCondition | "none";
    includeDynamax?: boolean;
    includeGigantamax?: boolean;
    sortBy?: "damage" | "tank" | "cp";
    searchQuery?: string;
  } = {}
): MaxAttackerResult[] {
  const {
    selectedType = "all",
    maxMoveLevel = 3,
    weather = "none",
    includeDynamax = true,
    includeGigantamax = true,
    sortBy = "damage",
    searchQuery = "",
  } = options;

  const boostedTypes = weather !== "none" ? WEATHER_BOOSTS[weather] || [] : [];
  const q = searchQuery.trim();
  const rawResults: Omit<MaxAttackerResult, "tier" | "globalRank">[] = [];

  for (const p of pokemonList) {
    if (p.pokedexNumber <= 0) continue;
    const isSpecialMaxAttacker =
      !p.isDynamax &&
      !p.isShadow &&
      !p.isMega &&
      (p.id === "zacian-zacian_crowned_sword" ||
        p.id === "zamazenta-zamazenta_crowned_shield" ||
        p.id === "eternatus");

    if (!p.isDynamax && !p.isGigantamax && !isSpecialMaxAttacker) continue;
    if ((p.form || "").toUpperCase().includes("ETERNAMAX")) continue;
    if (p.isGigantamax && !includeGigantamax) continue;
    if (!p.isGigantamax && !includeDynamax) continue;
    if (!p.maxBattleData) continue;

    const candidateMoveIds = Array.from(
      new Set([
        ...(p.maxBattleData.availableMaxMoveIds || []),
        p.maxBattleData.gmaxMoveId,
        p.maxBattleData.maxAttackMoveId,
      ].filter((x): x is string => !!x))
    );

    const fastMoves = Array.from(
      new Set([...(p.fastMoveIds || []), ...(p.eliteFastMoveIds || [])])
    )
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m);

    const atk = (p.baseAttack + 15) * CPM_LEVEL_40;
    const tankScore = Math.round(((p.baseDefense + 15) * (p.baseStamina + 15)) / 100);

    let bestRes: Omit<MaxAttackerResult, "tier" | "globalRank"> | null = null;
    for (const mid of candidateMoveIds) {
      const m = movesMap.get(mid);
      if (!m) continue;
      if (selectedType !== "all" && m.type !== selectedType) continue;

      const power = m.maxPowers?.[maxMoveLevel] ?? m.power;
      if (power <= 0) continue;

      const stab = p.types.includes(m.type) ? 1.2 : 1.0;
      const se = m.type === "normal" ? 1.0 : 1.6;
      const weatherMult = boostedTypes.includes(m.type) ? 1.2 : 1.0;
      const maxDamage = Math.floor((power * atk * stab * se * weatherMult) / (169 * 2)) + 1;

      const matchingFast = fastMoves.find((f) => f.type === m.type) || fastMoves[0] || null;
      if (!bestRes || maxDamage > bestRes.maxDamage) {
        bestRes = {
          pokemon: p,
          maxMove: m,
          fastMove: matchingFast,
          movePower: power,
          maxDamage,
          tankScore,
          isGmax: !!p.isGigantamax || !!m.isGmaxMove,
        };
      }
    }

    if (bestRes) rawResults.push(bestRes);
  }

  rawResults.sort((a, b) => {
    if (sortBy === "tank") return b.tankScore - a.tankScore || b.maxDamage - a.maxDamage;
    if (sortBy === "cp") return b.pokemon.maxCP - a.pokemon.maxCP;
    return b.maxDamage - a.maxDamage || b.tankScore - a.tankScore;
  });

  const topMetric = rawResults.reduce(
    (mx, r) => Math.max(mx, sortBy === "tank" ? r.tankScore : r.maxDamage),
    0
  );
  const fullRanked = rawResults.map((r, idx) => ({
    ...r,
    globalRank: idx + 1,
    tier: assignRaidTier(sortBy === "tank" ? r.tankScore : r.maxDamage, topMetric),
  }));
  return q ? fullRanked.filter((r) => matchesPokemonSearch(r.pokemon, q)) : fullRanked;
}

export interface BossCounterTarget {
  name: string;
  types: PokemonType[];
  tier: number;
  pokedexNumber?: number | null;
  baseDefense?: number;
  baseAttack?: number;
}

export interface BossCounterOptions {
  weather?: WeatherCondition | "none";
  partySize?: 1 | 2 | 3 | 4;
  pokemonLevel?: 30 | 40 | 50 | 51;
  megaLevel?: 1 | 2 | 3 | 4;
  includeShadows?: boolean;
  includeMegas?: boolean;
  allowMixedMoves?: boolean;
  showUnreleased?: boolean;
  relobbyTimeSec?: number;
  searchQuery?: string;
  sortBy?: "edps" | "dps" | "tdo" | "ttw" | "faints" | "er";
}

export interface BossCounterResult {
  pokemon: Pokemon;
  bestFast: Move;
  bestCharged: Move;
  fastEff: number;
  chargedEff: number;
  dps: number;
  edps: number;
  tdo: number;
  ttw: number;
  faints: number;
  er: number;
  estimator: number;
  ppBoost: number;
  pctOfBest: number;
  tier: RaidTier;
  globalRank: number;
  isElite: boolean;
  isSpecial: boolean;
  isPlus: boolean;
}

export function getRaidBossParams(
  tier: number,
  pokedexNumber?: number | null
): { hp: number; timerSec: number; cpm: number } {
  if (tier <= 1) return { hp: 600, timerSec: 180, cpm: 0.5974 };
  if (tier === 2) return { hp: 1800, timerSec: 180, cpm: 0.67 };
  if (tier === 3) return { hp: 3600, timerSec: 180, cpm: 0.73 };
  if (tier === 4) return { hp: 9000, timerSec: 300, cpm: 0.79 };
  if (tier >= 6) {
    const isLegendaryMega = pokedexNumber != null && NON_BUDGET_DEX.has(pokedexNumber);
    return { hp: isLegendaryMega ? 22500 : 9000, timerSec: 300, cpm: 0.79 };
  }
  return { hp: T5_BOSS_HP, timerSec: 300, cpm: 0.79 };
}

export function computeBossCounters(
  pokemonList: Pokemon[],
  movesMap: Map<string, Move>,
  target: BossCounterTarget,
  options: BossCounterOptions = {}
): BossCounterResult[] {
  const {
    weather = "none",
    partySize = 1,
    pokemonLevel = 40,
    megaLevel = 4,
    includeShadows = true,
    includeMegas = true,
    allowMixedMoves = true,
    showUnreleased = false,
    relobbyTimeSec = 10,
    searchQuery = "",
    sortBy = "edps",
  } = options;

  const bossTypes = target.types;
  if (!bossTypes || bossTypes.length === 0) return [];

  const params = getRaidBossParams(target.tier, target.pokedexNumber);
  const bossDef =
    target.baseDefense && target.baseDefense > 0
      ? Math.max(40, (target.baseDefense + 15) * params.cpm)
      : BENCHMARK_BOSS_DEF;
  const bossAtkScale =
    target.baseAttack && target.baseAttack > 0
      ? Math.max(0.55, Math.min(1.6, ((target.baseAttack + 15) * params.cpm) / 193.5))
      : 1.0;

  const cpm = LEVEL_CPMS[pokemonLevel] ?? LEVEL_CPMS[40];
  const boostedTypes = weather !== "none" ? WEATHER_BOOSTS[weather] || [] : [];
  const megaPlusMult = megaLevel === 4 ? 1.3 : megaLevel === 3 ? 1.2 : megaLevel === 2 ? 1.1 : 1.0;
  const q = searchQuery.trim();

  const results: Omit<BossCounterResult, "tier" | "pctOfBest" | "globalRank">[] = [];

  for (const p of pokemonList) {
    if (p.pokedexNumber <= 0) continue;
    if (p.isDynamax || p.isGigantamax) continue;
    if (!includeShadows && p.isShadow) continue;
    if (!includeMegas && isMegaOrPrimalPokemon(p)) continue;
    if (!showUnreleased && (p.releaseStatus === "unreleased" || isUnavailableRaidForm(p))) {
      continue;
    }

    const rawBossFastMoves = Array.from(
      new Set([
        ...(p.fastMoveIds || []),
        ...(p.eliteFastMoveIds || []),
        ...(p.specialMoveIds || []).filter((id) => id.endsWith("_FAST")),
      ])
    )
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => !!m && !m.isMaxMove && m.id !== "TRANSFORM_FAST");
    const fastMoves = expandHiddenPowerFastMoves(rawBossFastMoves, "all");

    const chargedMoves = Array.from(
      new Set([
        ...(p.chargedMoveIds || []),
        ...(p.eliteChargedMoveIds || []),
        ...(p.specialMoveIds || []).filter((id) => !id.endsWith("_FAST")),
      ])
    )
      .map((id) => movesMap.get(id))
      .filter((m): m is Move => {
        if (!m || m.isMaxMove || m.id === "FRUSTRATION" || m.power <= 0) return false;
        if (!p.isMega && isMegaPlusMoveId(m.id)) return false;
        if (!p.isApex && isApexMoveId(m.id)) return false;
        return true;
      });

    if (p.isMega && p.megaData?.plusMove) {
      const pm = p.megaData.plusMove;
      if (!chargedMoves.some((m) => m.id === pm.moveId)) {
        chargedMoves.push({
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

    if (fastMoves.length === 0 || chargedMoves.length === 0) continue;

    const atk = (p.baseAttack + 15) * cpm * (p.isShadow ? 1.2 : 1.0);
    // Exact GameMaster shadowPokemonDefenseBonusMultiplier = 5/6 (~0.8333, -16.7% DEF)
    const def = (p.baseDefense + 15) * cpm * (p.isShadow ? 5 / 6 : 1.0);
    const hp = Math.max(10, Math.floor((p.baseStamina + 15) * cpm));

    const y = (DEFAULT_Y_NUMERATOR * bossAtkScale) / def;
    const inCm = (DEFAULT_CM_NUMERATOR * bossAtkScale) / def;
    const tof = hp / y;

    let bestMetric = -Infinity;
    let bestSameType = false;
    let bestCombo: Omit<BossCounterResult, "tier" | "pctOfBest" | "globalRank"> | null = null;

    for (const f of fastMoves) {
      const tFast = processMoveDuration(f.durationMs);
      const fPower = processMovePower(f.power, f.durationMs, 1.0);
      // Expanded Hidden Power variants only use the 16 valid types (never Normal/Fairy).
      const stabFast = p.types.includes(f.type) ? 1.2 : 1.0;
      const weatherFast = boostedTypes.includes(f.type) ? 1.2 : 1.0;
      const fastEff = getTypeEffectiveness(f.type, bossTypes);
      const fe = Math.max(f.energyDelta, 1);
      const fmEps = fe / tFast;

      for (const c of chargedMoves) {
        if (!allowMixedMoves && f.type !== c.type) continue;

        const tCharged = processMoveDuration(c.durationMs);
        const isPlus = p.isMega && isMegaPlusMoveId(c.id);
        const cPower = processMovePower(c.power, c.durationMs, isPlus ? megaPlusMult : 1.0);
        const stabCharged = p.types.includes(c.type) ? 1.2 : 1.0;
        const weatherCharged = boostedTypes.includes(c.type) ? 1.2 : 1.0;
        const chargedEff = getTypeEffectiveness(c.type, bossTypes);

        const fDmg = 0.5 * fPower * (atk / bossDef) * stabFast * fastEff * weatherFast + 0.5;
        const cDmg = 0.5 * cPower * (atk / bossDef) * stabCharged * chargedEff * weatherCharged + 0.5;

        const fDps = fDmg / tFast;
        const ce = Math.max(Math.abs(c.energyDelta), 33);
        const cDps = cDmg / tCharged;

        const x = 0.5 * ce + 0.5 * fe + 0.5 * inCm;
        const fToCRatio =
          (tof * ce + tCharged * (x - 0.5 * hp)) /
          Math.max(1, tof * fe - tCharged * (x - 0.5 * hp));
        const ppBoost = getPartyBoost(fToCRatio, partySize);
        const cDpsAdj = cDps * (1 + ppBoost);

        let cmEps = ce / tCharged;
        if (Math.round(c.energyDelta) === -100) {
          cmEps = (ce + 0.5 * fe) / tCharged;
        }

        const dps0 = (fDps * cmEps + cDpsAdj * fmEps) / (cmEps + fmEps);
        const compDps = Math.max(
          fDps,
          dps0 + ((cDpsAdj - fDps) / (cmEps + fmEps)) * (0.5 - x / hp) * y
        );

        const tdo = compDps * tof;
        const lives = params.hp / Math.max(1, tdo);
        const deaths = Math.max(0, lives - 0.5);
        const relobbies = Math.max(0, deaths / 6 - 0.5);
        const ttw = lives * tof + Math.max(0, deaths - relobbies) * 1.0 + relobbyTimeSec * relobbies;
        const edps = params.hp / Math.max(1, ttw);
        const er = Math.pow(compDps, 0.75) * Math.pow(tdo, 0.25);

        const rankMetric =
          sortBy === "dps"
            ? compDps
            : sortBy === "tdo"
            ? tdo
            : sortBy === "ttw"
            ? -ttw
            : sortBy === "faints"
            ? -lives
            : sortBy === "er"
            ? er
            : edps;

        const isSameType = f.type === c.type;
        const isTieBreakWin =
          Math.abs(rankMetric - bestMetric) <= 1e-9 && isSameType && !bestSameType;
        if (rankMetric > bestMetric + 1e-9 || isTieBreakWin) {
          bestMetric = rankMetric;
          bestSameType = isSameType;
          const isNeutralUntiedHp =
            isHiddenPowerMove(f) &&
            !p.types.includes(f.type) &&
            !boostedTypes.includes(f.type) &&
            f.type !== c.type &&
            Math.abs(fastEff - 1.0) < 1e-6;
          const displayFast = isNeutralUntiedHp ? { ...f, name: "Hidden Power (Any)" } : f;
          bestCombo = {
            pokemon: p,
            bestFast: displayFast,
            bestCharged: c,
            fastEff,
            chargedEff,
            dps: Math.round(compDps * 100) / 100,
            edps: Math.round(edps * 100) / 100,
            tdo: Math.round(tdo * 10) / 10,
            ttw: Math.round(ttw * 10) / 10,
            faints: Math.round(lives * 10) / 10,
            er: Math.round(er * 100) / 100,
            estimator: Math.round((ttw / params.timerSec) * 100) / 100,
            ppBoost: Math.round(ppBoost * 1000) / 1000,
            isElite:
              (p.eliteFastMoveIds || []).includes(f.id) || (p.eliteChargedMoveIds || []).includes(c.id),
            isSpecial:
              (p.specialMoveIds || []).includes(f.id) ||
              (p.specialMoveIds || []).includes(c.id) ||
              isPlus,
            isPlus,
          };
        }
      }
    }

    if (bestCombo) results.push(bestCombo);
  }

  results.sort((a, b) => {
    if (sortBy === "dps") return b.dps - a.dps;
    if (sortBy === "tdo") return b.tdo - a.tdo;
    if (sortBy === "ttw") return a.ttw - b.ttw;
    if (sortBy === "faints") return a.faints - b.faints;
    if (sortBy === "er") return b.er - a.er;
    return b.edps - a.edps;
  });

  const topEdps = results.reduce((max, r) => Math.max(max, r.edps), 0);
  const fullRanked = results.map((r, idx) => ({
    ...r,
    globalRank: idx + 1,
    pctOfBest: topEdps > 0 ? Math.round((r.edps / topEdps) * 1000) / 10 : 100,
    tier: assignRaidTier(r.edps, topEdps),
  }));
  return q ? fullRanked.filter((r) => matchesPokemonSearch(r.pokemon, q)) : fullRanked;
}
