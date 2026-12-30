/**
 * Merges live move additions, PvE/PvP stat rebalances, Mega Plus (+) moves, and learnset
 * updates from Pokémon GameInfo (`src/data/gameinfo-move-changes.json`) and PvPoke
 * (`src/data/GAME_MASTER_PVPOKE.json`) into the Game Master dataset in generate-data.mjs.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_CUTOFF = "2026-09-01";
const LEGENDARY_MEGA_DEX = new Set([150, 380, 381, 382, 383, 384, 719]);

const PVPOKE_MOVE_ALIASES = {
  FUTURE_SIGHT: "FUTURESIGHT",
  PYRO_BALL: "PYROBALL",
  TECHNO_BLAST_DOUSE: "TECHNO_BLAST_WATER",
};

const SKIP_PVPOKE_MOVES = new Set([
  "GULP_MISSILE_ARROKUDA",
  "GULP_MISSILE_PIKACHU",
  "AEGISLASH_CHARGE_AIR_SLASH",
  "AEGISLASH_CHARGE_PSYCHO_CUT",
]);

export function normalizeMoveKey(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9+]/g, "");
}

export function formatPlusDisplayName(rawName) {
  const clean = String(rawName || "").trim();
  if (!clean) return "";
  if (clean.endsWith("+")) {
    return clean.replace(/\s*\+\s*$/, " +");
  }
  return clean;
}

export function toCanonicalMoveId(moveName, isFast = false) {
  const trimmed = String(moveName || "").trim();
  const isPlus = trimmed.endsWith("+");
  const core = trimmed
    .replace(/\s*\+\s*$/, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  if (isPlus) return `${core}_PLUS`;
  return isFast && !core.endsWith("_FAST") ? `${core}_FAST` : core;
}

export function loadLiveMoveSources(rootDir = process.cwd()) {
  const giPath = join(rootDir, "src", "data", "gameinfo-move-changes.json");
  const pvPath = join(rootDir, "src", "data", "GAME_MASTER_PVPOKE.json");

  let gameInfo = null;
  if (existsSync(giPath)) {
    try {
      gameInfo = JSON.parse(readFileSync(giPath, "utf8"));
    } catch {
      gameInfo = null;
    }
  }

  let pvpoke = null;
  if (existsSync(pvPath)) {
    try {
      pvpoke = JSON.parse(readFileSync(pvPath, "utf8"));
    } catch {
      pvpoke = null;
    }
  }

  const pvMovesByKey = new Map();
  if (Array.isArray(pvpoke?.moves)) {
    for (const mv of pvpoke.moves) {
      pvMovesByKey.set(normalizeMoveKey(mv.moveId), mv);
      pvMovesByKey.set(normalizeMoveKey(mv.name), mv);
    }
  }

  return { gameInfo, pvpoke, pvMovesByKey };
}

function getChronologicalChanges(gameInfo, cutoffDate) {
  const changes = Array.isArray(gameInfo?.changes) ? gameInfo.changes : [];
  return changes
    .map((ch, idx) => ({ ch, idx }))
    .filter(({ ch }) => ch && typeof ch.datetime === "string" && ch.datetime >= cutoffDate)
    .sort((a, b) => {
      if (a.ch.datetime !== b.ch.datetime) {
        return a.ch.datetime.localeCompare(b.ch.datetime);
      }
      // GameInfo lists Raids & gyms -> Trainer Battles -> Who learns what top-to-bottom within a day
      return a.idx - b.idx;
    })
    .map(({ ch }) => ch);
}

function buildMoveNameIndex(iterableMoves) {
  const map = new Map();
  for (const m of iterableMoves) {
    if (!m) continue;
    const keys = [normalizeMoveKey(m.name), normalizeMoveKey(m.id.replace(/_FAST$/, ""))];
    for (const k of keys) {
      if (k && !map.has(k)) map.set(k, m);
    }
  }
  return map;
}

function updateMoveDerivedStats(moveObj, helpers) {
  const { calculateDPS, calculateEPS, calculateDPE, getChargeBars } = helpers;
  moveObj.dps = calculateDPS(moveObj.power, moveObj.durationMs);
  moveObj.eps = calculateEPS(moveObj.energyDelta, moveObj.durationMs);
  moveObj.dpe = calculateDPE(moveObj.power, moveObj.energyDelta);
  moveObj.chargeBars = moveObj.moveType === "charged" ? getChargeBars(moveObj.energyDelta) : 1;
}

/**
 * Resolve a GameInfo `/en/pokemon/<dex>-<slug>(/<formSlug>)?` target onto our pokemon entries.
 */
