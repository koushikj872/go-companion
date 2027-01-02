import { Move, Pokemon } from "./types";
import { MovePoolEntry } from "./live";
import { computeRaidAttackers, RaidTier } from "./raid-tiering";
import { PokemonType } from "@/lib/types/game";

export interface MoveImpactPrediction {
  key: string;
  pokemonId: string;
  pokemonName: string;
  pokedexNumber: number;
  spriteUrl: string | null;
  releaseStatus: Pokemon["releaseStatus"];
  releaseDate?: string;
  moveId: string;
  moveName: string;
  moveType: "fast" | "charged";
  element: PokemonType;
  isPlusMove: boolean;
  isPendingInGameData: boolean;
  beforeFast: string;
  beforeCharged: string;
  beforeRank: number | null;
  beforeTier: RaidTier | null;
  beforeEdps: number;
  afterRank: number;
  afterTier: RaidTier;
  afterEdps: number;
  deltaEdps: number;
  deltaPct: number;
  latestDate: string | null;
}

/**
 * Predict raid ranking impact (Before -> After) for UNIQUE confirmed new moves:
 * - Scans `movePoolEntries` with confirmed recipients and valid PvE stats.
 * - Deduplicates per `(pokemonId, moveName)`.
 * - Skips any Pokémon where the move provides no improvement over its existing best
 *   moveset (unless the move is newly confirmed and not yet active in `pokemon.json`).
 * - Always uses the released-only Type Affinity boss pool so existing rankings never shift.
 */
