/**
 * Automatically discover and ingest post-GameMaster Mega Evolutions from:
 * 1) GameInfo move updates (`src/data/gameinfo-move-changes.json` `usedBy` & `targets`)
 * 2) GameInfo listing pages (`/en/pokemon/list`, `/en/pokemon/list/best-raid-attackers`)
 * 3) LeekDuck live events & raid bosses (`public/data/live/events.json`, `raid_bosses.json`)
 * 4) PvPoke (`src/data/GAME_MASTER_PVPOKE.json`)
 *
 * Fetches exact Pokémon GO stats, types, height, weight, and moves from GameInfo
 * (`/en/pokemon/<dex>-<slug>/mega-evolution(-[xy])?`) and official artwork ID from PokeAPI
 * (`/api/v2/pokemon/<slug>-mega(-[xy])?`), writing `src/data/gameinfo-megas.json`.
 *
 * Gracefully preserves existing cache on network failures so builds never break offline.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { toCanonicalMoveId } from "./lib/live-move-sync.mjs";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "gameinfo-megas.json");
const GM_PATH = join(ROOT, "src", "data", "GAME_MASTER.json");
const GI_CHANGES_PATH = join(ROOT, "src", "data", "gameinfo-move-changes.json");
const PVPOKE_PATH = join(ROOT, "src", "data", "GAME_MASTER_PVPOKE.json");
const EVENTS_PATH = join(ROOT, "public", "data", "live", "events.json");
const RAIDS_PATH = join(ROOT, "public", "data", "live", "raid_bosses.json");
const POKEMON_PATH = join(ROOT, "public", "data", "processed", "pokemon.json");

const BASE_GI_URL = "https://pokemon.gameinfo.io";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; go-companion-sync/1.0)",
  Accept: "text/html,application/json",
};

const VALID_TYPES = new Set([
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
]);

const IGNORED_MEGA_WORDS = /^Mega\s+(Raids?|Evolving|Evolved|Energy|Level|Levels|Pokemon|Pokémon|Edition|Evolution|Catch|Battle|Candy|Cup|Hour|Day|Tier|Boost|Master|Super|Stone|XL)$/i;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function safeReadJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWithTimeout(url, asJson = false, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return asJson ? await res.json() : await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Determine all Mega Evolution keys already present inside PokeMiners `GAME_MASTER.json`. */
function collectGameMasterMegas(gm) {
  const gmMegas = new Set();
  if (!Array.isArray(gm)) return gmMegas;

  for (const item of gm) {
    const id = item?.templateId || "";
    const ps = item?.data?.pokemonSettings;
    if (!ps) continue;
    const baseName = String(ps.pokemonId || "").toUpperCase();
    const dexMatch = id.match(/^V(\d{4})_POKEMON_/);
    const dex = dexMatch ? parseInt(dexMatch[1], 10) : null;
    if (!dex) continue;

    for (const te of ps.tempEvoOverrides || []) {
      const evoId = String(te.tempEvoId || "").toUpperCase();
      if (!evoId.includes("MEGA") && !evoId.includes("PRIMAL")) continue;
      if (evoId.includes("MEGA_X")) gmMegas.add(`${dex}:mega_x`);
      else if (evoId.includes("MEGA_Y")) gmMegas.add(`${dex}:mega_y`);
      else if (evoId.includes("MEGA")) gmMegas.add(`${dex}:mega`);
      else if (evoId.includes("PRIMAL")) gmMegas.add(`${dex}:primal`);
      if (baseName) gmMegas.add(`${baseName}:${evoId.replace(/^TEMP_EVOLUTION_/, "")}`);
    }
  }
  return gmMegas;
}

/** Build a lookup from base name / slug -> `{ dexNumber, slug, baseId, pokemonId }`. */
function buildBaseSpeciesLookup(pokemonList) {
  const byName = new Map();
  const byDex = new Map();
  for (const p of pokemonList || []) {
    if (!p || p.isMega || p.isShadow || p.isDynamax || p.isGigantamax) continue;
    if (!byDex.has(p.pokedexNumber)) {
      const baseSlug = String(p.baseName || p.name || p.id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const info = {
        dexNumber: p.pokedexNumber,
        slug: baseSlug,
        baseId: p.id,
        pokemonId: baseSlug.replace(/-/g, "_").toUpperCase(),
      };
      byDex.set(p.pokedexNumber, info);
      byName.set(baseSlug.replace(/-/g, ""), info);
      byName.set(String(p.name || "").toLowerCase().replace(/[^a-z0-9]+/g, ""), info);
    }
  }
  return { byName, byDex };
}

function formSlugToSuffix(formSlug) {
  const f = String(formSlug || "").toLowerCase();
  if (f === "mega-evolution-x" || f === "mega-x" || f === "mega_x") {
    return { formSlug: "mega-evolution-x", formSuffix: "MEGA_X", keySuffix: "mega_x", pokeApiSuffix: "mega-x" };
  }
  if (f === "mega-evolution-y" || f === "mega-y" || f === "mega_y") {
    return { formSlug: "mega-evolution-y", formSuffix: "MEGA_Y", keySuffix: "mega_y", pokeApiSuffix: "mega-y" };
  }
  return { formSlug: "mega-evolution", formSuffix: "MEGA", keySuffix: "mega", pokeApiSuffix: "mega" };
}

function extractMegaLinksFromHtml(html) {
  const found = [];
  const re = /\/en\/pokemon\/(\d+)-([a-z0-9-]+)\/(mega-evolution(?:-[xy])?)(?=["'?#/\s]|$)/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    found.push({
      dexNumber: parseInt(m[1], 10),
      slug: m[2].toLowerCase(),
      formSlug: m[3].toLowerCase(),
    });
  }
  return found;
}