export function resolveGameInfoPokemonTargets(target, pokemonList, options = {}) {
  const { megaOnly = false, includeShadowSiblings = false } = options;
  if (!target || !Number.isFinite(target.dexNumber)) return [];

  const formSlug = String(target.formSlug || "").toLowerCase();
  const candidates = pokemonList.filter(
    (p) => p.pokedexNumber === target.dexNumber && !p.isDynamax && !p.isGigantamax
  );
  if (candidates.length === 0) return [];

  if (megaOnly || formSlug.startsWith("mega-evolution") || formSlug.includes("primal")) {
    const megas = candidates.filter((p) => p.isMega || p.form.toUpperCase().includes("PRIMAL"));
    if (formSlug.includes("primal")) {
      return megas.filter((p) => p.form.toUpperCase().includes("PRIMAL"));
    }
    if (formSlug === "mega-evolution-x") {
      return megas.filter((p) => p.form.toUpperCase().endsWith("_MEGA_X") || p.id.endsWith("-mega_x"));
    }
    if (formSlug === "mega-evolution-y") {
      return megas.filter((p) => p.form.toUpperCase().endsWith("_MEGA_Y") || p.id.endsWith("-mega_y"));
    }
    return megas.filter((p) => !p.form.toUpperCase().endsWith("_MEGA_X") && !p.form.toUpperCase().endsWith("_MEGA_Y"));
  }

  const nonMega = candidates.filter((p) => !p.isMega);
  let matched = [];

  if (!formSlug) {
    matched = nonMega.filter((p) => {
      if (p.isShadow) return false;
      const fu = p.form.toUpperCase();
      return (
        fu === "NORMAL" ||
        fu.endsWith("_NORMAL") ||
        fu.endsWith("_STANDARD") ||
        fu.endsWith("_ORDINARY") ||
        fu.endsWith("_AMPED") ||
        fu.endsWith("_MALE") ||
        fu === p.baseName?.toUpperCase()
      );
    });
    if (matched.length === 0) {
      matched = nonMega.filter(
        (p) =>
          !p.isShadow &&
          !/ALOLA|GALAR|HISUI|PALDEA|APEX|DEFENSE|ATTACK|SPEED|THERIAN|ORIGIN/.test(p.form.toUpperCase())
      );
    }
  } else if (formSlug.includes("alolan")) {
    matched = nonMega.filter((p) => !p.isShadow && p.form.toUpperCase().includes("ALOLA"));
  } else if (formSlug.includes("galarian")) {
    matched = nonMega.filter((p) => !p.isShadow && p.form.toUpperCase().includes("GALAR"));
  } else if (formSlug.includes("hisuian")) {
    matched = nonMega.filter((p) => !p.isShadow && p.form.toUpperCase().includes("HISUI"));
  } else if (formSlug.includes("paldean")) {
    matched = nonMega.filter((p) => !p.isShadow && p.form.toUpperCase().includes("PALDEA"));
  } else {
    const token = formSlug
      .replace(/-(forme?|style|mode)$/i, "")
      .replace(/-/g, "_")
      .toUpperCase();
    matched = nonMega.filter((p) => !p.isShadow && p.form.toUpperCase().includes(token));
    if (matched.length === 0 && (formSlug === "female" || formSlug === "male")) {
      matched = nonMega.filter((p) => !p.isShadow && (p.form === "NORMAL" || p.form.endsWith("_NORMAL")));
    }
  }

  if (includeShadowSiblings && matched.length > 0) {
    const out = [...matched];
    const seen = new Set(out.map((p) => p.id));
    for (const m of matched) {
      const mCore = m.form.toUpperCase().replace(/_NORMAL$/, "");
      for (const p of nonMega) {
        if (!p.isShadow || seen.has(p.id)) continue;
        const sCore = p.form.toUpperCase().replace(/_SHADOW$/, "");
        if (sCore === mCore || (m.form.toUpperCase().endsWith("_NORMAL") && p.form.toUpperCase().endsWith("_SHADOW"))) {
          seen.add(p.id);
          out.push(p);
        }
      }
    }
    return out;
  }

  return matched;
}

