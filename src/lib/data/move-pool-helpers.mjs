/**
 * Pure-JS helpers shared between build-time Move Pool generation
 * (`scripts/generate-move-pool.mjs`) and client-side live enrichment (`src/lib/data/live.ts`).
 *
 * Extracts featured attacks and Mega debuts from LeekDuck resources and matches unconfirmed
 * Plus Moves (+) to likely Pokémon candidates.
 */

import { decodeHtmlText } from "./leekduck-parser.mjs";

const VALID_TYPES = new Set([
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
]);

export function normalizeLookupKey(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9+]/g, "");
}

function cleanPokemonSubjectName(rawName) {
  return String(rawName || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse a LeekDuck event HTML page for:
 * - Featured Attack sections (`<h2 id="featured-attack(s)">` + `<h3>Move</h3><ul>...`)
 * - Mega Evolution debuts / Super Mega Raid mentions (`Mega <Pokemon>`)
 */
export function parseLeekDuckEventPage(html, eventMeta = {}) {
  if (!html || typeof html !== "string") {
    return { featuredAttacks: [], megaSubjects: [], isSuperMega: false };
  }

  const featuredAttacks = [];
  const featMatch = html.match(
    /<h2[^>]*id=["']featured-attacks?["'][^>]*>([\s\S]*?)(?=<h2[^>]*class=["'][^"']*event-section-header|$)/i
  );

  if (featMatch) {
    const block = featMatch[1];
    // Extract prose before the first <h3> (typically mentions which Pokémon evolves/gets the move)
    const firstH3Idx = block.search(/<h3\b/i);
    const introText = decodeHtmlText(firstH3Idx >= 0 ? block.slice(0, firstH3Idx) : block);

    const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>\s*(<ul[\s\S]*?<\/ul>)?/gi;
    let m;
    while ((m = h3Regex.exec(block)) !== null) {
      const headingRaw = decodeHtmlText(m[1]);
      const typeInParens = headingRaw.match(/\(([A-Za-z]+)-type\)/i);
      const element = typeInParens && VALID_TYPES.has(typeInParens[1].toLowerCase())
        ? typeInParens[1].toLowerCase()
        : null;
      const moveName = headingRaw.replace(/\([^)]*\)/g, "").trim();
      if (!moveName) continue;

      const ulText = decodeHtmlText(m[2] || "");
      const pvpPowerMatch =
        ulText.match(/Trainer Battles[^.0-9]*?(\d+)\s*power/i) ||
        ulText.match(/(\d+)\s*power[^.]*Trainer Battles/i);
      const pvePowerMatch =
        ulText.match(/Gyms and raids[^.0-9]*?(\d+)\s*power/i) ||
        ulText.match(/(\d+)\s*power[^.]*Gyms and raids/i);

      // Extract paired Pokémon name near "get/or a(n) <Pokemon> that knows ... <Move>"
      const escapedMove = moveName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pairRegex = new RegExp(
        `(?:get(?:ting)?|obtain|or)\\s+an?\\s+([A-Z][A-Za-z0-9'’.-]+(?:\\s+[A-Z][A-Za-z0-9'’.-]+)?)\\s+that\\s+knows[^.!?]{0,60}?\\b${escapedMove}\\b`,
        "i"
      );
      const pairMatch = introText.match(pairRegex);

      const effectMatch = ulText.match(/(?:lowers|raises)\s+the\s+user[^.;]+/i);

      featuredAttacks.push({
        moveName,
        element,
        recipientName: pairMatch ? cleanPokemonSubjectName(pairMatch[1]) : null,
        pvePower: pvePowerMatch ? parseInt(pvePowerMatch[1], 10) : null,
        pvpPower: pvpPowerMatch ? parseInt(pvpPowerMatch[1], 10) : null,
        effect: effectMatch ? effectMatch[0].trim() : null,
        summary: ulText || introText,
      });
    }
  }

  // Extract Mega Evolution subjects & Super Mega signal across meta description + body
  const plain = decodeHtmlText(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
  );
  const titleAndDesc = `${eventMeta.name || ""} ${plain.slice(0, 4500)}`;
  const isSuperMega = /super\s+mega\s+raid/i.test(titleAndDesc);

  const IGNORED_MEGA_WORDS = /^Mega\s+(Raids?|Evolving|Evolved|Energy|Level|Levels|Pokemon|Pokémon|Edition|Evolution|Catch|Battle|Candy|Cup|Hour|Day|Tier|Boost|Master|Super|Stone|XL)$/i;
  const megaSet = new Set();
  const megaRegex = /\bMega\s+([A-Z][a-zA-Z0-9'-]+(?:\s+[XY])?)\b/g;
  let mm;
  while ((mm = megaRegex.exec(titleAndDesc)) !== null) {
    const candidate = `Mega ${mm[1]}`.trim();
    if (IGNORED_MEGA_WORDS.test(candidate)) {
      continue;
    }
    megaSet.add(candidate);
  }

  // Also catch "<Species> Super Mega Raid Day" when headline names the base Pokémon
  const raidDayMatch = String(eventMeta.name || "").match(
    /^([A-Z][a-zA-Z0-9'-]+)\s+Super\s+Mega\s+Raid\s+Day/i
  );
  if (raidDayMatch) {
    megaSet.add(`Mega ${raidDayMatch[1]}`);
  }

  return {
    featuredAttacks,
    megaSubjects: Array.from(megaSet),
    isSuperMega,
  };
}

/**
 * Find the best Pokédex record in `pokemonList` for a LeekDuck display name (e.g. "Mega Froslass",
 * "Mega Falinks", "Armarouge", "Sceptile"). If an unreleased Mega isn't in `pokemon.json` yet,
 * falls back cleanly to its base species record while preserving the requested Mega display name.
 */
export function resolvePokemonByDisplayName(displayName, pokemonList) {
  if (!displayName || !Array.isArray(pokemonList) || pokemonList.length === 0) return null;

  const clean = cleanPokemonSubjectName(displayName);
  const isMegaReq = /^Mega\s+/i.test(clean);
  const baseQuery = clean.replace(/^Mega\s+/i, "").trim().toLowerCase();
  const fullKey = normalizeLookupKey(clean);
  const baseKey = normalizeLookupKey(baseQuery);

  // 1. Exact ID / exact name match first
  const exact = pokemonList.find(
    (p) =>
      normalizeLookupKey(p.name) === fullKey ||
      normalizeLookupKey(p.id) === fullKey
  );
  if (exact) {
    return {
      pokemon: exact,
      displayName: exact.name,
      isExactForm: true,
    };
  }

  // 2. If asking for a Mega form whose Mega template isn't in GameMaster yet (e.g. Mega Froslass)
  if (isMegaReq) {
    const megaForm = pokemonList.find(
      (p) =>
        p.isMega &&
        (normalizeLookupKey(p.baseName) === baseKey ||
          normalizeLookupKey(p.name) === normalizeLookupKey(`Mega ${baseQuery}`))
    );
    if (megaForm) {
      return {
        pokemon: megaForm,
        displayName: megaForm.name,
        isExactForm: true,
      };
    }

    const baseForm = pokemonList.find(
      (p) =>
        !p.isMega &&
        !p.isShadow &&
        !p.isDynamax &&
        !p.isGigantamax &&
        (normalizeLookupKey(p.name) === baseKey ||
          normalizeLookupKey(p.baseName) === baseKey)
    );
    if (baseForm) {
      return {
        pokemon: baseForm,
        displayName: clean,
        isExactForm: false,
      };
    }
  }

  // 3. Regular species match (prefer released base form)
  const regular = pokemonList.find(
    (p) =>
      !p.isMega &&
      !p.isShadow &&
      !p.isDynamax &&
      !p.isGigantamax &&
      (normalizeLookupKey(p.name) === baseKey ||
        normalizeLookupKey(p.baseName) === baseKey ||
        normalizeLookupKey(p.id) === baseKey)
  );
  if (regular) {
    return {
      pokemon: regular,
      displayName: regular.name,
      isExactForm: true,
    };
  }

  return null;
}

/**
 * Extract active/upcoming Mega & Super Mega event signals from LeekDuck events,
 * raid bosses, and parsed event pages.
 * @param {{ events?: Array<Record<string, any>>; raidBosses?: Record<string, any> | null; parsedEventPages?: Record<string, any>; nowMs?: number }} params
 */
export function collectLeekDuckMegaSignals({
  events,
  raidBosses = null,
  parsedEventPages,
  nowMs = Date.now(),
}) {
  const safeParsed = parsedEventPages || {};
  const signalsByName = new Map();
  const minWindowMs = nowMs - 14 * 24 * 60 * 60 * 1000; // include recent 14 days & all upcoming
  const maxWindowMs = nowMs + 75 * 24 * 60 * 60 * 1000;

  const upsertSignal = (megaName, info) => {
    const key = normalizeLookupKey(megaName);
    if (!key) return;
    const prev = signalsByName.get(key);
    if (!prev || info.priority > prev.priority) {
      signalsByName.set(key, { megaName, ...info });
    }
  };

  if (Array.isArray(events)) {
    for (const ev of events) {
      if (!ev || !ev.name) continue;
      const startMs = ev.start ? Date.parse(ev.start) : null;
      const endMs = ev.end ? Date.parse(ev.end) : startMs;
      if (endMs && endMs < minWindowMs) continue;
      if (startMs && startMs > maxWindowMs) continue;

      if (ev.eventType === "go-battle-league") continue;

      const parsed = safeParsed[ev.eventID] || {};
      const isSuperMega = Boolean(
        parsed.isSuperMega || /super\s+mega/i.test(String(ev.name))
      );
      const isMegaEvent =
        isSuperMega ||
        ev.eventType === "raid-day" ||
        /\bmega\b/i.test(ev.name);

      if (!isMegaEvent) continue;

      const IGNORED_MEGA_TITLES = /^Mega\s+(Raids?|Evolving|Evolved|Energy|Level|Levels|Pokemon|Pokémon|Edition|Evolution|Catch|Battle|Candy|Cup|Hour|Day|Tier|Boost|Master|Super|Stone|XL)$/i;
      const megaNames = new Set(parsed.megaSubjects || []);
      const titleMegaMatch = String(ev.name).match(/\bMega\s+([A-Z][a-zA-Z0-9'-]+(?:\s+[XY])?)/g);
      if (titleMegaMatch) {
        for (const m of titleMegaMatch) {
          const clean = m.trim();
          if (!IGNORED_MEGA_TITLES.test(clean)) megaNames.add(clean);
        }
      }
      const superTitleMatch = String(ev.name).match(/^([A-Z][a-zA-Z0-9'-]+)\s+Super\s+Mega/i);
      if (superTitleMatch) {
        megaNames.add(`Mega ${superTitleMatch[1]}`);
      }
      for (const boss of ev.extraData?.raidbattles?.bosses || []) {
        if (boss?.name && /^Mega\s+/i.test(boss.name)) megaNames.add(boss.name.trim());
      }

      const priority = isSuperMega
        ? 300
        : ev.eventType === "raid-day"
        ? 250
        : 150;

      for (const megaName of megaNames) {
        upsertSignal(megaName, {
          priority,
          isSuperMega,
          eventName: ev.name,
          eventId: ev.eventID,
          eventUrl: ev.link || `https://leekduck.com/events/${ev.eventID}/`,
          start: ev.start || null,
          end: ev.end || null,
          source: "LeekDuck Event",
        });
      }
    }
  }

  // Also inspect current active Mega Raids from raid_bosses.json
  const megaBossList = Array.isArray(raidBosses?.["Mega Raids"])
    ? raidBosses["Mega Raids"]
    : [];
  for (const boss of megaBossList) {
    if (!boss?.name || !/^Mega\s+/i.test(boss.name)) continue;
    upsertSignal(boss.name.trim(), {
      priority: 120,
      isSuperMega: false,
      eventName: raidBosses?._rotations?.[0]?.title || "Active Mega Raids",
      eventId: raidBosses?._rotations?.[0]?.slug || "active-mega-raids",
      eventUrl: "https://leekduck.com/raid-bosses/",
      start: null,
      end: null,
      source: "LeekDuck Mega Raids",
    });
  }

  return Array.from(signalsByName.values()).sort((a, b) => b.priority - a.priority);
}

/**
 * Predict likely Pokémon recipients for a new/unconfirmed Mega Plus Move (+) using:
 * 1) Active/upcoming LeekDuck Super Mega Raid Days / Mega Debuts / Mega Raids whose types match
 *    the Plus Move element and who lack a confirmed Plus Move.
 * 2) Existing Mega forms (in Game Master) that already learn the base move and lack a Plus Move.
 * @param {{ moveName: string; element: string; baseMoveName?: string; pokemonList: any[]; leekDuckMegaSignals: any[] }} params
 */
export function predictPlusMoveRecipients({
  moveName,
  element,
  baseMoveName,
  pokemonList,
  leekDuckMegaSignals,
}) {
  if (!moveName || !element || !Array.isArray(pokemonList)) return [];
  const signalsList = Array.isArray(leekDuckMegaSignals) ? leekDuckMegaSignals : [];

  const candidates = [];
  const seenPokemonKeys = new Set();
  const baseMoveNorm = normalizeLookupKey(baseMoveName || String(moveName).replace(/\s*\+\s*$/, ""));
  const moveTypeLower = String(element).toLowerCase();

  // 1. LeekDuck active / upcoming Mega & Super Mega signals
  for (const sig of signalsList) {
    const resolved = resolvePokemonByDisplayName(sig.megaName, pokemonList);
    if (!resolved) continue;
    const { pokemon, displayName, isExactForm } = resolved;

    // Skip Megas that already have a confirmed different Plus Move attached
    if (pokemon.megaData?.plusMove) continue;

    const types = Array.isArray(pokemon.types) ? pokemon.types : [];
    const typeMatch = types.includes(moveTypeLower);
    const knowsBaseMove =
      baseMoveNorm &&
      [...(pokemon.chargedMoveIds || []), ...(pokemon.eliteChargedMoveIds || [])].some((id) => {
        const nk = normalizeLookupKey(id);
        return nk === baseMoveNorm || nk.startsWith(baseMoveNorm);
      });

    if (!typeMatch && !knowsBaseMove) continue;

    let score = sig.priority;
    if (sig.isSuperMega) score += 150;
    if (typeMatch) score += 80;
    if (types[0] === moveTypeLower) score += 25;
    if (knowsBaseMove) score += 60;

    const key = normalizeLookupKey(displayName);
    if (seenPokemonKeys.has(key)) continue;
    seenPokemonKeys.add(key);

    const reasons = [];
    reasons.push(`LeekDuck: ${sig.eventName}`);
    if (sig.isSuperMega) reasons.push("Super Mega Raid Debut");
    if (knowsBaseMove) reasons.push(`Knows ${baseMoveName}`);
    if (typeMatch) reasons.push(`${moveTypeLower.charAt(0).toUpperCase() + moveTypeLower.slice(1)}-type match`);

    candidates.push({
      pokemonId: pokemon.id,
      pokedexNumber: pokemon.pokedexNumber,
      name: displayName,
      types,
      spriteUrl: pokemon.customSpriteUrl || null,
      releaseStatus: isExactForm ? pokemon.releaseStatus : "upcoming",
      isMega: true,
      confidence: sig.isSuperMega || knowsBaseMove ? "High" : "Likely",
      source: "LeekDuck",
      sourceUrl: sig.eventUrl,
      eventDate: sig.start ? String(sig.start).slice(0, 10) : null,
      reason: reasons.join(" • "),
      score,
    });
  }

  // 2. Fallback / secondary learnset candidates: Mega forms that already learn the base move
  //    and do not have a confirmed Plus Move yet.
  for (const p of pokemonList) {
    if (!p.isMega || p.megaData?.plusMove) continue;
    const types = Array.isArray(p.types) ? p.types : [];
    const knowsBaseMove =
      baseMoveNorm &&
      [...(p.chargedMoveIds || []), ...(p.eliteChargedMoveIds || [])].some((id) => {
        const nk = normalizeLookupKey(id);
        return nk === baseMoveNorm || (nk.startsWith(baseMoveNorm) && (nk === baseMoveNorm + moveTypeLower || types.includes(moveTypeLower)));
      });
    if (!knowsBaseMove) continue;

    const key = normalizeLookupKey(p.name);
    if (seenPokemonKeys.has(key)) continue;
    seenPokemonKeys.add(key);

    candidates.push({
      pokemonId: p.id,
      pokedexNumber: p.pokedexNumber,
      name: p.name,
      types: p.types || [],
      spriteUrl: p.customSpriteUrl || null,
      releaseStatus: p.releaseStatus,
      isMega: true,
      confidence: "Candidate",
      source: "Learnset Match",
      sourceUrl: null,
      eventDate: null,
      reason: `Already learns ${baseMoveName} and has no Plus Move yet`,
      score: 90,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.pokedexNumber - b.pokedexNumber);
  return candidates.slice(0, 6);
}