/** Parse exact GO stats, types, size, and Fast/Charged moves from a GameInfo Mega page. */
function parseGameInfoMegaHtml(html) {
  const h1Idx = html.indexOf("<h1");
  const headerSlice = h1Idx >= 0 ? html.slice(h1Idx, h1Idx + 2500) : html.slice(0, 2500);
  const heroTypes = [];
  for (const m of headerSlice.matchAll(/pokemon-type-([a-z]+)/gi)) {
    const t = m[1].toLowerCase();
    if (VALID_TYPES.has(t) && !heroTypes.includes(t)) {
      heroTypes.push(t);
    }
    if (heroTypes.length >= 2) break;
  }

  const plain = stripHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
  );

  const statsMatch = plain.match(/Base stats\s+Attack\s+(\d+)\s+Defense\s+(\d+)\s+Stamina\s+(\d+)/i);
  const sizeMatch = plain.match(/Height\s+([\d.]+)\s*m\s+Weight\s+([\d.]+)\s*kg/i);

  const movesIdx = html.indexOf("<h2>All moves</h2>");
  const movesSlice = movesIdx >= 0 ? html.slice(movesIdx, movesIdx + 18000) : "";
  const fastIdx = movesSlice.search(/Fast Attack/i);
  const chgIdx = movesSlice.search(/Charged Attack/i);
  const fastHtml = fastIdx >= 0 && chgIdx > fastIdx ? movesSlice.slice(fastIdx, chgIdx) : "";
  let chgHtml = chgIdx >= 0 ? movesSlice.slice(chgIdx) : "";
  const endHeading = chgHtml.search(/<h2\b/i);
  if (endHeading > 0) chgHtml = chgHtml.slice(0, endHeading);

  const extractMoves = (frag) => {
    const map = new Map();
    const re = /href="\/en\/moves\/(\d+)-([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(frag)) !== null) {
      const cleanName = stripHtml(
        m[3].replace(/<span[^>]*class="[^"]*move-info[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "")
      );
      if (cleanName && !map.has(m[1])) map.set(m[1], cleanName);
    }
    return Array.from(map.values());
  };

  const fastNames = extractMoves(fastHtml);
  const fastNameSet = new Set(fastNames.map((n) => n.toLowerCase()));
  const chargedNames = extractMoves(chgHtml).filter(
    (n) => !fastNameSet.has(n.toLowerCase()) && !/^(Return|Frustration)$/i.test(n)
  );

  const fastMoveIds = fastNames.map((n) => toCanonicalMoveId(n, true));
  const chargedMoveIds = chargedNames.map((n) => toCanonicalMoveId(n, false));
  const specialMoveIds = chargedNames
    .filter((n) => n.endsWith("+"))
    .map((n) => toCanonicalMoveId(n, false));

  return {
    types: heroTypes,
    baseAttack: statsMatch ? parseInt(statsMatch[1], 10) : 0,
    baseDefense: statsMatch ? parseInt(statsMatch[2], 10) : 0,
    baseStamina: statsMatch ? parseInt(statsMatch[3], 10) : 0,
    height: sizeMatch ? parseFloat(sizeMatch[1]) : 0,
    weight: sizeMatch ? parseFloat(sizeMatch[2]) : 0,
    fastMoveIds,
    chargedMoveIds,
    specialMoveIds,
  };
}

async function fetchPokeApiArtworkId(slug, pokeApiSuffix) {
  const candidates = [`${slug}-${pokeApiSuffix}`];
  for (const name of candidates) {
    try {
      const data = await fetchWithTimeout(`https://pokeapi.co/api/v2/pokemon/${name}`, true, 8000);
      if (Number.isFinite(data?.id)) {
        return {
          artworkId: data.id,
          height: typeof data.height === "number" ? data.height / 10 : 0,
          weight: typeof data.weight === "number" ? data.weight / 10 : 0,
        };
      }
    } catch {
      // Ignore if PokeAPI does not yet have this Mega form
    }
  }
  return { artworkId: null, height: 0, weight: 0 };
}