/**
 * Phase 1 (before `moves = Array.from(movesMap.values())`):
 * Add missing non-Plus GameInfo moves and apply post-GameMaster PvE Raids & gyms balance changes.
 */
export function syncBaseMovesFromGameInfo({ movesMap, sources, helpers }) {
  const { gameInfo } = sources;
  if (!gameInfo) return { added: 0, updated: 0 };

  const cutoff = gameInfo.postGmCutoff || DEFAULT_CUTOFF;
  const changes = getChronologicalChanges(gameInfo, cutoff).filter((ch) => !ch.isPlusMove);
  const moveDetails = gameInfo.moveDetails || {};
  const byName = buildMoveNameIndex(movesMap.values());

  let added = 0;
  let updated = 0;

  for (const ch of changes) {
    if (ch.category !== "Raids & gyms") continue;
    const key = normalizeMoveKey(ch.moveName);
    const detail = moveDetails[ch.moveId];
    let moveObj = byName.get(key);

    if (!moveObj && (ch.isNew || detail)) {
      const moveType = detail?.moveType || (ch.statsDelta?.energyGain && !ch.statsDelta?.energyCost ? "fast" : "charged");
      const isFast = moveType === "fast";
      const id = toCanonicalMoveId(ch.moveName, isFast);
      const durationMs =
        detail?.pve?.durationMs ??
        (ch.statsDelta?.durationS ? Math.round(ch.statsDelta.durationS.to * 1000) : isFast ? 1000 : 2500);
      const power = ch.statsDelta?.damage?.to ?? detail?.pve?.power ?? 0;
      const energyDelta = isFast
        ? Math.abs(ch.statsDelta?.energyGain?.to ?? detail?.pve?.energyDelta ?? 8)
        : -Math.abs(ch.statsDelta?.energyCost?.to ?? Math.abs(detail?.pve?.energyDelta ?? 50));

      moveObj = {
        id,
        name: ch.moveName.trim(),
        type: detail?.type || "normal",
        power,
        energyDelta,
        durationMs,
        damageWindowStartMs: detail?.pve?.damageWindowStartMs ?? Math.round(durationMs * 0.5),
        damageWindowEndMs: detail?.pve?.damageWindowEndMs ?? durationMs,
        chargeBars: detail?.pve?.chargeBars ?? (isFast ? 1 : helpers.getChargeBars(energyDelta)),
        dps: 0,
        eps: 0,
        dpe: 0,
        moveType,
        isElite: false,
        isLegacy: false,
        isSpecial: false,
        learnMethods: ["TM"],
      };
      updateMoveDerivedStats(moveObj, helpers);
      movesMap.set(id, moveObj);
      byName.set(key, moveObj);
      added++;
      continue;
    }

    if (moveObj && ch.statsDelta) {
      let modified = false;
      if (ch.statsDelta.damage) {
        moveObj.power = ch.statsDelta.damage.to;
        modified = true;
      }
      if (ch.statsDelta.energyCost && moveObj.moveType === "charged") {
        moveObj.energyDelta = -Math.abs(ch.statsDelta.energyCost.to);
        modified = true;
      }
      if (ch.statsDelta.energyGain && moveObj.moveType === "fast") {
        moveObj.energyDelta = Math.abs(ch.statsDelta.energyGain.to);
        modified = true;
      }
      if (ch.statsDelta.durationS) {
        moveObj.durationMs = Math.round(ch.statsDelta.durationS.to * 1000);
        if (moveObj.damageWindowEndMs > moveObj.durationMs) {
          moveObj.damageWindowEndMs = moveObj.durationMs;
        }
        modified = true;
      }
      if (detail?.pve && moveObj.durationMs === detail.pve.durationMs) {
        moveObj.damageWindowStartMs = detail.pve.damageWindowStartMs;
        moveObj.damageWindowEndMs = detail.pve.damageWindowEndMs;
      }
      if (modified) {
        updateMoveDerivedStats(moveObj, helpers);
        updated++;
      }
    }
  }

  console.log(`GameInfo base move sync: +${added} new, ${updated} PvE stat updates`);
  return { added, updated };
}

