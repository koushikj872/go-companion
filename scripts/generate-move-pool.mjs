/**
 * Build structured Move Pool snapshot (`public/data/live/move_pool.json`) combining:
 * 1) Pokémon GameInfo move releases, "Who learns what", Plus Moves (+), and PvE/PvP stat updates
 *    (strictly GameInfo-listed moves so existing moves like repeat Community Day Classic attacks
 *    are never re-listed as new move pools).
 * 2) Processed Game Master moves & Pokémon learnsets (`src/data/processed/moves.json`, `pokemon.json`).
 *    Multi-type signature move families (e.g., Silvally's 18 Multi Attack disks) are grouped into
 *    one entry instead of repeating 18 identical cards.
 * 3) LeekDuck Events & Raid Boss resources (`public/data/live/events.json`, `raid_bosses.json`,
 *    plus live event detail pages for Super Mega Raid Days) to predict likely/possible Pokémon
 *    recipients for newly introduced GameInfo Plus Moves (+) that lack confirmed targets yet.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  resolveGameInfoPokemonTargets,
  normalizeMoveKey,
  formatPlusDisplayName,
} from "./lib/live-move-sync.mjs";
import {
  collectLeekDuckMegaSignals,
  parseLeekDuckEventPage,
  predictPlusMoveRecipients,
  resolvePokemonByDisplayName,
} from "../src/lib/data/move-pool-helpers.mjs";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public", "data", "live");
const OUT_PATH = join(OUT_DIR, "move_pool.json");
const GI_PATH = join(ROOT, "src", "data", "gameinfo-move-changes.json");
const MOVES_PATH = join(ROOT, "src", "data", "processed", "moves.json");
const POKEMON_PATH = join(ROOT, "src", "data", "processed", "pokemon.json");
const EVENTS_PATH = join(OUT_DIR, "events.json");
const RAIDS_PATH = join(OUT_DIR, "raid_bosses.json");

const HEADERS = { "User-Agent": "go-companion-live-sync" };

const VARIANT_MOVE_FAMILIES = [
  {
    pattern: /^Multi\s+Attack\s+([A-Za-z]+)$/i,
    groupKey: "MULTI_ATTACK_ALL",
    displayName: "Multi Attack",
    dexNumber: 773,
    note: "All 18 Memory Disk types",
    source: "Signature Form",
  },
];

function matchVariantFamily(rawMoveName) {
  const clean = String(rawMoveName || "").trim();
  for (const fam of VARIANT_MOVE_FAMILIES) {
    const m = clean.match(fam.pattern);
    if (m) {
      return { family: fam, variantType: m[1].toLowerCase() };
    }
  }
  return null;
}

function safeReadJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

async function fetchHtmlWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLeekDuckMegaEventDetails(events, prevParsedPages = {}) {
  const parsedPages = { ...prevParsedPages };
  if (!Array.isArray(events) || events.length === 0) return parsedPages;

  const nowMs = Date.now();
  const minEndMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const maxStartMs = nowMs + 75 * 24 * 60 * 60 * 1000;

  const candidates = events
    .filter((ev) => {
      if (!ev?.eventID || !ev?.link) return false;
      const startMs = ev.start ? Date.parse(ev.start) : null;
      const endMs = ev.end ? Date.parse(ev.end) : startMs;
      if (endMs && endMs < minEndMs) return false;
      if (startMs && startMs > maxStartMs) return false;
      return (
        ev.eventType === "raid-day" ||
        /\bsuper\s+mega\b/i.test(ev.name || "") ||
        /\bmega\b/i.test(ev.name || "")
      );
    })
    .slice(0, 10);

  for (let i = 0; i < candidates.length; i += 3) {
    const batch = candidates.slice(i, i + 3);
    await Promise.all(
      batch.map(async (ev) => {
        try {
          const html = await fetchHtmlWithTimeout(ev.link, 8000);
          const parsed = parseLeekDuckEventPage(html, ev);
          if (parsed.megaSubjects.length > 0 || parsed.isSuperMega) {
            parsedPages[ev.eventID] = {
              ...parsed,
              eventName: ev.name,
              eventType: ev.eventType,
              eventUrl: ev.link,
              start: ev.start || null,
              end: ev.end || null,
              fetchedAt: new Date().toISOString(),
            };
          }
        } catch {
          // Graceful offline / timeout fallback: keep cached page if already present
        }
      })
    );
  }

  return parsedPages;
}

function toRecipientCard(p, extra = {}) {
  return {
    pokemonId: p.id,
    pokedexNumber: p.pokedexNumber,
    name: p.name,
    types: p.types || [],
    spriteUrl: p.customSpriteUrl || null,
    releaseStatus: p.releaseStatus || "released",
    isMega: Boolean(p.isMega),
    source: extra.source || "GameInfo",
    status: extra.status || "added",
    addedDate: extra.addedDate || null,
    note: extra.note || null,
  };
}

function pokemonAlreadyKnowsMove(pokemon, moveId, rawMoveName) {
  const targetNorm = normalizeMoveKey(rawMoveName);
  const ids = [
    ...(pokemon.fastMoveIds || []),
    ...(pokemon.chargedMoveIds || []),
    ...(pokemon.eliteFastMoveIds || []),
    ...(pokemon.eliteChargedMoveIds || []),
    ...(pokemon.specialMoveIds || []),
  ];
  return ids.some((id) => (moveId && id === moveId) || normalizeMoveKey(id) === targetNorm);
}

export async function buildAndWriteMovePool() {
  mkdirSync(OUT_DIR, { recursive: true });

  const prevSnapshot = safeReadJson(OUT_PATH, {});
  const gameInfo = safeReadJson(GI_PATH, { changes: [], moveDetails: {} });
  const moves = safeReadJson(MOVES_PATH, []);
  const pokemon = safeReadJson(POKEMON_PATH, []);
  const events = safeReadJson(EVENTS_PATH, []);
  const raidBosses = safeReadJson(RAIDS_PATH, {});

  const cutoff = gameInfo.postGmCutoff || "2026-09-01";
  const parsedPages = await fetchLeekDuckMegaEventDetails(
    events,
    prevSnapshot?.leekDuckEventCache || {}
  );
  const leekDuckMegaSignals = collectLeekDuckMegaSignals({
    events,
    raidBosses,
    parsedEventPages: parsedPages,
  });

  // Index processed moves & Mega Plus assignments
  const processedMovesByKey = new Map();
  for (const m of moves) {
    const k1 = normalizeMoveKey(m.name);
    const k2 = normalizeMoveKey(m.id.replace(/_FAST$/, ""));
    if (k1 && !processedMovesByKey.has(k1)) processedMovesByKey.set(k1, m);
    if (k2 && !processedMovesByKey.has(k2)) processedMovesByKey.set(k2, m);
  }

  const plusHoldersByMoveKey = new Map();
  for (const p of pokemon) {
    if (!p.isMega || !p.megaData?.plusMove?.name) continue;
    const mk = normalizeMoveKey(p.megaData.plusMove.name);
    if (!plusHoldersByMoveKey.has(mk)) plusHoldersByMoveKey.set(mk, []);
    plusHoldersByMoveKey.get(mk).push(p);
  }

  // Group GameInfo changes since cutoff by moveId (or shared variant family key, e.g. Multi Attack)
  const groupsMap = new Map();
  for (const ch of gameInfo.changes || []) {
    if (!ch || !ch.moveId || ch.datetime < cutoff) continue;

    const variantMatch = matchVariantFamily(ch.moveName);
    const groupId = variantMatch ? variantMatch.family.groupKey : ch.moveId;

    let group = groupsMap.get(groupId);
    if (!group) {
      group = {
        groupId,
        moveId: ch.moveId,
        moveName: variantMatch
          ? variantMatch.family.displayName
          : ch.isPlusMove
          ? formatPlusDisplayName(ch.moveName)
          : ch.moveName,
        rawMoveName: variantMatch ? variantMatch.family.displayName : ch.moveName,
        moveUrl: `https://pokemon.gameinfo.io${ch.moveUrl}`,
        isPlusMove: Boolean(ch.isPlusMove),
        isNewMove: false,
        hasLearnChanges: false,
        hasStatChanges: false,
        latestDate: ch.datetime,
        firstDate: ch.datetime,
        changes: [],
        changeKeys: new Set(),
        giTargetsAdded: [],
        giTargetsRemoved: [],
        pvpBuffEffect: null,
        variantFamily: variantMatch ? variantMatch.family : null,
        variantTypes: new Set(),
      };
      groupsMap.set(groupId, group);
    }

    if (variantMatch) {
      group.variantTypes.add(variantMatch.variantType);
      // Prefer the Normal/base move URL if present for the grouped card
      if (variantMatch.variantType === "normal") {
        group.moveId = ch.moveId;
        group.moveUrl = `https://pokemon.gameinfo.io${ch.moveUrl}`;
      }
    }

    if (ch.datetime > group.latestDate) group.latestDate = ch.datetime;
    if (ch.datetime < group.firstDate) group.firstDate = ch.datetime;
    if (ch.isNew) group.isNewMove = true;
    if (ch.isLearnChange) group.hasLearnChanges = true;
    if (!ch.isNew && !ch.isLearnChange) group.hasStatChanges = true;

    const effMatch = String(ch.change || "").match(/Effects\s+(.+)$/i);
    if (effMatch) group.pvpBuffEffect = effMatch[1].trim();

    // Deduplicate identical change lines across grouped type variants
    const changeSummary =
      variantMatch && !ch.change.includes("→")
        ? `${ch.change} (all types)`
        : variantMatch
        ? `${ch.moveName}: ${ch.change}`
        : ch.change;
    const dedupKey = `${ch.datetime}|${ch.category}|${changeSummary}`;
    if (!group.changeKeys.has(dedupKey)) {
      group.changeKeys.add(dedupKey);
      group.changes.push({
        date: ch.datetime,
        displayDate: ch.date,
        category: ch.category,
        summary: changeSummary,
      });
    }

    if (ch.isLearnChange && Array.isArray(ch.targets)) {
      const isRemoved = /no longer learned/i.test(ch.change || "");
      for (const t of ch.targets) {
        const entry = { target: t, date: ch.datetime, summary: ch.change };
        if (isRemoved) group.giTargetsRemoved.push(entry);
        else group.giTargetsAdded.push(entry);
      }
    }
  }

  const entries = [];
  const confirmedPlusPokemonIds = new Set();

  for (const g of groupsMap.values()) {
    const detail = gameInfo.moveDetails?.[g.moveId] || null;
    const normKey = normalizeMoveKey(
      g.variantFamily ? `${g.moveName} normal` : g.rawMoveName
    );
    const procMove =
      processedMovesByKey.get(normKey) ||
      processedMovesByKey.get(normalizeMoveKey(g.moveName)) ||
      null;

    const element = procMove?.type || detail?.type || "normal";
    const moveType = procMove?.moveType || detail?.moveType || "charged";

    // Build confirmed recipients (deduplicated per pokemonId:status)
    const confirmedMap = new Map();
    const addConfirmed = (rec) => {
      const k = `${rec.pokemonId}:${rec.status}`;
      if (!confirmedMap.has(k)) confirmedMap.set(k, rec);
    };

    for (const item of g.giTargetsAdded) {
      const matches = resolveGameInfoPokemonTargets(item.target, pokemon, {
        megaOnly: g.isPlusMove,
        includeShadowSiblings: !g.isPlusMove,
      });
      for (const p of matches) {
        addConfirmed(
          toRecipientCard(p, {
            source: "GameInfo",
            status: "added",
            addedDate: item.date,
          })
        );
        if (g.isPlusMove) confirmedPlusPokemonIds.add(p.id);
      }
    }

    for (const item of g.giTargetsRemoved) {
      const matches = resolveGameInfoPokemonTargets(item.target, pokemon, {
        megaOnly: g.isPlusMove,
        includeShadowSiblings: false,
      });
      for (const p of matches) {
        addConfirmed(
          toRecipientCard(p, {
            source: "GameInfo",
            status: "removed",
            addedDate: item.date,
            note: "Removed from learnset",
          })
        );
      }
    }

    // Include GameInfo `<article id="used-by">` holders for Plus Moves even when
    // `/en/moves/changes` did not emit a "Who learns what" row (e.g. Weather Ball+ -> Mega Froslass)
    if (g.isPlusMove && confirmedMap.size === 0 && Array.isArray(detail?.usedBy) && detail.usedBy.length > 0) {
      for (const target of detail.usedBy) {
        const matches = resolveGameInfoPokemonTargets(target, pokemon, {
          megaOnly: true,
          includeShadowSiblings: false,
        });
        for (const p of matches) {
          addConfirmed(
            toRecipientCard(p, {
              source: "GameInfo",
              status: "added",
              addedDate: g.latestDate,
              note: "Confirmed on GameInfo move page",
            })
          );
          confirmedPlusPokemonIds.add(p.id);
        }
      }
    }

    // Include Mega Plus Move holders mapped in our Game Master overrides if GameInfo
    // didn't emit a Who-learns-what row (e.g. Moonblast+ on Mega Clefable, Ominous Wind+ on Mega Chandelure)
    if (g.isPlusMove && confirmedMap.size === 0) {
      const holders = plusHoldersByMoveKey.get(normKey) || [];
      for (const p of holders) {
        addConfirmed(
          toRecipientCard(p, {
            source: "Game Master",
            status: "added",
            addedDate: g.firstDate,
            note: "Plus Move active in Mega form data",
          })
        );
        confirmedPlusPokemonIds.add(p.id);
      }
    }

    // Grouped signature move family (e.g. Multi Attack -> single Silvally entry covering all 18 disks)
    if (g.variantFamily && confirmedMap.size === 0) {
      const baseHolder = pokemon.find(
        (p) =>
          p.pokedexNumber === g.variantFamily.dexNumber &&
          !p.isShadow &&
          !p.isMega &&
          !p.isDynamax &&
          !p.isGigantamax &&
          p.id === "silvally"
      ) || pokemon.find((p) => p.pokedexNumber === g.variantFamily.dexNumber);
      if (baseHolder) {
        addConfirmed(
          toRecipientCard(baseHolder, {
            source: g.variantFamily.source,
            status: "added",
            addedDate: g.firstDate,
            note: `${g.variantTypes.size} type disks`,
          })
        );
      }
    }

    // Fallback to existing processed learnsets for newly added or rebalanced regular moves
    // (e.g. Kowtow Cleave -> Kingambit, Bleakwind Storm -> Tornadus (Therian)).
    if (confirmedMap.size === 0 && !g.isPlusMove && !g.variantFamily && procMove) {
      for (const p of pokemon) {
        if (!g.isNewMove && (p.isShadow || p.isDynamax || p.isGigantamax)) continue;
        if (pokemonAlreadyKnowsMove(p, procMove.id, g.rawMoveName)) {
          addConfirmed(
            toRecipientCard(p, {
              source: "Game Master",
              status: "added",
              addedDate: g.firstDate,
            })
          );
        }
      }
    }

    const confirmedRecipients = Array.from(confirmedMap.values());

    // Predict likely recipients via LeekDuck only for GameInfo Plus Moves with zero confirmed holders
    let possibleRecipients = [];
    if (g.isPlusMove && confirmedRecipients.length === 0) {
      const baseMoveName = g.rawMoveName.replace(/\s*\+\s*$/, "").trim();
      possibleRecipients = predictPlusMoveRecipients({
        moveName: g.moveName,
        element,
        baseMoveName,
        pokemonList: pokemon,
        leekDuckMegaSignals,
      }).filter((cand) => !confirmedPlusPokemonIds.has(cand.pokemonId));
    }

    const pve = procMove
      ? {
          power: procMove.power,
          energyDelta: procMove.energyDelta,
          durationMs: procMove.durationMs,
          dps: procMove.dps,
          chargeBars: procMove.chargeBars,
        }
      : detail?.pve || null;

    // Sort newest changes first so PvP stat fallbacks pick the latest rebalance values
    const sortedChanges = [...g.changes].sort((a, b) => b.date.localeCompare(a.date));
    let fallbackPvpPower = null;
    let fallbackPvpEnergy = null;
    let fallbackPvpTurns = null;
    for (const ch of sortedChanges) {
      if (!/trainer battles/i.test(ch.category || "")) continue;
      const summary = String(ch.summary || "");
      if (fallbackPvpPower === null) {
        const dmgMatch = summary.match(/Damage\s+\d+(?:\.\d+)?\s*→\s*(\d+(?:\.\d+)?)/i);
        if (dmgMatch) fallbackPvpPower = Number(dmgMatch[1]);
      }
      if (fallbackPvpEnergy === null) {
        const engMatch = summary.match(/Energy(?:\s+cost|\s+gain)?\s+-?\d+(?:\.\d+)?\s*→\s*(-?\d+(?:\.\d+)?)/i);
        if (engMatch) {
          const val = Number(engMatch[1]);
          fallbackPvpEnergy = /cost/i.test(summary) && val > 0 ? -val : val;
        }
      }
      if (fallbackPvpTurns === null) {
        const turnMatch = summary.match(/(?:Turns?|Cooldown)\s+\d+(?:\.\d+)?\s*→\s*(\d+(?:\.\d+)?)/i);
        if (turnMatch) fallbackPvpTurns = Number(turnMatch[1]);
      }
    }

    const resolvedPvpPower = detail?.pvp?.power ?? fallbackPvpPower;
    const resolvedPvpEnergy = detail?.pvp?.energyDelta ?? fallbackPvpEnergy;
    const resolvedPvpTurns = detail?.pvp?.turns ?? fallbackPvpTurns;
    const pvp =
      resolvedPvpPower !== null ||
      resolvedPvpEnergy !== null ||
      resolvedPvpTurns !== null ||
      g.pvpBuffEffect
        ? {
            power: resolvedPvpPower,
            energyDelta: resolvedPvpEnergy,
            turns: resolvedPvpTurns,
            effect: g.pvpBuffEffect || null,
          }
        : null;

    const orderedVariantTypes =
      g.variantTypes.size > 1
        ? Array.from(g.variantTypes).sort((a, b) =>
            a === "normal" ? -1 : b === "normal" ? 1 : a.localeCompare(b)
          )
        : null;

    entries.push({
      id: g.variantFamily ? g.variantFamily.groupKey : procMove?.id || `gi-${g.moveId}`,
      moveId: g.moveId,
      moveName: g.moveName,
      moveType,
      element,
      variantTypes: orderedVariantTypes,
      isPlusMove: g.isPlusMove,
      isNewMove: g.isNewMove,
      hasLearnChanges: g.hasLearnChanges,
      hasStatChanges: g.hasStatChanges,
      isLeekDuckUpcoming: false,
      latestDate: g.latestDate,
      firstDate: g.firstDate,
      pve,
      pvp,
      plusPowersByLevel:
        procMove && g.isPlusMove
          ? {
              1: procMove.power,
              2: Math.round(procMove.power * 1.1 * 10) / 10,
              3: Math.round(procMove.power * 1.2 * 10) / 10,
              4: Math.round(procMove.power * 1.3 * 10) / 10,
            }
          : null,
      confirmedRecipients,
      possibleRecipients,
      sourceUrl: g.moveUrl,
      changes: sortedChanges,
    });
  }

  // Sort: newest changes first, Plus Moves ahead on the same day
  entries.sort((a, b) => {
    if (a.latestDate !== b.latestDate) return b.latestDate.localeCompare(a.latestDate);
    if (a.isPlusMove !== b.isPlusMove) return a.isPlusMove ? -1 : 1;
    return a.moveName.localeCompare(b.moveName);
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    gameInfoGeneratedAt: gameInfo.generatedAt || null,
    sources: {
      gameInfo: gameInfo.source || "https://pokemon.gameinfo.io/en/moves/changes",
      leekDuck: "https://leekduck.com/events/",
    },
    summary: {
      totalEntries: entries.length,
      plusMovesCount: entries.filter((e) => e.isPlusMove).length,
      newMovesCount: entries.filter((e) => e.isNewMove).length,
      learnsetUpdatesCount: entries.filter((e) => e.hasLearnChanges || e.confirmedRecipients.length > 0).length,
      predictedOrUpcomingCount: entries.filter((e) => e.possibleRecipients.length > 0).length,
      statRebalancesCount: entries.filter((e) => e.hasStatChanges).length,
    },
    leekDuckMegaSignals: leekDuckMegaSignals.map((sig) => {
      const resolved = resolvePokemonByDisplayName(sig.megaName, pokemon);
      const hasPlusMove = Boolean(
        resolved?.pokemon?.megaData?.plusMove ||
          (resolved?.pokemon?.id && confirmedPlusPokemonIds.has(resolved.pokemon.id))
      );
      return {
        ...sig,
        pokedexNumber: resolved?.pokemon?.pokedexNumber || null,
        pokemonId: resolved?.pokemon?.id || null,
        types: resolved?.pokemon?.types || [],
        hasPlusMove,
        plusMoveName: resolved?.pokemon?.megaData?.plusMove?.name || null,
      };
    }),
    leekDuckEventCache: parsedPages,
    entries,
  };

  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log(
    `✅ Updated move_pool.json (${entries.length} moves: ${payload.summary.plusMovesCount} Plus Moves, ${payload.summary.predictedOrUpcomingCount} LeekDuck-predicted)`
  );
  return payload;
}

const isDirectRun =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectRun) {
  buildAndWriteMovePool().catch((err) => {
    console.error("Failed to build move_pool.json:", err);
    process.exit(1);
  });
}