export function computeMoveImpactPredictions(
  pokemonList: Pokemon[],
  movesList: Move[],
  movePoolEntries: MovePoolEntry[],
  limit = 18
): MoveImpactPrediction[] {
  if (!pokemonList.length || !movesList.length || !movePoolEntries.length) return [];

  const pokemonById = new Map(pokemonList.map((p) => [p.id, p]));
  const movesById = new Map(movesList.map((m) => [m.id, m]));
  const movesByNorm = new Map(
    movesList.map((m) => [
      m.name.toLowerCase().replace(/[^a-z0-9+]/g, ""),
      m,
    ])
  );

  // Cache baseline rankings per element (computed once against the released affinity pool)
  const baselineByElement = new Map<string, ReturnType<typeof computeRaidAttackers>>();
  const getBaseline = (element: string, includeUnreleased: boolean) => {
    const k = `${element}:${includeUnreleased ? 1 : 0}`;
    if (!baselineByElement.has(k)) {
      baselineByElement.set(
        k,
        computeRaidAttackers(pokemonList, movesById, {
          selectedType: element,
          pokemonLevel: 40,
          megaLevel: 4,
          includeShadows: true,
          includeMegas: true,
          showUnreleased: includeUnreleased,
          affinityPokemonPool: pokemonList,
          typeAffinity: true,
        })
      );
    }
    return baselineByElement.get(k)!;
  };

  const seenPairs = new Set<string>();
  const predictions: MoveImpactPrediction[] = [];

  // Only inspect confirmed new moves, Plus Moves, and learnset additions (not pure stat-only rebalances of legacy moves)
  const candidateEntries = movePoolEntries.filter(
    (e) =>
      e.confirmedRecipients.length > 0 &&
      e.pve &&
      e.pve.power !== null &&
      e.pve.durationMs !== null &&
      e.pve.durationMs > 0 &&
      (e.isPlusMove || e.isNewMove || e.hasLearnChanges)
  );

  for (const entry of candidateEntries) {
    const normMove = entry.moveName.toLowerCase().replace(/[^a-z0-9+]/g, "");
    const existingMove = movesById.get(entry.id) || movesByNorm.get(normMove) || null;
    const moveId = existingMove?.id || `PREVIEW_${entry.id}`;
    const moveObj: Move = existingMove || {
      id: moveId,
      name: entry.moveName,
      type: entry.element as PokemonType,
      power: entry.pve!.power!,
      energyDelta: entry.pve!.energyDelta ?? (entry.moveType === "fast" ? 8 : -50),
      durationMs: entry.pve!.durationMs!,
      damageWindowStartMs: 0,
      damageWindowEndMs: entry.pve!.durationMs!,
      moveType: entry.moveType,
      isElite: false,
      isLegacy: false,
      isSpecial: entry.isPlusMove,
    };

    const tempMovesMap = new Map(movesById);
    tempMovesMap.set(moveId, moveObj);

    for (const rec of entry.confirmedRecipients) {
      if (rec.status === "removed") continue;
      const p = pokemonById.get(rec.pokemonId);
      if (!p || p.isDynamax || p.isGigantamax) continue;
      // Skip shadow duplicates when base Pokémon already represents the unique move impact unless base lacks it
      const pairKey = `${p.id}::${normMove}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const allKnownIds = new Set([
        ...(p.fastMoveIds || []),
        ...(p.chargedMoveIds || []),
        ...(p.eliteFastMoveIds || []),
        ...(p.eliteChargedMoveIds || []),
        ...(p.specialMoveIds || []),
      ]);
      const alreadyInPokemonJson = allKnownIds.has(moveId);
      const isPendingInGameData = !alreadyInPokemonJson;
      const includeUnrel = p.releaseStatus === "unreleased";

      // Build Pokémon WITHOUT the move ("before") and WITH the move ("after")
      const strip = (arr?: string[]) => (arr || []).filter((id) => id !== moveId);
      const pokeWithout: Pokemon = {
        ...p,
        fastMoveIds: strip(p.fastMoveIds),
        chargedMoveIds: strip(p.chargedMoveIds),
        eliteFastMoveIds: strip(p.eliteFastMoveIds),
        eliteChargedMoveIds: strip(p.eliteChargedMoveIds),
        specialMoveIds: strip(p.specialMoveIds),
        megaData:
          p.megaData?.plusMove?.moveId === moveId
            ? { ...p.megaData, plusMove: undefined }
            : p.megaData,
      };
      const pokeWith: Pokemon = alreadyInPokemonJson
        ? p
        : {
            ...p,
            fastMoveIds:
              entry.moveType === "fast" ? [...(p.fastMoveIds || []), moveId] : p.fastMoveIds,
            chargedMoveIds:
              entry.moveType === "charged"
                ? [...(p.chargedMoveIds || []), moveId]
                : p.chargedMoveIds,
            specialMoveIds: entry.isPlusMove
              ? [...(p.specialMoveIds || []), moveId]
              : p.specialMoveIds,
          };

      const baseRankList = getBaseline(entry.element, includeUnrel);

      // Evaluate single Pokémon "before" and "after" against the fixed full benchmark leaderboard
      const beforeRes = computeRaidAttackers([pokeWithout], tempMovesMap, {
        selectedType: entry.element,
        pokemonLevel: 40,
        megaLevel: 4,
        includeShadows: true,
        includeMegas: true,
        showUnreleased: includeUnrel,
        affinityPokemonPool: pokemonList,
        typeAffinity: true,
      })[0];

      const afterRes = computeRaidAttackers([pokeWith], tempMovesMap, {
        selectedType: entry.element,
        pokemonLevel: 40,
        megaLevel: 4,
        includeShadows: true,
        includeMegas: true,
        showUnreleased: includeUnrel,
        affinityPokemonPool: pokemonList,
        typeAffinity: true,
      })[0];

      if (!afterRes || !beforeRes) continue;

      const deltaEdps = Math.round((afterRes.edps - beforeRes.edps) * 100) / 100;
      const deltaPct =
        beforeRes.edps > 0 ? Math.round(((afterRes.edps - beforeRes.edps) / beforeRes.edps) * 1000) / 10 : 0;

      // Only show unique meaningful upgrades (skip moves that don't improve best moveset unless pending/unmerged)
      if (!isPendingInGameData && deltaEdps <= 0.05) continue;

      // Compute exact leaderboard rank placement for before/after against the fixed benchmark list
      const others = baseRankList.filter((r) => r.pokemon.id !== p.id);
      const beforeRank = others.filter((r) => r.edps > beforeRes.edps).length + 1;
      const afterRank = others.filter((r) => r.edps > afterRes.edps).length + 1;
      const topEdps = Math.max(others[0]?.edps ?? 0, afterRes.edps);
      const assign = (edps: number): RaidTier => {
        const ratio = topEdps > 0 ? edps / topEdps : 0;
        if (ratio >= 0.93) return "SS";
        if (ratio >= 0.85) return "S";
        if (ratio >= 0.77) return "A+";
        if (ratio >= 0.69) return "A";
        if (ratio >= 0.6) return "B+";
        if (ratio >= 0.5) return "B";
        return "C";
      };

      predictions.push({
        key: pairKey,
        pokemonId: p.id,
        pokemonName: p.name,
        pokedexNumber: p.pokedexNumber,
        spriteUrl: p.customSpriteUrl || null,
        releaseStatus: p.releaseStatus,
        releaseDate: p.releaseDate,
        moveId,
        moveName: entry.moveName,
        moveType: entry.moveType,
        element: entry.element as PokemonType,
        isPlusMove: entry.isPlusMove,
        isPendingInGameData,
        beforeFast: beforeRes.bestFast.name,
        beforeCharged: beforeRes.bestCharged.name,
        beforeRank,
        beforeTier: assign(beforeRes.edps),
        beforeEdps: beforeRes.edps,
        afterRank,
        afterTier: assign(afterRes.edps),
        afterEdps: afterRes.edps,
        deltaEdps,
        deltaPct,
        latestDate: entry.latestDate || null,
      });
    }
  }

  predictions.sort(
    (a, b) =>
      Number(b.isPendingInGameData) - Number(a.isPendingInGameData) ||
      b.deltaPct - a.deltaPct ||
      b.afterEdps - a.afterEdps
  );

  return predictions.slice(0, limit);
}
