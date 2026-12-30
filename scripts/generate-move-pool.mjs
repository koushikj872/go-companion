/**
 * Build structured Move Pool snapshot (`public/data/live/move_pool.json`) combining:
 * 1) Pokémon GameInfo move releases, "Who learns what", Plus Moves (+), and PvE/PvP stat updates
 * 2) Processed Game Master moves & Pokémon learnsets (`src/data/processed/moves.json`, `pokemon.json`)
 * 3) LeekDuck Events & Raid Boss resources (`public/data/live/events.json`, `raid_bosses.json`,
 *    plus live event detail pages for Featured Attacks & Super Mega Raid Days) to surface both
 *    upcoming event moves and likely/possible recipients for newly introduced Plus Moves.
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
  normalizeLookupKey,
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

async function fetchLeekDuckFeaturedDetails(events, prevParsedPages = {}) {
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
        ev.eventType === "community-day" ||
        ev.eventType === "raid-day" ||
        ev.eventType === "max-battles" ||
        /\bsuper\s+mega\b/i.test(ev.name || "")
      );
    })
    .slice(0, 12);

  for (let i = 0; i < candidates.length; i += 3) {
    const batch = candidates.slice(i, i + 3);
    await Promise.all(
      batch.map(async (ev) => {
        try {
          const html = await fetchHtmlWithTimeout(ev.link, 8000);
          const parsed = parseLeekDuckEventPage(html, ev);
          if (parsed.featuredAttacks.length > 0 || parsed.megaSubjects.length > 0 || parsed.isSuperMega) {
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

export async function buildAndWriteMovePool() {
  mkdirSync(OUT_DIR, { recursive: true });

  const prevSnapshot = safeReadJson(OUT_PATH, {});
  const gameInfo = safeReadJson(GI_PATH, { changes: [], moveDetails: {} });
  const moves = safeReadJson(MOVES_PATH, []);
  const pokemon = safeReadJson(POKEMON_PATH, []);
  const events = safeReadJson(EVENTS_PATH, []);
  const raidBosses = safeReadJson(RAIDS_PATH, {});

  const cutoff = gameInfo.postGmCutoff || "2026-09-01";
  const parsedPages = await fetchLeekDuckFeaturedDetails(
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

  // Group GameInfo changes since cutoff by moveId
  const groupsMap = new Map();
  for (const ch of gameInfo.changes || []) {
    if (!ch || !ch.moveId || ch.datetime < cutoff) continue;
    let group = groupsMap.get(ch.moveId);
    if (!group) {
      group = {
        moveId: ch.moveId,
        moveName: ch.isPlusMove ? formatPlusDisplayName(ch.moveName) : ch.moveName,
        rawMoveName: ch.moveName,
        moveUrl: `https://pokemon.gameinfo.io${ch.moveUrl}`,
        isPlusMove: Boolean(ch.isPlusMove),
        isNewMove: false,
        hasLearnChanges: false,
        hasStatChanges: false,
        latestDate: ch.datetime,
        firstDate: ch.datetime,
        changes: [],
        giTargetsAdded: [],
        giTargetsRemoved: [],
        pvpBuffEffect: null,
      };
      groupsMap.set(ch.moveId, group);
    }

    if (ch.datetime > group.latestDate) group.latestDate = ch.datetime;
    if (ch.datetime < group.firstDate) group.firstDate = ch.datetime;
    if (ch.isNew) group.isNewMove = true;
    if (ch.isLearnChange) group.hasLearnChanges = true;
    if (!ch.isNew && !ch.isLearnChange) group.hasStatChanges = true;

    const effMatch = String(ch.change || "").match(/Effects\s+(.+)$/i);
    if (effMatch) group.pvpBuffEffect = effMatch[1].trim();

    group.changes.push({
      date: ch.datetime,
      displayDate: ch.date,
      category: ch.category,
      summary: ch.change,
    });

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
  const seenMoveKeys = new Set();

  for (const g of groupsMap.values()) {
    const detail = gameInfo.moveDetails?.[g.moveId] || null;
    const normKey = normalizeMoveKey(g.rawMoveName);
    seenMoveKeys.add(normKey);
    const procMove = processedMovesByKey.get(normKey) || processedMovesByKey.get(normalizeMoveKey(g.moveName)) || null;

    const element = procMove?.type || detail?.type || "normal";
    const moveType = procMove?.moveType || detail?.moveType || "charged";

    // Build confirmed recipients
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

    // Include Mega Plus Move holders mapped in our Game Master overrides if GameInfo didn't emit a Who-learns-what row (e.g. Moonblast+ on Mega Clefable, Ominous Wind+ on Mega Chandelure)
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
      }
    }

    // Multi Attack <Type> maps cleanly to Silvally (<Type>) forms if no target rows exist on GameInfo
    const multiMatch = g.rawMoveName.match(/^Multi\s+Attack\s+([A-Za-z]+)$/i);
    if (multiMatch && confirmedMap.size === 0) {
      const formSuffix = multiMatch[1].toLowerCase();
      const silvally = pokemon.find(
        (p) =>
          p.pokedexNumber === 773 &&
          (formSuffix === "normal"
            ? p.id === "silvally"
            : p.id.endsWith(`silvally_${formSuffix}`))
      );
      if (silvally) {
        addConfirmed(
          toRecipientCard(silvally, {
            source: "Signature Form",
            status: "added",
            addedDate: g.firstDate,
            note: "Silvally Multi-Attack type form",
          })
        );
      }
    }

    // Fallback to existing processed learnsets for newly added regular moves (e.g. Kowtow Cleave -> Kingambit, Soak -> Pyukumuku)
    if (confirmedMap.size === 0 && g.isNewMove && !g.isPlusMove && procMove) {
      for (const p of pokemon) {
        const learnsIt = [
          ...(p.fastMoveIds || []),
          ...(p.chargedMoveIds || []),
          ...(p.eliteFastMoveIds || []),
          ...(p.eliteChargedMoveIds || []),
          ...(p.specialMoveIds || []),
        ].includes(procMove.id);
        if (learnsIt) {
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

    // When a Plus Move has no confirmed recipients yet (e.g. Weather Ball+), predict using LeekDuck resources & learnsets!
    let possibleRecipients = [];
    if (g.isPlusMove && confirmedRecipients.length === 0) {
      const baseMoveName = g.rawMoveName.replace(/\s*\+\s*$/, "").trim();
      possibleRecipients = predictPlusMoveRecipients({
        moveName: g.moveName,
        element,
        baseMoveName,
        pokemonList: pokemon,
        leekDuckMegaSignals,
      });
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

    const pvp = detail?.pvp?.power != null || g.pvpBuffEffect
      ? {
          power: detail?.pvp?.power ?? null,
          energyDelta: detail?.pvp?.energyDelta ?? null,
          turns: detail?.pvp?.turns ?? null,
          effect: g.pvpBuffEffect || null,
        }
      : null;

    entries.push({
      id: procMove?.id || `gi-${g.moveId}`,
      moveId: g.moveId,
      moveName: g.moveName,
      moveType,
      element,
      isPlusMove: g.isPlusMove,
      isNewMove: g.isNewMove,
      hasLearnChanges: g.hasLearnChanges,
      hasStatChanges: g.hasStatChanges,
      isLeekDuckUpcoming: false,
      latestDate: g.latestDate,
      firstDate: g.firstDate,
      pve,
      pvp,
      plusPowersByLevel: procMove && g.isPlusMove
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
      changes: g.changes.sort((a, b) => b.date.localeCompare(a.date)),
    });
  }

  // Merge upcoming / active LeekDuck Featured Attack events (e.g. Charcadet CD: Armor Cannon & Bitter Blade, Treecko CD: Frenzy Plant)
  for (const page of Object.values(parsedPages)) {
    for (const atk of page.featuredAttacks || []) {
      const key = normalizeLookupKey(atk.moveName);
      if (!key) continue;

      const resolved = atk.recipientName ? resolvePokemonByDisplayName(atk.recipientName, pokemon) : null;
      const inferredElement =
        atk.element ||
        (resolved?.pokemon?.types?.[0] || "normal");
      const existingEntry = entries.find((e) => normalizeLookupKey(e.moveName) === key);

      if (existingEntry) {
        if (resolved) {
          const alreadyPredicted = existingEntry.possibleRecipients.some(
            (r) => r.pokemonId === resolved.pokemon.id
          );
          if (!alreadyPredicted) {
            existingEntry.possibleRecipients.push({
              pokemonId: resolved.pokemon.id,
              pokedexNumber: resolved.pokemon.pokedexNumber,
              name: resolved.displayName,
              types: resolved.pokemon.types || [],
              spriteUrl: resolved.pokemon.customSpriteUrl || null,
              releaseStatus: resolved.pokemon.releaseStatus,
              isMega: Boolean(resolved.pokemon.isMega),
              confidence: "Featured",
              source: "LeekDuck Event",
              sourceUrl: page.eventUrl,
              eventDate: page.start ? String(page.start).slice(0, 10) : null,
              reason: `${page.eventName} Featured Attack`,
              score: 200,
            });
          }
        }
        continue;
      }

      if (seenMoveKeys.has(key)) continue;
      seenMoveKeys.add(key);

      const procMove = processedMovesByKey.get(key) || null;
      const eventDate = page.start ? String(page.start).slice(0, 10) : "2027-01-01";
      const possible = [];
      if (resolved) {
        possible.push({
          pokemonId: resolved.pokemon.id,
          pokedexNumber: resolved.pokemon.pokedexNumber,
          name: resolved.displayName,
          types: resolved.pokemon.types || [],
          spriteUrl: resolved.pokemon.customSpriteUrl || null,
          releaseStatus: resolved.pokemon.releaseStatus,
          isMega: Boolean(resolved.pokemon.isMega),
          confidence: "Featured",
          source: "LeekDuck",
          sourceUrl: page.eventUrl,
          eventDate,
          reason: `${page.eventName} (${eventDate})`,
          score: 260,
        });
      }

      entries.push({
        id: procMove?.id || `ld-${key}`,
        moveId: null,
        moveName: atk.moveName,
        moveType: procMove?.moveType || "charged",
        element: procMove?.type || inferredElement,
        isPlusMove: /\+$/.test(atk.moveName),
        isNewMove: !procMove,
        hasLearnChanges: false,
        hasStatChanges: false,
        isLeekDuckUpcoming: true,
        latestDate: eventDate,
        firstDate: eventDate,
        pve: procMove
          ? {
              power: procMove.power,
              energyDelta: procMove.energyDelta,
              durationMs: procMove.durationMs,
              dps: procMove.dps,
              chargeBars: procMove.chargeBars,
            }
          : atk.pvePower
          ? { power: atk.pvePower, energyDelta: null, durationMs: null, dps: null, chargeBars: null }
          : null,
        pvp:
          atk.pvpPower || atk.effect
            ? {
                power: atk.pvpPower,
                energyDelta: null,
                turns: null,
                effect: atk.effect,
              }
            : null,
        plusPowersByLevel: null,
        confirmedRecipients: [],
        possibleRecipients: possible,
        sourceUrl: page.eventUrl,
        changes: [
          {
            date: eventDate,
            displayDate: eventDate,
            category: "LeekDuck Featured Attack",
            summary: atk.summary || `${page.eventName} Featured Attack`,
          },
        ],
      });
    }
  }

  // Sort: newest changes & LeekDuck upcoming moves first, Plus Moves highlighted naturally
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
      predictedOrUpcomingCount: entries.filter((e) => e.possibleRecipients.length > 0 || e.isLeekDuckUpcoming).length,
      statRebalancesCount: entries.filter((e) => e.hasStatChanges).length,
    },
    leekDuckMegaSignals: leekDuckMegaSignals.map((sig) => {
      const resolved = resolvePokemonByDisplayName(sig.megaName, pokemon);
      return {
        ...sig,
        pokedexNumber: resolved?.pokemon?.pokedexNumber || null,
        pokemonId: resolved?.pokemon?.id || null,
        types: resolved?.pokemon?.types || [],
        hasPlusMove: Boolean(resolved?.pokemon?.megaData?.plusMove),
        plusMoveName: resolved?.pokemon?.megaData?.plusMove?.name || null,
      };
    }),
    leekDuckEventCache: parsedPages,
    entries,
  };

  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log(
    `✅ Updated move_pool.json (${entries.length} moves: ${payload.summary.plusMovesCount} Plus Moves, ${payload.summary.predictedOrUpcomingCount} LeekDuck-linked/predicted)`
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
