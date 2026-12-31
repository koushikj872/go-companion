/**
 * Fetch live Pokémon GO Events, Raid Bosses, and Egg Pool data directly from LeekDuck
 * (`leekduck.com`) with `bigfoott/ScrapedDuck` and `pokelitee/leak-duck` JSON fallbacks.
 * Validates payloads before writing to public/data/live/ so transient failures never overwrite
 * existing baked fallback data with empty objects.
 */

import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  selectActiveRaidRotation,
  parseLeekDuckRaidHtml,
  parseLeekDuckEggsHtml,
  parseLeekDuckRocketHtml,
  normalizeLegacyRocketJson,
} from "../src/lib/data/leekduck-parser.mjs";
import { buildAndWriteMovePool } from "./generate-move-pool.mjs";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public", "data", "live");
mkdirSync(OUT_DIR, { recursive: true });

const HEADERS = { "User-Agent": "go-companion-live-sync" };

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function readJsonSafe(filename) {
  const outFile = join(OUT_DIR, filename);
  if (!existsSync(outFile)) return null;
  try {
    return JSON.parse(readFileSync(outFile, "utf8"));
  } catch {
    return null;
  }
}

const syncMeta = {};

function recordMeta(key, { ok, source, warning = null }) {
  const prev = readJsonSafe("metadata.json")?.sources?.[key] || {};
  const nowIso = new Date().toISOString();
  syncMeta[key] = ok
    ? { updatedAt: nowIso, lastAttemptAt: nowIso, status: "ok", source, warning: null }
    : {
        updatedAt: prev.updatedAt || null,
        lastAttemptAt: nowIso,
        status: "stale_fallback",
        source: prev.source || source || "cached fallback",
        warning: warning || "Upstream fetch failed; serving cached snapshot.",
      };
}

function writeSnapshot(filename, payload, summary) {
  const outFile = join(OUT_DIR, filename);
  writeFileSync(outFile, JSON.stringify(payload, null, 2));
  console.log(`✅ Updated ${filename} (${summary})`);
}

function keepOrFallback(filename, err) {
  const outFile = join(OUT_DIR, filename);
  const hasFallback = existsSync(outFile);
  console.warn(
    `⚠️  Failed to sync ${filename} (${err instanceof Error ? err.message : String(err)}). ` +
      (hasFallback ? "Keeping existing baked fallback." : "No fallback present; writing empty object.")
  );
  if (!hasFallback) {
    writeFileSync(outFile, "{}");
  }
}