/**
 * Phase 2 (after PoGoAPI merge & BEFORE Mega/Dynamax inheritance):
 * Apply GameInfo "Who learns what" additions for regular moves plus any missing PvPoke
 * species learnsets so Mega, Shadow, and Dynamax forms inherit cleanly.
 */
export function syncRegularLearnsets({ pokemon, moves, movesMap, sources }) {
  const { gameInfo, pvpoke } = sources;
  const byName = buildMoveNameIndex(moves);
  let giAdds = 0;
  let pvAdds = 0;

  if (gameInfo) {
    const cutoff = gameInfo.postGmCutoff || DEFAULT_CUTOFF;
    const changes = getChronologicalChanges(gameInfo, cutoff).filter(
      (ch) => ch.isLearnChange && !ch.isPlusMove
    );

    for (const ch of changes) {
      const moveObj = byName.get(normalizeMoveKey(ch.moveName));
      if (!moveObj) continue;

      for (const target of ch.targets || []) {
        const matchedList = resolveGameInfoPokemonTargets(target, pokemon, {
          megaOnly: false,
          includeShadowSiblings: true,
        });
        for (const p of matchedList) {
          if (moveObj.moveType === "fast") {
            if (!p.fastMoveIds.includes(moveObj.id)) {
              p.fastMoveIds.push(moveObj.id);
              giAdds++;
            }
          } else {
            if (!p.chargedMoveIds.includes(moveObj.id)) {
              p.chargedMoveIds.push(moveObj.id);
              giAdds++;
            }
          }
        }
      }
    }
  }

  // Supplement missing moves/learnsets from PvPoke's maintained gamemaster
  if (Array.isArray(pvpoke?.pokemon)) {
    const pokemonByLookup = new Map();
    for (const p of pokemon) {
      pokemonByLookup.set(p.id.toLowerCase(), p);
      pokemonByLookup.set(p.id.toLowerCase().replace(/-/g, "_"), p);
      const shortForm = p.form?.toLowerCase();
      if (shortForm) pokemonByLookup.set(shortForm, p);
    }

    const resolvePvMoveId = (rawId, isFast) => {
      if (!rawId || SKIP_PVPOKE_MOVES.has(rawId) || rawId.startsWith("HIDDEN_POWER_")) return null;
      if (rawId === "RETURN" || rawId === "FRUSTRATION") return null;
      const mapped = PVPOKE_MOVE_ALIASES[rawId] || rawId;
      if (movesMap.has(mapped)) return mapped;
      if (isFast && movesMap.has(`${mapped}_FAST`)) return `${mapped}_FAST`;
      return null;
    };

    for (const pvMon of pvpoke.pokemon) {
      const sid = String(pvMon.speciesId || "").toLowerCase();
      if (!sid || sid === "smeargle") continue;
      const p =
        pokemonByLookup.get(sid) ||
        pokemonByLookup.get(sid.replace(/_shadow$/, ""))?.id &&
          pokemon.find((x) => x.isShadow && x.pokedexNumber === pokemonByLookup.get(sid.replace(/_shadow$/, ""))?.pokedexNumber);
      if (!p || p.isDynamax || p.isGigantamax) continue;

      const pvEliteSet = new Set(pvMon.eliteMoves || []);
      for (const fm of pvMon.fastMoves || []) {
        const id = resolvePvMoveId(fm, true);
        if (!id) continue;
        if (!p.fastMoveIds.includes(id)) {
          p.fastMoveIds.push(id);
          pvAdds++;
        }
        if (pvEliteSet.has(fm) && !p.eliteFastMoveIds.includes(id)) {
          p.eliteFastMoveIds.push(id);
        }
      }
      for (const cm of pvMon.chargedMoves || []) {
        const id = resolvePvMoveId(cm, false);
        if (!id) continue;
        if (!p.chargedMoveIds.includes(id)) {
          p.chargedMoveIds.push(id);
          pvAdds++;
        }
        if (pvEliteSet.has(cm) && !p.eliteChargedMoveIds.includes(id)) {
          p.eliteChargedMoveIds.push(id);
        }
      }
    }
  }

  console.log(`Live learnset sync: +${giAdds} from GameInfo, +${pvAdds} from PvPoke`);
  return { giAdds, pvAdds };
}

