/**
 * Automatically check unreleased Pokémon status against:
 *  - PoGoAPI + Pokémon GameInfo (`"cannot currently be obtained in Pokémon GO"`) for base dexes & special forms
 *  - Bulbapedia `Mega_Evolution_(GO)` for Mega release dates (flags missing or future-dated Megas)
 *  - Bulbapedia `List_of_Shadow_Pokémon_in_Pokémon_GO` for obtainable Shadows (handles Alolan/Galarian/Hisuian/Paldean)
 *
 * Persists `src/data/gameinfo-unreleased.json`. Keeps builds safe offline by preserving
 * existing cached snapshots if network requests fail.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "gameinfo-unreleased.json");
const POKEMON_PATH = join(ROOT, "public", "data", "processed", "pokemon.json");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; go-companion-sync/1.0)" };

const BULBAPEDIA_MEGA_URL =
  "https://bulbapedia.bulbagarden.net/w/api.php?action=parse&page=Mega_Evolution_(GO)&prop=text&format=json";
const BULBAPEDIA_SHADOW_URL =
  "https://bulbapedia.bulbagarden.net/w/api.php?action=parse&page=" +
  encodeURIComponent("List_of_Shadow_Pokémon_in_Pokémon_GO") +
  "&prop=text&format=json";

const EXTRA_SPECIAL_FORMS = [
  { dex: 555, slug: "darmanitan", form: "zen-mode", id: "darmanitan-darmanitan_zen" },
  { dex: 555, slug: "darmanitan", form: "galarian-zen-mode", id: "darmanitan-darmanitan_galarian_zen" },
  { dex: 800, slug: "necrozma", form: "ultra", id: "necrozma-necrozma_ultra" },
  { dex: 890, slug: "eternatus", form: "eternamax", id: "eternatus-eternatus_eternamax" },
];

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/&[^;]+;/g, " ").replace(/\s+/g, " ").trim();
}

function getShadowRegionSuffix(form) {
  const f = String(form || "").toUpperCase();
  if (f.includes("ALOLA")) return "A";
  if (f.includes("GALAR")) return "G";
  if (f.includes("HISUI")) return "H";
  if (f.includes("PALDEA")) return "P";
  return "";
}

function parseBulbapediaMegas(html) {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const megaMap = new Map();
  let lastDex = null;
  let lastDate = null;

  for (const tr of rows) {
    const txt = stripHtml(tr);
    const dexMatch = txt.match(/^#0*(\d{1,4})\s+(Mega\s+[A-Za-z]+(?:\s+[XY])?)\b/);
    const contMatch = !dexMatch ? txt.match(/^(Mega\s+[A-Za-z]+(?:\s+[XY])?)\b/) : null;
    if (!dexMatch && !contMatch) continue;

    // Ignore non-table lines that accidentally start with "Mega "
    if (/^(Mega\s+Energy|Mega\s+Evolution|Mega\s+Level|Mega\s+Raid)/i.test(txt)) continue;

    const dateSort = tr.match(/data-sort-value="(\d{4}-\d{2}-\d{2})"/);
    if (dexMatch) {
      lastDex = Number(dexMatch[1]);
      lastDate = dateSort ? dateSort[1] : null;
      const key = `${lastDex}:${dexMatch[2].toLowerCase().trim()}`;
      megaMap.set(key, lastDate || "UNRELEASED");
    } else if (contMatch && lastDex !== null) {
      const dateVal = dateSort ? dateSort[1] : lastDate;
      const key = `${lastDex}:${contMatch[1].toLowerCase().trim()}`;
      if (!megaMap.has(key)) {
        megaMap.set(key, dateVal || "UNRELEASED");
      }
    }
  }
  return megaMap;
}

function parseBulbapediaReleasedShadows(html) {
  const unobtainIdx = html.search(/id="Unobtainable_Shadow_Pok/i);
  const releasedSection = unobtainIdx >= 0 ? html.slice(0, unobtainIdx) : html;
  const rows = releasedSection.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const releasedKeys = new Set();

  for (const tr of rows) {
    const m = tr.match(/GO0*(\d{1,4})([AGHP])?\.png/);
    if (!m) continue;
    releasedKeys.add(`${Number(m[1])}:${m[2] || ""}`);
  }
  return releasedKeys;
}

function safeReadJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

async function fetchWithTimeout(url, asJson = false, timeoutMs = 8000) {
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

async function main() {
  console.log("Checking unreleased Pokémon status (PoGoAPI + GameInfo)...");
  const existing = safeReadJson(OUTPUT_PATH, null);

  try {
    const poGoReleased = await fetchWithTimeout("https://pogoapi.net/api/v1/released_pokemon.json", true, 10000);
    const releasedDex = new Set(Object.keys(poGoReleased || {}).map(Number));
    const pokemon = safeReadJson(POKEMON_PATH, []);

    const toCheck = new Map();
    for (const p of pokemon) {
      if (!p || p.isShadow || p.isDynamax || p.isGigantamax || p.isMega || p.pokedexNumber <= 0) continue;
      if (!releasedDex.has(p.pokedexNumber) && !toCheck.has(p.pokedexNumber)) {
        const slug = String(p.baseName || p.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        toCheck.set(p.pokedexNumber, { dex: p.pokedexNumber, slug });
      }
    }

    const unreleasedDexes = [];
    const list = Array.from(toCheck.values());
    for (let i = 0; i < list.length; i += 6) {
      const batch = list.slice(i, i + 6);
      await Promise.all(
        batch.map(async (item) => {
          try {
            const html = await fetchWithTimeout(
              `https://pokemon.gameinfo.io/en/pokemon/${item.dex}-${item.slug}`,
              false,
              8000
            );
            if (/cannot currently be obtained in Pok/i.test(html)) {
              unreleasedDexes.push(item.dex);
            }
          } catch {
            // Skip individual transient errors
          }
        })
      );
    }

    const unreleasedFormIds = [];
    for (const extra of EXTRA_SPECIAL_FORMS) {
      try {
        const html = await fetchWithTimeout(
          `https://pokemon.gameinfo.io/en/pokemon/${extra.dex}-${extra.slug}/${extra.form}`,
          false,
          8000
        );
        if (/cannot currently be obtained in Pok/i.test(html)) {
          unreleasedFormIds.push(extra.id);
        }
      } catch {
        // Keep form if page missing
      }
    }

    unreleasedDexes.sort((a, b) => a - b);
    unreleasedFormIds.sort();

    // Check Bulbapedia Mega Evolution release dates (catches future-dated Megas like Mega Froslass)
    const todayIso = new Date().toISOString().slice(0, 10);
    let unreleasedMegaIds = existing?.unreleasedMegaIds || [];
    let megaReleaseDates = existing?.megaReleaseDates || {};
    try {
      const bpMegaJson = await fetchWithTimeout(BULBAPEDIA_MEGA_URL, true, 15000);
      const bpMegaHtml = bpMegaJson?.parse?.text?.["*"] || "";
      const bpMegaMap = parseBulbapediaMegas(bpMegaHtml);
      if (bpMegaMap.size >= 45) {
        const nextUnreleasedMegas = [];
        const nextDates = {};
        for (const p of pokemon) {
          if (!p || !p.isMega) continue;
          const key = `${p.pokedexNumber}:${String(p.name || "").toLowerCase().trim()}`;
          const dateVal = bpMegaMap.get(key);
          if (!dateVal || dateVal === "UNRELEASED") {
            nextUnreleasedMegas.push(p.id);
          } else {
            nextDates[p.id] = dateVal;
            if (dateVal > todayIso) nextUnreleasedMegas.push(p.id);
          }
        }
        unreleasedMegaIds = Array.from(new Set(nextUnreleasedMegas)).sort();
        megaReleaseDates = nextDates;
        console.log(`Bulbapedia Megas checked: ${bpMegaMap.size} rows, ${unreleasedMegaIds.length} unreleased/future`);
      } else {
        console.warn(`⚠️  Bulbapedia Mega table too small (${bpMegaMap.size} rows); preserving existing Mega snapshot.`);
      }
    } catch (err) {
      console.warn(
        `⚠️  Bulbapedia Mega sync failed (${err instanceof Error ? err.message : String(err)}); preserving existing Mega snapshot.`
      );
    }

    // Check Bulbapedia obtainable Shadow Pokémon list (regional-form aware; excludes Unobtainable section)
    let unreleasedShadowIds = existing?.unreleasedShadowIds || [];
    try {
      const bpShadowJson = await fetchWithTimeout(BULBAPEDIA_SHADOW_URL, true, 20000);
      const bpShadowHtml = bpShadowJson?.parse?.text?.["*"] || "";
      const releasedShadowKeys = parseBulbapediaReleasedShadows(bpShadowHtml);
      if (releasedShadowKeys.size >= 400) {
        const nextUnreleasedShadows = [];
        for (const p of pokemon) {
          if (!p || !p.isShadow) continue;
          const key = `${p.pokedexNumber}:${getShadowRegionSuffix(p.form)}`;
          if (!releasedShadowKeys.has(key)) {
            nextUnreleasedShadows.push(p.id);
          }
        }
        unreleasedShadowIds = Array.from(new Set(nextUnreleasedShadows)).sort();
        console.log(
          `Bulbapedia Shadows checked: ${releasedShadowKeys.size} obtainable forms, ${unreleasedShadowIds.length} unreleased/unobtainable`
        );
      } else {
        console.warn(
          `⚠️  Bulbapedia Shadow list too small (${releasedShadowKeys.size} forms); preserving existing Shadow snapshot.`
        );
      }
    } catch (err) {
      console.warn(
        `⚠️  Bulbapedia Shadow sync failed (${err instanceof Error ? err.message : String(err)}); preserving existing Shadow snapshot.`
      );
    }

    if (unreleasedDexes.length === 0 && existing) {
      console.warn("⚠️  0 unreleased dexes returned; keeping existing gameinfo-unreleased.json.");
      return;
    }

    // Fetch released shiny species dex numbers from PoGoAPI
    let shinyDexes = Array.isArray(existing?.shinyDexes) ? existing.shinyDexes : [];
    try {
      const shinyData = await fetchWithTimeout("https://pogoapi.net/api/v1/shiny_pokemon.json", true, 12000);
      const nextShinyDexes = Object.keys(shinyData || {})
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .sort((a, b) => a - b);
      if (nextShinyDexes.length >= 400) {
        shinyDexes = nextShinyDexes;
        console.log(`PoGoAPI shiny list checked: ${shinyDexes.length} shiny-eligible species`);
      } else {
        console.warn(`⚠️  PoGoAPI shiny list too small (${nextShinyDexes.length}); preserving existing shinyDexes.`);
      }
    } catch (err) {
      console.warn(
        `⚠️  PoGoAPI shiny sync failed (${err instanceof Error ? err.message : String(err)}); preserving existing shinyDexes.`
      );
    }

    const dir = join(ROOT, "src", "data");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    writeFileSync(
      OUTPUT_PATH,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          unreleasedDexes,
          unreleasedFormIds,
          unreleasedMegaIds,
          unreleasedShadowIds,
          megaReleaseDates,
          shinyDexes,
        },
        null,
        2
      )
    );
    console.log(
      `✅ Saved ${OUTPUT_PATH} (${unreleasedDexes.length} base dexes, ${unreleasedFormIds.length} special forms, ${unreleasedMegaIds.length} Megas, ${unreleasedShadowIds.length} Shadows, ${shinyDexes.length} shiny dexes)`
    );
  } catch (err) {
    console.warn(
      `⚠️  Unreleased status sync failed (${err instanceof Error ? err.message : String(err)}). ` +
        (existing ? "Keeping existing gameinfo-unreleased.json." : "No cached snapshot available.")
    );
  }
}

main();