async function main() {
  console.log("Auto-discovering post-GameMaster Mega Evolutions...");

  const existingFile = safeReadJson(OUTPUT_PATH, { megas: [] });
  const existingByKey = new Map();
  for (const entry of existingFile?.megas || []) {
    if (entry?.pokedexNumber && entry?.formSuffix) {
      existingByKey.set(`${entry.pokedexNumber}:${entry.formSuffix.toLowerCase()}`, entry);
    }
  }

  const gm = safeReadJson(GM_PATH, []);
  const gmMegas = collectGameMasterMegas(gm);
  const giChanges = safeReadJson(GI_CHANGES_PATH, { moveDetails: {}, changes: [] });
  const pvpoke = safeReadJson(PVPOKE_PATH, { pokemon: [] });
  const events = safeReadJson(EVENTS_PATH, []);
  const raidBosses = safeReadJson(RAIDS_PATH, {});
  const pokemonList = safeReadJson(POKEMON_PATH, []);
  const { byName, byDex } = buildBaseSpeciesLookup(pokemonList);

  const candidates = new Map();
  const addCandidate = (dexNumber, slug, formSlug, sourceLabel) => {
    if (!Number.isFinite(dexNumber) || !slug) return;
    const norm = formSlugToSuffix(formSlug);
    const gmKey = `${dexNumber}:${norm.keySuffix}`;
    if (gmMegas.has(gmKey)) return; // Already natively present in GAME_MASTER.json
    if (!candidates.has(gmKey)) {
      const base = byDex.get(dexNumber);
      candidates.set(gmKey, {
        dexNumber,
        slug: slug.toLowerCase(),
        baseId: base?.baseId || slug.toLowerCase(),
        pokemonId: base?.pokemonId || slug.toUpperCase().replace(/-/g, "_"),
        ...norm,
        sources: [sourceLabel],
      });
    } else if (!candidates.get(gmKey).sources.includes(sourceLabel)) {
      candidates.get(gmKey).sources.push(sourceLabel);
    }
  };

  // 1) GameInfo moveDetails.usedBy & changes.targets
  for (const d of Object.values(giChanges?.moveDetails || {})) {
    for (const u of d?.usedBy || []) {
      if (u?.formSlug && u.formSlug.includes("mega")) {
        addCandidate(u.dexNumber, u.slug, u.formSlug, "gameinfo-moves");
      }
    }
  }
  for (const ch of giChanges?.changes || []) {
    for (const t of ch?.targets || []) {
      if (t?.formSlug && t.formSlug.includes("mega")) {
        addCandidate(t.dexNumber, t.slug, t.formSlug, "gameinfo-changes");
      }
    }
  }

  // 2) PvPoke Mega entries
  for (const mon of pvpoke?.pokemon || []) {
    const sid = String(mon?.speciesId || "").toLowerCase();
    const m = sid.match(/^([a-z0-9_]+)_(mega(?:_[xy])?)$/);
    if (!m) continue;
    const baseKey = m[1].replace(/[^a-z0-9]+/g, "");
    const base = byName.get(baseKey);
    if (base) addCandidate(base.dexNumber, base.slug, m[2], "pvpoke");
  }

  // 3) LeekDuck Events & Raid Bosses
  const addMegaDisplayName = (rawName, src) => {
    const clean = String(rawName || "").trim();
    if (!/^Mega\s+/i.test(clean) || IGNORED_MEGA_WORDS.test(clean)) return;
    const m = clean.match(/^Mega\s+([A-Za-z0-9'-]+)(?:\s+([XY]))?$/i);
    if (!m) return;
    const base = byName.get(m[1].toLowerCase().replace(/[^a-z0-9]+/g, ""));
    if (!base) return;
    const fSlug = m[2] ? `mega-evolution-${m[2].toLowerCase()}` : "mega-evolution";
    addCandidate(base.dexNumber, base.slug, fSlug, src);
  };

  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.eventType === "go-battle-league") continue;
    const titleMatches = String(ev?.name || "").match(/\bMega\s+[A-Z][a-zA-Z0-9'-]+(?:\s+[XY])?/g) || [];
    for (const tm of titleMatches) addMegaDisplayName(tm, "leekduck");
    const smMatch = String(ev?.name || "").match(/^([A-Z][a-zA-Z0-9'-]+)\s+Super\s+Mega/i);
    if (smMatch) addMegaDisplayName(`Mega ${smMatch[1]}`, "leekduck");
    for (const boss of ev?.extraData?.raidbattles?.bosses || []) {
      addMegaDisplayName(boss?.name, "leekduck");
    }
  }
  for (const boss of Array.isArray(raidBosses?.["Mega Raids"]) ? raidBosses["Mega Raids"] : []) {
    addMegaDisplayName(boss?.name, "leekduck");
  }

  // 4) GameInfo public Mega list pages
  let networkOk = false;
  for (const listUrl of [
    `${BASE_GI_URL}/en/pokemon/list`,
    `${BASE_GI_URL}/en/pokemon/list/best-raid-attackers`,
  ]) {
    try {
      const html = await fetchWithTimeout(listUrl, false, 10000);
      networkOk = true;
      for (const link of extractMegaLinksFromHtml(html)) {
        addCandidate(link.dexNumber, link.slug, link.formSlug, "gameinfo-list");
      }
    } catch (err) {
      console.warn(`   ⚠️  Skipped ${listUrl} (${err instanceof Error ? err.message : String(err)})`);
    }
  }

  console.log(`   Found ${candidates.size} post-GameMaster Mega candidate(s).`);

  const nowMs = Date.now();
  const megasOut = new Map(existingByKey);
  let fetched = 0;
  let skippedFresh = 0;
  let failed = 0;

  for (const [key, cand] of candidates.entries()) {
    const cached = megasOut.get(key);
    const cachedAgeMs = cached?.fetchedAt ? nowMs - Date.parse(cached.fetchedAt) : Infinity;
    if (cached && cached.baseAttack > 0 && cached.artworkId && cachedAgeMs < REFRESH_TTL_MS) {
      skippedFresh++;
      continue;
    }

    const giUrl = `${BASE_GI_URL}/en/pokemon/${cand.dexNumber}-${cand.slug}/${cand.formSlug}`;
    try {
      const [giHtml, pokeApiMeta] = await Promise.all([
        fetchWithTimeout(giUrl, false, 10000),
        fetchPokeApiArtworkId(cand.slug, cand.pokeApiSuffix),
      ]);
      networkOk = true;
      const parsed = parseGameInfoMegaHtml(giHtml);

      if (parsed.baseAttack <= 0 || parsed.baseDefense <= 0 || parsed.baseStamina <= 0 || parsed.types.length === 0) {
        console.warn(`   ⚠️  Incomplete stats on ${giUrl}; keeping existing cache if any.`);
        failed++;
        continue;
      }

      megasOut.set(key, {
        pokemonId: cand.pokemonId,
        baseId: cand.baseId,
        pokedexNumber: cand.dexNumber,
        slug: cand.slug,
        formSuffix: cand.formSuffix,
        types: parsed.types,
        baseAttack: parsed.baseAttack,
        baseDefense: parsed.baseDefense,
        baseStamina: parsed.baseStamina,
        height: parsed.height || pokeApiMeta.height || cached?.height || 0,
        weight: parsed.weight || pokeApiMeta.weight || cached?.weight || 0,
        artworkId: pokeApiMeta.artworkId ?? cached?.artworkId ?? null,
        fastMoveIds: parsed.fastMoveIds,
        chargedMoveIds: parsed.chargedMoveIds,
        specialMoveIds: parsed.specialMoveIds,
        sources: cand.sources,
        gameInfoUrl: giUrl,
        fetchedAt: new Date().toISOString(),
      });
      fetched++;
      console.log(
        `   ✅ Ingested Mega #${cand.dexNumber} ${cand.pokemonId}_${cand.formSuffix} (${parsed.baseAttack}/${parsed.baseDefense}/${parsed.baseStamina}, ${parsed.types.join("/")}, artwork=${pokeApiMeta.artworkId ?? "base"})`
      );
    } catch (err) {
      if (!cached) {
        console.warn(`   ⚠️  Could not fetch ${giUrl} (${err instanceof Error ? err.message : String(err)})`);
      }
      failed++;
    }
  }

  if (!networkOk && existingByKey.size > 0) {
    console.warn("⚠️  Network unavailable; keeping existing gameinfo-megas.json.");
    process.exit(0);
  }

  const finalList = Array.from(megasOut.values()).sort(
    (a, b) => a.pokedexNumber - b.pokedexNumber || a.formSuffix.localeCompare(b.formSuffix)
  );

  const dir = join(ROOT, "src", "data");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  writeFileSync(
    OUTPUT_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalMegas: finalList.length,
        megas: finalList,
      },
      null,
      2
    )
  );

  console.log(
    `✅ Saved ${OUTPUT_PATH} (${finalList.length} auto-ingested Megas; ${fetched} fetched, ${skippedFresh} cached, ${failed} skipped/unavailable)`
  );
}

main().catch((err) => {
  console.warn("GameInfo Mega sync failed:", err instanceof Error ? err.message : String(err));
  process.exit(0);
});