/**
 * Phase 3 (after Mega levels & catalog, BEFORE base-form `megaData` sync):
 * Registers new Mega Plus (+) moves from GameInfo, updates rebalanced Plus moves (like Moonblast+),
 * recalculates Mega Level 1-4 scaling, and attaches Super Max Level 4 to targeted Mega Pokémon.
 */
export function syncMegaPlusMovesFromGameInfo({
  pokemon,
  moves,
  movesMap,
  sources,
  helpers,
  getMegaLevels,
}) {
  const { gameInfo, pvMovesByKey } = sources;
  if (!gameInfo) return { plusAdded: 0, plusUpdated: 0, megaAttached: 0 };

  const cutoff = gameInfo.postGmCutoff || DEFAULT_CUTOFF;
  const changes = getChronologicalChanges(gameInfo, cutoff).filter((ch) => ch.isPlusMove);
  const moveDetails = gameInfo.moveDetails || {};

  // Index existing Plus Move objects (handles both <FORM>_MEGA_PLUS and <MOVE>_PLUS IDs)
  const existingMovesByKey = buildMoveNameIndex(moves);
  const regularMovesByKey = buildMoveNameIndex(moves.filter((m) => !m.id.endsWith("_PLUS")));

  const findExistingPlusForKey = (plusKey, targetMega = null) => {
    if (targetMega?.megaData?.plusMove && normalizeMoveKey(targetMega.megaData.plusMove.name) === plusKey) {
      const mId = targetMega.megaData.plusMove.moveId;
      const found = movesMap.get(mId) || moves.find((m) => m.id === mId);
      if (found) return found;
    }
    return existingMovesByKey.get(plusKey) || null;
  };

  let plusAdded = 0;
  let plusUpdated = 0;
  let megaAttached = 0;

  const ensurePlusPowers = (plusMoveObj, basePower) => {
    const p = basePower;
    plusMoveObj.basePower = p;
    plusMoveObj.powersByLevel = {
      1: p,
      2: Math.round(p * 1.1 * 10) / 10,
      3: Math.round(p * 1.2 * 10) / 10,
      4: Math.round(p * 1.3 * 10) / 10,
    };
    const cond = `Mega Evolution exclusive. Scales in power from ${p} to ${plusMoveObj.powersByLevel[4]} across Mega Levels 1–4.`;
    plusMoveObj.adventureEffect = plusMoveObj.adventureEffect?.includes("Scales in power")
      ? cond
      : plusMoveObj.adventureEffect || cond;
    if (plusMoveObj.specialCondition) {
      plusMoveObj.specialCondition.condition = cond;
    }
    return cond;
  };

  // Run Raids & gyms stats/creation BEFORE Who learns what attachments so same-day
  // or out-of-order entries always have the move registered before attaching to Megas.
  const orderedPlusChanges = [
    ...changes.filter((ch) => ch.category === "Raids & gyms"),
    ...changes.filter((ch) => ch.isLearnChange),
  ];

  for (const ch of orderedPlusChanges) {
    const plusKey = normalizeMoveKey(ch.moveName);
    const detail = moveDetails[ch.moveId];
    const pvMove = pvMovesByKey.get(plusKey);
    const displayName = formatPlusDisplayName(ch.moveName);
    const baseMoveName = ch.moveName.replace(/\s*\+\s*$/, "").trim();
    const baseMoveObj = regularMovesByKey.get(normalizeMoveKey(baseMoveName));
    const baseMovePower = baseMoveObj?.power ?? Math.round((detail?.pve?.power ?? 140) * 0.7);

    let moveObj = findExistingPlusForKey(plusKey);

    if (ch.category === "Raids & gyms") {
      if (!moveObj && (ch.isNew || detail)) {
        const id = toCanonicalMoveId(ch.moveName, false);
        const durationMs =
          detail?.pve?.durationMs ??
          (ch.statsDelta?.durationS ? Math.round(ch.statsDelta.durationS.to * 1000) : 3000);
        const power = ch.statsDelta?.damage?.to ?? detail?.pve?.power ?? 150;
        const energyDelta = -Math.abs(ch.statsDelta?.energyCost?.to ?? Math.abs(detail?.pve?.energyDelta ?? 100));
        const lvl4 = Math.round(power * 1.3 * 10) / 10;

        moveObj = {
          id,
          name: displayName,
          type: detail?.type || pvMove?.type || baseMoveObj?.type || "normal",
          power,
          energyDelta,
          durationMs,
          damageWindowStartMs: detail?.pve?.damageWindowStartMs ?? Math.round(durationMs * 0.5),
          damageWindowEndMs: detail?.pve?.damageWindowEndMs ?? durationMs,
          chargeBars: detail?.pve?.chargeBars ?? helpers.getChargeBars(energyDelta),
          dps: 0,
          eps: 0,
          dpe: 0,
          moveType: "charged",
          isElite: false,
          isLegacy: false,
          isSpecial: true,
          learnMethods: ["Mega Evolution"],
          specialCondition: {
            badge: "Plus Move (+)",
            condition: `Mega Evolution exclusive. Scales in power from ${power} to ${lvl4} across Mega Levels 1–4.`,
            isAdventureEffect: true,
          },
        };
        updateMoveDerivedStats(moveObj, helpers);
        moves.push(moveObj);
        movesMap.set(id, moveObj);
        existingMovesByKey.set(plusKey, moveObj);
        plusAdded++;
      } else if (moveObj && ch.statsDelta) {
        let modified = false;
        if (ch.statsDelta.damage) {
          moveObj.power = ch.statsDelta.damage.to;
          modified = true;
        }
        if (ch.statsDelta.energyCost) {
          moveObj.energyDelta = -Math.abs(ch.statsDelta.energyCost.to);
          modified = true;
        }
        if (ch.statsDelta.durationS) {
          moveObj.durationMs = Math.round(ch.statsDelta.durationS.to * 1000);
          modified = true;
        }
        if (detail?.pve && moveObj.durationMs === detail.pve.durationMs) {
          moveObj.damageWindowStartMs = detail.pve.damageWindowStartMs;
          moveObj.damageWindowEndMs = detail.pve.damageWindowEndMs;
        }
        if (modified) {
          for (const targetMove of moves.filter((m) => normalizeMoveKey(m.name) === plusKey)) {
            targetMove.power = moveObj.power;
            targetMove.energyDelta = moveObj.energyDelta;
            targetMove.durationMs = moveObj.durationMs;
            targetMove.damageWindowStartMs = moveObj.damageWindowStartMs;
            targetMove.damageWindowEndMs = moveObj.damageWindowEndMs;
            updateMoveDerivedStats(targetMove, helpers);
            const lvl4 = Math.round(targetMove.power * 1.3 * 10) / 10;
            if (targetMove.specialCondition) {
              targetMove.specialCondition.condition = `Mega Evolution exclusive. Scales in power from ${targetMove.power} to ${lvl4} across Mega Levels 1–4.`;
            }
          }
          // Keep every Mega carrying this Plus Move synchronized
          for (const p of pokemon) {
            if (!p.isMega || !p.megaData?.plusMove) continue;
            if (normalizeMoveKey(p.megaData.plusMove.name) === plusKey) {
              p.megaData.plusMove.energyDelta = moveObj.energyDelta;
              p.megaData.plusMove.durationMs = moveObj.durationMs;
              p.megaData.plusMove.damageWindowStartMs = moveObj.damageWindowStartMs;
              p.megaData.plusMove.damageWindowEndMs = moveObj.damageWindowEndMs;
              if (detail?.pvp?.power || pvMove?.power) {
                p.megaData.plusMove.combatPower = detail?.pvp?.power ?? pvMove?.power;
              }
              ensurePlusPowers(p.megaData.plusMove, moveObj.power);
            }
          }
          plusUpdated++;
        }
      }
      continue;
    }

    if (ch.isLearnChange) {
      const targets = ch.targets?.length ? ch.targets : detail?.usedBy || [];
      for (const target of targets) {
        const megas = resolveGameInfoPokemonTargets(target, pokemon, { megaOnly: true });
        for (const p of megas) {
          const matchedMove = findExistingPlusForKey(plusKey, p);
          if (!matchedMove) continue;

          const alreadyHasPlus =
            p.megaData?.plusMove && normalizeMoveKey(p.megaData.plusMove.name) === plusKey;
          if (alreadyHasPlus) continue;

          const isLegendary = LEGENDARY_MEGA_DEX.has(p.pokedexNumber);
          if (!p.megaData) p.megaData = {};
          p.megaData.hasSuperMax = true;
          p.megaData.maxMegaLevel = 4;
          if (!p.megaData.levels || p.megaData.levels.length === 0) {
            p.megaData.levels = getMegaLevels(isLegendary);
          }

          const lvl4 = Math.round(matchedMove.power * 1.3 * 10) / 10;
          const typeLabel = matchedMove.type.charAt(0).toUpperCase() + matchedMove.type.slice(1);
          p.megaData.plusMove = {
            moveId: matchedMove.id,
            name: displayName,
            type: matchedMove.type,
            basePower: matchedMove.power,
            combatPower: detail?.pvp?.power ?? pvMove?.power ?? matchedMove.power,
            energyDelta: matchedMove.energyDelta,
            durationMs: matchedMove.durationMs,
            damageWindowStartMs: matchedMove.damageWindowStartMs,
            damageWindowEndMs: matchedMove.damageWindowEndMs,
            baseMoveName,
            baseMovePower,
            adventureEffect: `Mega Evolution exclusive. Scales in power from ${matchedMove.power} to ${lvl4} across Mega Levels 1–4.`,
            raidEffect: `Super Mega Raid ${typeLabel}-type Plus Move (${matchedMove.power} to ${lvl4} power).`,
            powersByLevel: {
              1: matchedMove.power,
              2: Math.round(matchedMove.power * 1.1 * 10) / 10,
              3: Math.round(matchedMove.power * 1.2 * 10) / 10,
              4: lvl4,
            },
          };

          if (!p.specialMoveIds) p.specialMoveIds = [];
          if (!p.specialMoveIds.includes(matchedMove.id)) p.specialMoveIds.push(matchedMove.id);
          if (!p.chargedMoveIds.includes(matchedMove.id)) p.chargedMoveIds.push(matchedMove.id);
          megaAttached++;
        }
      }
    }
  }

  // Also attach Plus Moves when GameInfo lists a Mega holder under `<article id="used-by">`
  // even before adding a "Who learns what" row on `/en/moves/changes`.
  for (const detail of Object.values(moveDetails)) {
    if (!detail?.isPlusMove || !Array.isArray(detail.usedBy) || detail.usedBy.length === 0) continue;
    const plusKey = normalizeMoveKey(detail.moveName);
    const displayName = formatPlusDisplayName(detail.moveName);
    const baseMoveName = detail.moveName.replace(/\s*\+\s*$/, "").trim();
    const baseMoveObj = regularMovesByKey.get(normalizeMoveKey(baseMoveName));
    const baseMovePower = baseMoveObj?.power ?? Math.round((detail?.pve?.power ?? 140) * 0.7);
    const pvMove = pvMovesByKey.get(plusKey);

    for (const target of detail.usedBy) {
      const megas = resolveGameInfoPokemonTargets(target, pokemon, { megaOnly: true });
      for (const p of megas) {
        const matchedMove = findExistingPlusForKey(plusKey, p);
        if (!matchedMove) continue;
        const alreadyHasPlus =
          p.megaData?.plusMove && normalizeMoveKey(p.megaData.plusMove.name) === plusKey;
        if (alreadyHasPlus) continue;

        const isLegendary = LEGENDARY_MEGA_DEX.has(p.pokedexNumber);
        if (!p.megaData) p.megaData = {};
        p.megaData.hasSuperMax = true;
        p.megaData.maxMegaLevel = 4;
        if (!p.megaData.levels || p.megaData.levels.length === 0) {
          p.megaData.levels = getMegaLevels(isLegendary);
        }
        const lvl4 = Math.round(matchedMove.power * 1.3 * 10) / 10;
        const typeLabel = matchedMove.type.charAt(0).toUpperCase() + matchedMove.type.slice(1);
        p.megaData.plusMove = {
          moveId: matchedMove.id,
          name: displayName,
          type: matchedMove.type,
          basePower: matchedMove.power,
          combatPower: detail?.pvp?.power ?? pvMove?.power ?? matchedMove.power,
          energyDelta: matchedMove.energyDelta,
          durationMs: matchedMove.durationMs,
          damageWindowStartMs: matchedMove.damageWindowStartMs,
          damageWindowEndMs: matchedMove.damageWindowEndMs,
          baseMoveName,
          baseMovePower,
          adventureEffect: `Mega Evolution exclusive. Scales in power from ${matchedMove.power} to ${lvl4} across Mega Levels 1–4.`,
          raidEffect: `Super Mega Raid ${typeLabel}-type Plus Move (${matchedMove.power} to ${lvl4} power).`,
          powersByLevel: {
            1: matchedMove.power,
            2: Math.round(matchedMove.power * 1.1 * 10) / 10,
            3: Math.round(matchedMove.power * 1.2 * 10) / 10,
            4: lvl4,
          },
        };
        if (!p.specialMoveIds) p.specialMoveIds = [];
        if (!p.specialMoveIds.includes(matchedMove.id)) p.specialMoveIds.push(matchedMove.id);
        if (!p.chargedMoveIds.includes(matchedMove.id)) p.chargedMoveIds.push(matchedMove.id);
        megaAttached++;
      }
    }
  }

  console.log(`GameInfo Mega Plus sync: +${plusAdded} new moves, ${plusUpdated} updated, ${megaAttached} Mega forms attached`);
  return { plusAdded, plusUpdated, megaAttached };
}
