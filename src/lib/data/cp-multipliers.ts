export const CP_MULTIPLIERS: Record<number, number> = {
  1: 0.094,
  1.5: 0.135137432,
  2: 0.16639787,
  2.5: 0.192650915,
  3: 0.21573247,
  3.5: 0.236572655,
  4: 0.25572005,
  4.5: 0.273530379,
  5: 0.29024988,
  5.5: 0.30605738,
  6: 0.3210876,
  6.5: 0.335445035,
  7: 0.34921268,
  7.5: 0.362457757,
  8: 0.3752356,
  8.5: 0.387592419,
  9: 0.39956728,
  9.5: 0.411193544,
  10: 0.4225,
  10.5: 0.432926409,
  11: 0.44310755,
  11.5: 0.453059963,
  12: 0.4627984,
  12.5: 0.472336083,
  13: 0.48168495,
  13.5: 0.490855809,
  14: 0.49985844,
  14.5: 0.508701759,
  15: 0.51739395,
  15.5: 0.525942496,
  16: 0.5343543,
  16.5: 0.542635751,
  17: 0.5507927,
  17.5: 0.558830592,
  18: 0.5667545,
  18.5: 0.574569135,
  19: 0.5822789,
  19.5: 0.589887903,
  20: 0.5974,
  20.5: 0.60482366,
  21: 0.6121573,
  21.5: 0.619404105,
  22: 0.6265671,
  22.5: 0.633649167,
  23: 0.64065295,
  23.5: 0.647580959,
  24: 0.65443563,
  24.5: 0.661219261,
  25: 0.667934,
  25.5: 0.674581889,
  26: 0.6811649,
  26.5: 0.687684894,
  27: 0.69414365,
  27.5: 0.700542889,
  28: 0.7068842,
  28.5: 0.713169102,
  29: 0.7193991,
  29.5: 0.725575618,
  30: 0.7317,
  30.5: 0.734741017,
  31: 0.7377695,
  31.5: 0.74078558,
  32: 0.74378943,
  32.5: 0.746781204,
  33: 0.74976104,
  33.5: 0.752729099,
  34: 0.7556855,
  34.5: 0.758630364,
  35: 0.76156384,
  35.5: 0.764486069,
  36: 0.76739717,
  36.5: 0.770297274,
  37: 0.7731865,
  37.5: 0.776064943,
  38: 0.77893275,
  38.5: 0.781790078,
  39: 0.784637,
  39.5: 0.787473591,
  40: 0.7903,
  40.5: 0.792803942,
  41: 0.7953,
  41.5: 0.797803917,
  42: 0.8003,
  42.5: 0.802803893,
  43: 0.8053,
  43.5: 0.807803869,
  44: 0.8103,
  44.5: 0.812803845,
  45: 0.8153,
  45.5: 0.817803821,
  46: 0.8203,
  46.5: 0.822803798,
  47: 0.8253,
  47.5: 0.827803775,
  48: 0.8303,
  48.5: 0.832803752,
  49: 0.8353,
  49.5: 0.83780373,
  50: 0.8403,
  50.5: 0.842803708,
  51: 0.8453,
  51.5: 0.847803686,
  52: 0.8503,
  52.5: 0.852803664,
  53: 0.8553,
  53.5: 0.857803643,
  54: 0.8603,
  54.5: 0.862803622,
  55: 0.8653,
};

export function getCPM(level: number): number {
  const rounded = Math.round(level * 2) / 2;
  return CP_MULTIPLIERS[rounded] ?? CP_MULTIPLIERS[51] ?? CP_MULTIPLIERS[50];
}

export function getAllLevels(): number[] {
  const levels: number[] = [];
  for (let l = 1; l <= 51; l += 0.5) {
    levels.push(l);
  }
  return levels;
}

export function getCP(
  baseAttack: number,
  baseDefense: number,
  baseStamina: number,
  ivAttack: number,
  ivDefense: number,
  ivStamina: number,
  level: number
): number {
  const cpm = getCPM(level);
  const attack = baseAttack + ivAttack;
  const defense = baseDefense + ivDefense;
  const stamina = baseStamina + ivStamina;
  const cp = Math.floor((attack * Math.sqrt(defense) * Math.sqrt(stamina) * cpm * cpm) / 10);
  return Math.max(10, cp);
}

export function getHP(
  baseStamina: number,
  ivStamina: number,
  level: number
): number {
  const cpm = getCPM(level);
  const stamina = baseStamina + ivStamina;
  const hp = Math.floor(stamina * cpm);
  return Math.max(10, hp);
}