async function syncEvents() {
  try {
    const [ldFeed, scrapedFeed] = await Promise.all([
      fetchJson("https://leekduck.com/feeds/events.json").catch(() => null),
      fetchJson("https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json").catch(() => null),
    ]);

    let sourceEvents = Array.isArray(ldFeed) && ldFeed.length > 0 ? ldFeed : null;

    if (sourceEvents && Array.isArray(scrapedFeed)) {
      const extraById = new Map();
      for (const item of scrapedFeed) {
        if (item && typeof item === "object" && item.eventID && item.extraData) {
          extraById.set(item.eventID, item.extraData);
        }
      }
      sourceEvents = sourceEvents.map((item) => {
        if (!item || typeof item !== "object") return item;
        if (!item.extraData && item.eventID && extraById.has(item.eventID)) {
          return { ...item, extraData: extraById.get(item.eventID) };
        }
        return item;
      });
    }

    if (Array.isArray(sourceEvents)) {
      const cleaned = sourceEvents.filter(
        (ev) =>
          ev &&
          ev.eventID !== "example_event" &&
          !/^example event template/i.test(String(ev.name || ""))
      );
      if (cleaned.length > 0) {
        writeSnapshot("events.json", cleaned, `${cleaned.length} events via leekduck.com/feeds`);
        recordMeta("events", { ok: true, source: "LeekDuck Events" });
        return true;
      }
    }

    if (Array.isArray(scrapedFeed) && scrapedFeed.length > 0) {
      writeSnapshot("events.json", scrapedFeed, `${scrapedFeed.length} events via ScrapedDuck`);
      recordMeta("events", { ok: true, source: "ScrapedDuck Events" });
      return true;
    }

    const legacy = await fetchJson(
      "https://raw.githubusercontent.com/pokelitee/leak-duck/data/events.json"
    );
    if (legacy && typeof legacy === "object" && Object.keys(legacy).length > 0) {
      writeSnapshot("events.json", legacy, `${Object.keys(legacy).length} groups via leak-duck`);
      recordMeta("events", { ok: true, source: "leak-duck fallback" });
      return true;
    }

    throw new Error("All event sources returned empty payloads");
  } catch (err) {
    keepOrFallback("events.json", err);
    recordMeta("events", {
      ok: false,
      source: "LeekDuck Events",
      warning: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

async function syncRaidBosses() {
  try {
    const manifest = await fetchJson("https://leekduck.com/raids/manifest.json").catch(() => null);
    if (manifest && (Array.isArray(manifest.regular_raids) || Array.isArray(manifest.shadow_raids))) {
      const nowMs = Date.now();
      const activeRegular = selectActiveRaidRotation(manifest.regular_raids || [], nowMs);
      const activeShadow = selectActiveRaidRotation(manifest.shadow_raids || [], nowMs);

      const partials = await Promise.all([
        activeRegular
          ? fetchText(`https://leekduck.com/raids/${activeRegular.entry.slug}.html`).then((html) => ({
              kind: "regular",
              sel: activeRegular,
              parsed: parseLeekDuckRaidHtml(html, { isShadowSection: false }),
            }))
          : null,
        activeShadow
          ? fetchText(`https://leekduck.com/raids/${activeShadow.entry.slug}.html`).then((html) => ({
              kind: "shadow",
              sel: activeShadow,
              parsed: parseLeekDuckRaidHtml(html, { isShadowSection: true }),
            }))
          : null,
      ]);

      const merged = {};
      const rotations = [];
      let totalBosses = 0;

      for (const part of partials) {
        if (!part) continue;
        rotations.push({
          type: part.kind,
          slug: part.sel.entry.slug,
          title: part.sel.entry.title,
          start_date: part.sel.entry.start_date,
          end_date: part.sel.entry.end_date,
          local_time: Boolean(part.sel.entry.local_time),
        });
        for (const [tierKey, list] of Object.entries(part.parsed)) {
          if (!merged[tierKey]) merged[tierKey] = [];
          merged[tierKey].push(...list);
          totalBosses += list.length;
        }
      }

      if (totalBosses > 0) {
        merged._rotations = rotations;
        writeSnapshot(
          "raid_bosses.json",
          merged,
          `${totalBosses} active bosses (${rotations.map((r) => r.title).join(" + ")})`
        );
        recordMeta("raids", { ok: true, source: "LeekDuck Raids" });
        return true;
      }
    }

    const pageHtml = await fetchText("https://leekduck.com/raid-bosses/").catch(() => null);
    if (pageHtml) {
      const parsed = parseLeekDuckRaidHtml(pageHtml);
      const count = Object.values(parsed).reduce((sum, arr) => sum + arr.length, 0);
      if (count > 0) {
        writeSnapshot("raid_bosses.json", parsed, `${count} bosses via leekduck.com/raid-bosses`);
        recordMeta("raids", { ok: true, source: "LeekDuck Raids" });
        return true;
      }
    }

    const scraped = await fetchJson(
      "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.json"
    ).catch(() => null);
    if (Array.isArray(scraped) && scraped.length > 0) {
      writeSnapshot("raid_bosses.json", scraped, `${scraped.length} bosses via ScrapedDuck`);
      recordMeta("raids", { ok: true, source: "ScrapedDuck Raids" });
      return true;
    }

    const legacy = await fetchJson(
      "https://raw.githubusercontent.com/pokelitee/leak-duck/data/raid_bosses.json"
    );
    if (legacy && typeof legacy === "object" && Object.keys(legacy).length > 0) {
      writeSnapshot("raid_bosses.json", legacy, `${Object.keys(legacy).length} tiers via leak-duck`);
      recordMeta("raids", { ok: true, source: "leak-duck fallback" });
      return true;
    }

    throw new Error("All raid boss sources returned empty payloads");
  } catch (err) {
    keepOrFallback("raid_bosses.json", err);
    recordMeta("raids", {
      ok: false,
      source: "LeekDuck Raids",
      warning: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

async function syncEggPools() {
  try {
    const html = await fetchText("https://leekduck.com/eggs/").catch(() => null);
    if (html) {
      const parsed = parseLeekDuckEggsHtml(html);
      const total = Object.values(parsed).reduce((sum, arr) => sum + arr.length, 0);
      if (total > 0) {
        writeSnapshot(
          "egg_pool.json",
          parsed,
          `${total} Pokémon across ${Object.keys(parsed).length} pools via leekduck.com/eggs`
        );
        recordMeta("eggs", { ok: true, source: "LeekDuck Eggs" });
        return true;
      }
    }

    const scraped = await fetchJson(
      "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/eggs.json"
    ).catch(() => null);
    if (Array.isArray(scraped) && scraped.length > 0) {
      writeSnapshot("egg_pool.json", scraped, `${scraped.length} eggs via ScrapedDuck`);
      recordMeta("eggs", { ok: true, source: "ScrapedDuck Eggs" });
      return true;
    }

    const legacy = await fetchJson(
      "https://raw.githubusercontent.com/pokelitee/leak-duck/data/egg_pool.json"
    );
    if (legacy && typeof legacy === "object" && Object.keys(legacy).length > 0) {
      writeSnapshot("egg_pool.json", legacy, `${Object.keys(legacy).length} pools via leak-duck`);
      return true;
    }

    throw new Error("All egg pool sources returned empty payloads");
  } catch (err) {
    keepOrFallback("egg_pool.json", err);
    recordMeta("eggs", {
      ok: false,
      source: "LeekDuck Eggs",
      warning: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

async function syncRocketLineups() {
  try {
    const html = await fetchText("https://leekduck.com/rocket-lineups/").catch(() => null);
    if (html) {
      const profiles = parseLeekDuckRocketHtml(html);
      if (profiles.length >= 10) {
        writeSnapshot(
          "rocket_lineups.json",
          {
            updatedAt: new Date().toISOString(),
            source: "https://leekduck.com/rocket-lineups/",
            profiles,
          },
          `${profiles.length} trainers via leekduck.com/rocket-lineups`
        );
        recordMeta("rocket", { ok: true, source: "LeekDuck Rocket" });
        return true;
      }
    }

    const legacy = await fetchJson(
      "https://raw.githubusercontent.com/pokelitee/leak-duck/data/rocket_lineups.json"
    ).catch(() => null);
    if (legacy) {
      const profiles = normalizeLegacyRocketJson(legacy);
      if (profiles.length > 0) {
        writeSnapshot(
          "rocket_lineups.json",
          {
            updatedAt: new Date().toISOString(),
            source: "https://raw.githubusercontent.com/pokelitee/leak-duck/data/rocket_lineups.json",
            profiles,
          },
          `${profiles.length} trainers via leak-duck`
        );
        recordMeta("rocket", { ok: true, source: "leak-duck fallback" });
        return true;
      }
    }

    throw new Error("All Rocket lineup sources returned empty payloads");
  } catch (err) {
    keepOrFallback("rocket_lineups.json", err);
    recordMeta("rocket", {
      ok: false,
      source: "LeekDuck Rocket",
      warning: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

async function main() {
  const results = await Promise.all([
    syncEvents(),
    syncRaidBosses(),
    syncEggPools(),
    syncRocketLineups(),
  ]);
  const okCount = results.filter(Boolean).length;
  console.log(`Done live sync (${okCount}/4 updated).`);
  try {
    await buildAndWriteMovePool();
    recordMeta("move_pool", { ok: true, source: "GameInfo + LeekDuck" });
  } catch (err) {
    recordMeta("move_pool", {
      ok: false,
      source: "GameInfo + LeekDuck",
      warning: err instanceof Error ? err.message : String(err),
    });
    console.warn(
      `⚠️  Failed to update move_pool.json (${err instanceof Error ? err.message : String(err)}).`
    );
  }
  writeSnapshot(
    "metadata.json",
    {
      generatedAt: new Date().toISOString(),
      sources: syncMeta,
    },
    `${Object.keys(syncMeta).length} source statuses`
  );
}

main().catch((err) => {
  console.error("Live sync failed:", err);
  process.exit(0);
});
