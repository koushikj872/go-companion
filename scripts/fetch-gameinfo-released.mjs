/**
 * Automatically check unreleased Pokémon status against PoGoAPI + Pokémon GameInfo
 * (`"cannot currently be obtained in Pokémon GO"`), persisting `src/data/gameinfo-unreleased.json`.
 *
 * Keeps builds safe offline by preserving the existing snapshot if network requests fail.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "gameinfo-unreleased.json");
const POKEMON_PATH = join(ROOT, "public", "data", "processed", "pokemon.json");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; go-companion-sync/1.0)" };

const EXTRA_SPECIAL_FORMS = [
  { dex: 555, slug: "darmanitan", form: "zen-mode", id: "darmanitan-darmanitan_zen" },
  { dex: 555, slug: "darmanitan", form: "galarian-zen-mode", id: "darmanitan-darmanitan_galarian_zen" },
  { dex: 800, slug: "necrozma", form: "ultra", id: "necrozma-necrozma_ultra" },
  { dex: 890, slug: "eternatus", form: "eternamax", id: "eternatus-eternatus_eternamax" },
];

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

    if (unreleasedDexes.length === 0 && existing) {
      console.warn("⚠️  0 unreleased dexes returned; keeping existing gameinfo-unreleased.json.");
      return;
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
        },
        null,
        2
      )
    );
    console.log(
      `✅ Saved ${OUTPUT_PATH} (${unreleasedDexes.length} unreleased base dexes, ${unreleasedFormIds.length} unreleased special forms)`
    );
  } catch (err) {
    console.warn(
      `⚠️  Unreleased status sync failed (${err instanceof Error ? err.message : String(err)}). ` +
        (existing ? "Keeping existing gameinfo-unreleased.json." : "No cached snapshot available.")
    );
  }
}

main();