export function getMaxCP(baseAttack: number, baseDefense: number, baseStamina: number): number {
  return getCP(baseAttack, baseDefense, baseStamina, 15, 15, 15, 50);
}

export const STARDUST_COSTS: Record<number, number> = {
  1: 200, 1.5: 200, 2: 200, 2.5: 200, 3: 400, 3.5: 400, 4: 400, 4.5: 400,
  5: 600, 5.5: 600, 6: 600, 6.5: 600, 7: 800, 7.5: 800, 8: 800, 8.5: 800,
  9: 1000, 9.5: 1000, 10: 1000, 10.5: 1000, 11: 1300, 11.5: 1300, 12: 1300, 12.5: 1300,
  13: 1600, 13.5: 1600, 14: 1600, 14.5: 1600, 15: 1900, 15.5: 1900, 16: 1900, 16.5: 1900,
  17: 2200, 17.5: 2200, 18: 2200, 18.5: 2200, 19: 2500, 19.5: 2500, 20: 2500, 20.5: 2500,
  21: 3000, 21.5: 3000, 22: 3000, 22.5: 3000, 23: 3500, 23.5: 3500, 24: 3500, 24.5: 3500,
  25: 4000, 25.5: 4000, 26: 4000, 26.5: 4000, 27: 4500, 27.5: 4500, 28: 4500, 28.5: 4500,
  29: 5000, 29.5: 5000, 30: 5000, 30.5: 5000, 31: 6000, 31.5: 6000, 32: 6000, 32.5: 6000,
  33: 7000, 33.5: 7000, 34: 7000, 34.5: 7000, 35: 8000, 35.5: 8000, 36: 8000, 36.5: 8000,
  37: 9000, 37.5: 9000, 38: 9000, 38.5: 9000, 39: 10000, 39.5: 10000, 40: 10000, 40.5: 10000,
  41: 10000, 41.5: 10000, 42: 10000, 42.5: 10000, 43: 10000, 43.5: 10000, 44: 10000, 44.5: 10000,
  45: 10000, 45.5: 10000, 46: 10000, 46.5: 10000, 47: 10000, 47.5: 10000, 48: 10000, 48.5: 10000,
  49: 10000, 49.5: 10000, 50: 10000,
};

export type PowerUpVariant = "normal" | "shadow" | "purified" | "lucky" | "purified_lucky";

/**
 * Official GameMaster power-up Stardust multipliers:
 *  - shadowStardustMultiplier: 1.2
 *  - purifiedStardustMultiplier: 0.9
 *  - Lucky trade discount: 0.5 (stacks with Purified: 0.9 × 0.5 = 0.45)
 */
export const POWER_UP_VARIANTS: Array<{ id: PowerUpVariant; label: string; multiplier: number }> = [
  { id: "normal", label: "Normal (1.0×)", multiplier: 1.0 },
  { id: "shadow", label: "Shadow (1.2×)", multiplier: 1.2 },
  { id: "purified", label: "Purified (0.9×)", multiplier: 0.9 },
  { id: "lucky", label: "Lucky (0.5×)", multiplier: 0.5 },
  { id: "purified_lucky", label: "Purified Lucky (0.45×)", multiplier: 0.45 },
];

export function getStardustCost(level: number): number {
  const rounded = Math.round(level * 2) / 2;
  return STARDUST_COSTS[rounded] ?? 10000;
}

export function getStardustCostForVariant(level: number, variant: PowerUpVariant = "normal"): number {
  const base = getStardustCost(level);
  const mult = POWER_UP_VARIANTS.find((v) => v.id === variant)?.multiplier ?? 1.0;
  return Math.round(base * mult);
}

export function getCandyCost(level: number): number {
  if (level <= 1.5) return 1;
  if (level <= 3.5) return 1;
  if (level <= 5.5) return 1;
  if (level <= 7.5) return 1;
  if (level <= 9.5) return 1;
  if (level <= 11.5) return 1;
  if (level <= 13.5) return 1;
  if (level <= 15.5) return 1;
  if (level <= 17.5) return 1;
  if (level <= 19.5) return 2;
  if (level <= 21.5) return 2;
  if (level <= 23.5) return 2;
  if (level <= 25.5) return 2;
  if (level <= 27.5) return 2;
  if (level <= 29.5) return 2;
  if (level <= 31.5) return 3;
  if (level <= 33.5) return 3;
  if (level <= 35.5) return 3;
  if (level <= 37.5) return 3;
  if (level <= 39.5) return 4;
  return 4;
}