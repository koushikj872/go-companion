import { PokemonType, ALL_TYPES } from "./game";
import { POGO_TYPE_CHART } from "@/lib/data/raid-tiering";

export type TypeEffectiveness = Record<PokemonType, Record<PokemonType, number>>;

/**
 * Complete 18×18 Pokémon GO type effectiveness chart derived directly from
 * `POGO_TYPE_CHART` in `@/lib/data/raid-tiering` (single source of truth):
 *  - Super effective: 1.6× (double: 2.56×)
 *  - Not very effective: 0.625×
 *  - Main-series immunity in GO: 0.390625× (double resist)
 */
export const TYPE_CHART: TypeEffectiveness = ALL_TYPES.reduce((acc, atk) => {
  const row: Record<string, number> = {};
  const sparse = POGO_TYPE_CHART[atk] || {};
  for (const def of ALL_TYPES) {
    row[def] = sparse[def] ?? 1;
  }
  acc[atk] = row as Record<PokemonType, number>;
  return acc;
}, {} as TypeEffectiveness);

export function roundMultiplier(mult: number): number {
  return Math.round(mult * 1000000) / 1000000;
}

export function formatMultiplier(mult: number): string {
  const r = roundMultiplier(mult);
  if (r === 1) return "1×";
  if (r === 2.56) return "2.56×";
  if (r === 1.6) return "1.6×";
  if (r === 0.625) return "0.625×";
  if (r <= 0.25) return "0.24×";
  if (Math.abs(r - 0.390625) < 0.001) return "0.39×";
  return `${Number(r.toFixed(2))}×`;
}

export function getEffectiveness(attacker: PokemonType, defender: PokemonType): number {
  return TYPE_CHART[attacker][defender];
}

export function getDualTypeEffectiveness(
  attacker: PokemonType,
  defenderTypes: PokemonType[]
): number {
  if (defenderTypes.length === 0) return 1;
  if (defenderTypes.length === 1) return getEffectiveness(attacker, defenderTypes[0]);
  return roundMultiplier(
    getEffectiveness(attacker, defenderTypes[0]) * getEffectiveness(attacker, defenderTypes[1])
  );
}

export function getDefensiveChart(defenderType: PokemonType): Record<PokemonType, number> {
  const chart: Record<string, number> = {};
  for (const attackerType of ALL_TYPES) {
    chart[attackerType] = TYPE_CHART[attackerType][defenderType];
  }
  return chart as Record<PokemonType, number>;
}

export function getDualTypeDefensiveChart(defenderTypes: PokemonType[]): Record<PokemonType, number> {
  const chart: Record<string, number> = {};
  for (const attackerType of ALL_TYPES) {
    chart[attackerType] = getDualTypeEffectiveness(attackerType, defenderTypes);
  }
  return chart as Record<PokemonType, number>;
}

export function getTypeMatchupDescription(multiplier: number): { label: string; color: string } {
  const m = roundMultiplier(multiplier);
  if (m >= 2.5) return { label: "Double Super Effective", color: "text-red-500" };
  if (m > 1) return { label: "Super Effective", color: "text-orange-400" };
  if (m < 0.3) return { label: "Triple Resisted", color: "text-cyan-300" };
  if (m < 0.5) return { label: "Double Resisted (Immunity)", color: "text-cyan-400" };
  if (m < 1) return { label: "Not Very Effective", color: "text-emerald-400" };
  return { label: "Normal", color: "text-gray-400" };
}

export function getAllMatchups(defenderTypes: PokemonType[]): Array<{ type: PokemonType; multiplier: number }> {
  return ALL_TYPES.map((type) => ({
    type,
    multiplier: getDualTypeEffectiveness(type, defenderTypes),
  })).sort((a, b) => b.multiplier - a.multiplier);
}
