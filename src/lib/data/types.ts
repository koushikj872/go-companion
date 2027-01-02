import { PokemonType, WeatherCondition } from "@/lib/types/game";

export interface RawGameMasterEntry {
  templateId: string;
  data: Record<string, unknown>;
}

export interface PokemonSettings {
  pokemonId: string;
  type: string;
  type2?: string;
  stats: {
    baseStamina: number;
    baseAttack: number;
    baseDefense: number;
  };
  quickMoves: string[];
  cinematicMoves: string[];
  eliteQuickMoves?: string[];
  eliteCinematicMoves?: string[];
  evolutionIds?: string[];
  evolutionPips?: number;
  pokedexHeightM?: number;
  pokedexWeightKg?: number;
  familyId: string;
  candyToEvolve?: number;
  kmBuddyDistance?: number;
  modelHeight?: number;
  thirdMove?: {
    stardustToUnlock: number;
    candyToUnlock: number;
  };
  shadow?: {
    purificationStardustNeeded: number;
    purificationCandyNeeded: number;
    purifiedChargeMove: string;
    shadowChargeMove: string;
  };
  form?: string;
}

export interface MoveSettings {
  movementId: string;
  pokemonType: string;
  power: number;
  durationMs: number;
  damageWindowStartMs: number;
  damageWindowEndMs: number;
  energyDelta: number;
  accuracyChance: number;
  staminaLossScalar: number;
  trainerLevelMin: number;
  trainerLevelMax: number;
  animationId: number;
  vfxName: string;
}

export interface Pokemon {
  id: string;
  pokedexNumber: number;
  name: string;
  baseName?: string;
  form: string;
  generation: number;
  types: PokemonType[];
  baseAttack: number;
  baseDefense: number;
  baseStamina: number;
  height: number;
  weight: number;
  buddyDistanceKm: number;
  candyToEvolve?: number;
  evolutionIds: number[];
  familyId: string;
  shinyAvailable: boolean;
  fastMoveIds: string[];
  chargedMoveIds: string[];
  eliteFastMoveIds: string[];
  eliteChargedMoveIds: string[];
  releaseStatus: "released" | "unreleased" | "upcoming" | "unknown";
  releaseDate?: string;
  isShadowEligible: boolean;
  isMegaEligible: boolean;
  isDynamaxEligible: boolean;
  isShadow: boolean;
  isMega: boolean;
  isDynamax: boolean;
  isGigantamax?: boolean;
  isGigantamaxEligible?: boolean;
  isApex?: boolean;
  hideFromPokedex?: boolean;
  maxBattleData?: {
    maxAttackMoveId: string;
    maxAttackType: PokemonType;
    gmaxMoveId?: string;
    gmaxMoveName?: string;
    gmaxMoveType?: PokemonType;
    gmaxMovePower?: { 1: number; 2: number; 3: number };
    maxMovePower?: { 1: number; 2: number; 3: number };
    availableMaxMoveIds: string[];
  };
  maxCP: number;
  maxCPLevel51?: number;
  customSpriteUrl: string | null;
  specialMoveIds?: string[];
  moveAcquisition: {
    fastMoves?: Record<string, { method: string; event?: string; condition?: string; notes?: string }>;
    chargedMoves?: Record<string, { method: string; event?: string; condition?: string; notes?: string }>;
    legacyMoves?: string[];
    eventOnlyMoves?: string[];
  } | null;
  typeMatchups?: {
    weaknesses: Array<{ type: PokemonType; multiplier: number }>;
    resistances: Array<{ type: PokemonType; multiplier: number }>;
    immunities: PokemonType[];
    defensiveScore: number;
  };
  megaData?: MegaEvolutionData;
}

export interface MegaLevelPerk {
  level: number;
  name: string;
  evosRequired: number;
  megaEnergyToUnlock?: number;
  cooldownDays: number;
  bypassEnergyCost: number;
  catchCandyBonus: number;
  catchXpBonus: number;
  xlCandyChanceBonus: number;
  attackBoostSameType: number;
  attackBoostOtherType: number;
  cpBoostAdditionalLevel?: number;
  plusMoveMultiplier: number;
}

export interface MegaPlusMove {
  moveId: string;
  name: string;
  type: PokemonType;
  basePower: number;
  combatPower: number;
  energyDelta: number;
  durationMs: number;
  damageWindowStartMs: number;
  damageWindowEndMs: number;
  baseMoveName: string;
  baseMovePower: number;
  adventureEffect?: string;
  raidEffect?: string;
  powersByLevel: {
    1: number;
    2: number;
    3: number;
    4: number;
  };
}

export interface MegaEvolutionData {
  hasSuperMax: boolean;
  maxMegaLevel: number;
  levels: MegaLevelPerk[];
  plusMove?: MegaPlusMove;
}

/**
 * Slimmed-down representation of a Pokémon form.
 *
 * The detail page embeds every form of a species into the client component
 * payload. Passing the full `Pokemon` objects would add ~20 KB to each of the
 * ~2,000 prerendered pages, so only the fields actually used by the form
 * switcher / Mega viewer are included here.
 */
export interface PokemonFormSummary {
  id: string;
  name: string;
  form: string;
  isMega: boolean;
  isShadow: boolean;
  isDynamax: boolean;
  isGigantamax: boolean;
  baseAttack: number;
  baseDefense: number;
  baseStamina: number;
  megaData?: MegaEvolutionData;
}

export interface Move {
  id: string;
  name: string;
  type: PokemonType;
  power: number;
  energyDelta: number;
  durationMs: number;
  damageWindowStartMs: number;
  damageWindowEndMs: number;
  moveType: "fast" | "charged";
  isElite: boolean;
  isLegacy: boolean;
  isSpecial: boolean;
  isMaxMove?: boolean;
  isGmaxMove?: boolean;
  maxPowers?: { 1: number; 2: number; 3: number };
  specialCondition?: {
    badge: string;
    condition: string;
    isAdventureEffect: boolean;
  };
}

export interface TypeEffectivenessEntry {
  attacker: PokemonType;
  defender: PokemonType;
  multiplier: number;
}

export interface WeatherBoostEntry {
  weather: WeatherCondition;
  boostedTypes: PokemonType[];
  catchMultiplier: number;
  cpMultiplier: number;
}

/**
 * Live raid boss data from LeekDuck (leak-duck scraper).
 * Updated hourly by the source scraper; baked into static build daily.
 */
export interface RaidBoss {
  id: string;
  name: string;
  tier: 1 | 3 | 5 | 6 | 7; // 6 = Mega, 7 = Primal (LeekDuck tier numbering)
  types: PokemonType[];
  cpMin: number;
  cpMax: number;
  cpMinWeatherBoosted?: number;
  cpMaxWeatherBoosted?: number;
  shiny: boolean;
  canBeShiny: boolean;
  moveIds: string[];
  asset_url?: string;
  isEventExclusive: boolean;
  isNewArrival: boolean;
}

/**
 * Live event data from LeekDuck.
 */
export interface Event {
  id: string;
  name: string;
  heading: string;
  link: string;
  startDate: string;
  endDate?: string;
  eventType: string;
  bonuses?: string[];
  image?: string;
}

/**
 * Live egg hatch data from LeekDuck.
 */
export interface Egg {
  id: string;
  name: string;
  tier: 2 | 5 | 7 | 10 | 12; // km distance
  types: PokemonType[];
  cpMin: number;
  cpMax: number;
  shiny: boolean;
  canBeShiny: boolean;
  isEventExclusive: boolean;
  isNewArrival: boolean;
  eggGroup: "normal" | "friendship" | "event";
  asset_url?: string;
}