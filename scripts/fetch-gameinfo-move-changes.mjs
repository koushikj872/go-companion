/**
 * Fetch live move releases, PvE/PvP balance updates, Mega Plus (+) moves, and
 * "Who learns what" learnset additions from Pokémon GameInfo (`pokemon.gameinfo.io/en/moves/changes`).
 *
 * Captures detail pages (`/en/moves/<id>-<slug>`) for recent/new moves (since PokeMiners stopped on
 * 2026-08-29) so generate-data.mjs receives exact Damage, Energy Cost/Gain, Bars, Duration,
 * Damage Window, Type, and Mega/species ownership.
 */

import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const OUTPUT_PATH = join(ROOT, "src", "data", "gameinfo-move-changes.json");
const BASE_URL = "https://pokemon.gameinfo.io";
const CHANGES_URL = `${BASE_URL}/en/moves/changes`;
const POST_GM_CUTOFF = "2026-09-01";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; go-companion-sync/1.0)",
  Accept: "text/html,application/xhtml+xml",
};

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&rarr;/g, "→")
    .replace(/&minus;|&#8722;|−/g, "-")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchHtml(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

/** Extract `/en/pokemon/<dex>-<slug>(/<formSlug>)?` targets from HTML markup. */
function extractPokemonTargets(html) {
  const targets = [];
  const seen = new Set();
  const linkRegex = /<a\s+href="\/en\/pokemon\/(\d+)-([^"/?#]+)(?:\/([^"?#]+))?(?:[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRegex.exec(html)) !== null) {
    const dexNumber = parseInt(m[1], 10);
    const slug = m[2].trim().toLowerCase();
    const rawForm = m[3] ? m[3].trim().toLowerCase() : "";
    const formSlug = rawForm === "raid-counters" ? "" : rawForm.replace(/\/raid-counters$/, "");
    const rawName = m[4]
      .replace(/<span[^>]*class="[^"]*move-info[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "")
      .replace(/<span[^>]*>\s*[\d.]+\s*<small[^>]*>[\s\S]*?<\/small>\s*<\/span>/gi, "");
    const name = stripHtml(rawName);
    if (!Number.isFinite(dexNumber) || !name) continue;
    const dedupKey = `${dexNumber}:${formSlug}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    targets.push({
      dexNumber,
      slug,
      formSlug,
      name,
      href: `/en/pokemon/${dexNumber}-${slug}${formSlug ? `/${formSlug}` : ""}`,
    });
  }
  return targets;
}

/** Parse numeric `X` or `A → B` fields from a change description cell. */
function parseDeltaPair(text, pattern) {
  const m = text.match(pattern);
  if (!m) return null;
  if (m[2] !== undefined) {
    return { from: parseFloat(m[1]), to: parseFloat(m[2]) };
  }
  const val = parseFloat(m[1]);
  return { from: null, to: val };
}

function parseStatDelta(changeText) {
  return {
    damage: parseDeltaPair(changeText, /\bDamage\s+([\d.]+)(?:\s*→\s*([\d.]+))?/i),
    energyCost: parseDeltaPair(changeText, /\bEnergy cost\s+([\d.]+)(?:\s*→\s*([\d.]+))?/i),
    energyGain: parseDeltaPair(changeText, /\bEnergy\s+(?!cost\b)([\d.]+)(?:\s*→\s*([\d.]+))?/i),
    durationS: parseDeltaPair(changeText, /\bMove duration\s+([\d.]+)\s*s(?:\s*→\s*([\d.]+)\s*s)?/i),
    turns: parseDeltaPair(changeText, /\bTurns\s+([\d.]+)(?:\s*→\s*([\d.]+))?/i),
  };
}

function parseMoveChanges(html) {
  const changes = [];

  const h2Regex = /<h2[^>]*><time datetime="([^"]+)">([^<]+)<\/time><\/h2>/gi;
  const dateSections = [];
  let m;
  while ((m = h2Regex.exec(html)) !== null) {
    dateSections.push({ datetime: m[1].trim(), display: stripHtml(m[2]), pos: m.index });
  }

  const h3Regex = /<h3[^>]*>(Trainer Battles|Raids &amp; gyms|Raids & gyms|Who learns what)<\/h3>/gi;
  const categorySections = [];
  let cm;
  while ((cm = h3Regex.exec(html)) !== null) {
    categorySections.push({
      category: cm[1].replace(/&amp;/g, "&").trim(),
      pos: cm.index,
    });
  }

  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rm;
  while ((rm = rowRegex.exec(html)) !== null) {
    const rowHtml = rm[0];
    const rowPos = rm.index;

    let currentDate = null;
    for (const d of dateSections) {
      if (d.pos < rowPos) currentDate = d;
    }

    let currentCategory = null;
    for (const c of categorySections) {
      if (c.pos < rowPos) currentCategory = c;
    }

    if (!currentDate || !currentCategory) continue;

    const moveMatch = rowHtml.match(/<a href="(\/en\/moves\/(\d+)-([^"]+))"[^>]*>([\s\S]*?)<\/a>/i);
    if (!moveMatch) continue;

    const moveUrl = moveMatch[1];
    const moveId = moveMatch[2];
    const moveSlug = moveMatch[3];
    const moveName = stripHtml(moveMatch[4]);

    const tdCut = rowHtml.indexOf("</td>");
    const afterFirstTd = tdCut >= 0 ? rowHtml.slice(tdCut + 5) : rowHtml;
    const changeText = stripHtml(afterFirstTd);
    const isPlusMove = moveName.includes("+");
    const isNew = /\bNew move\b/i.test(rowHtml);
    const isLearnChange = currentCategory.category === "Who learns what";

    changes.push({
      date: currentDate.display,
      datetime: currentDate.datetime,
      category: currentCategory.category,
      moveName,
      moveUrl,
      moveSlug,
      moveId,
      isPlusMove,
      isNew,
      isLearnChange,
      change: changeText,
      statsDelta: isLearnChange ? null : parseStatDelta(changeText),
      targets: isLearnChange ? extractPokemonTargets(afterFirstTd) : [],
    });
  }

  return changes;
}

/** Parse a GameInfo move detail page (`/en/moves/<id>-<slug>`) for full PvE + PvP specs. */
function parseMoveDetailHtml(html, summaryMeta) {
  const h1Idx = html.indexOf("<h1");
  const scoped = h1Idx >= 0 ? html.slice(h1Idx) : html;
  const headerArea = stripHtml(scoped.slice(0, 1200));

  const isFast = /\bFast Attack\b/i.test(headerArea) && !/\bCharged Attack\b/i.test(headerArea);
  const moveType = isFast ? "fast" : "charged";

  const typeAttrMatch = scoped.match(/data-type="([a-z]+)"/i) || stripHtml(scoped).match(/Damage type\s+([A-Za-z]+)/i);
  const type = typeAttrMatch ? typeAttrMatch[1].toLowerCase() : "normal";

  const raidsIdx = scoped.search(/Raids\s*(?:&amp;|&)\s*gyms/i);
  const pvpIdx = scoped.search(/Trainer Battles\s*\/\s*PvP/i);
  const aboutIdx = scoped.search(/>About</i);
  const usedByArticle = scoped.match(/<article[^>]*id="used-by"[^>]*>([\s\S]*?)<\/article>/i);
  const usedByIdx = scoped.search(/<h2[^>]*>\s*Used by\s*<\/h2>/i);
  const changesIdx = scoped.search(/<h2[^>]*>\s*Changes\s*<\/h2>/i);

  const raidsText =
    raidsIdx >= 0
      ? stripHtml(scoped.slice(raidsIdx, pvpIdx > raidsIdx ? pvpIdx : raidsIdx + 2500))
      : "";
  const pvpText =
    pvpIdx >= 0
      ? stripHtml(scoped.slice(pvpIdx, aboutIdx > pvpIdx ? aboutIdx : pvpIdx + 2500))
      : "";
  const usedByHtml = usedByArticle
    ? usedByArticle[1]
    : usedByIdx >= 0
    ? scoped.slice(usedByIdx, changesIdx > usedByIdx ? changesIdx : usedByIdx + 15000)
    : "";

  const powerMatch = raidsText.match(/\bDamage\s+([\d.]+)/i);
  const barsMatch = raidsText.match(/\bEnergy bars\s+(\d+)/i);
  const energyCostMatch = raidsText.match(/\bEnergy cost\s+(\d+)/i);
  const energyGainMatch = raidsText.match(/\bEnergy\s+(?!cost\b|bars\b)(\d+)/i);
  const durMsMatch = raidsText.match(/\bMove duration\s+(\d+)\s*ms/i);
  const durSecMatch = raidsText.match(/\bMove duration\s+([\d.]+)\s*s\b/i);
  const winMatch = raidsText.match(/\bDamage window\s+(\d+)\s*-\s*(\d+)\s*ms/i);

  const durationMs = durMsMatch
    ? parseInt(durMsMatch[1], 10)
    : durSecMatch
    ? Math.round(parseFloat(durSecMatch[1]) * 1000)
    : isFast
    ? 1000
    : 2500;

  const power = powerMatch ? parseFloat(powerMatch[1]) : 0;
  let energyDelta = 0;
  if (moveType === "charged") {
    const cost = energyCostMatch ? parseInt(energyCostMatch[1], 10) : barsMatch ? Math.round(100 / Math.max(1, parseInt(barsMatch[1], 10))) : 50;
    energyDelta = -Math.abs(cost);
  } else {
    energyDelta = energyGainMatch ? Math.abs(parseInt(energyGainMatch[1], 10)) : 8;
  }

  const chargeBars =
    moveType === "charged"
      ? barsMatch
        ? parseInt(barsMatch[1], 10)
        : Math.abs(energyDelta) <= 35
        ? 3
        : Math.abs(energyDelta) <= 55
        ? 2
        : 1
      : 1;

  const damageWindowStartMs = winMatch ? parseInt(winMatch[1], 10) : Math.round(durationMs * 0.5);
  const damageWindowEndMs = winMatch ? parseInt(winMatch[2], 10) : durationMs;

  const pvpDmgMatch = pvpText.match(/\bDamage\s+([\d.]+)/i);
  const pvpCostMatch = pvpText.match(/\bEnergy cost\s+(\d+)/i);
  const pvpGainMatch = pvpText.match(/\bEnergy\s+(?!cost\b|per turn\b)(\d+)/i);
  const pvpTurnsMatch = pvpText.match(/\bTurns\s+(\d+)/i);

  return {
    moveId: summaryMeta.moveId,
    moveSlug: summaryMeta.moveSlug,
    moveName: summaryMeta.moveName,
    moveUrl: summaryMeta.moveUrl,
    isPlusMove: summaryMeta.isPlusMove,
    moveType,
    type,
    latestDate: summaryMeta.latestDate,
    fetchedAt: new Date().toISOString(),
    pve: {
      power,
      energyDelta,
      chargeBars,
      durationMs,
      damageWindowStartMs,
      damageWindowEndMs,
    },
    pvp: {
      power: pvpDmgMatch ? parseFloat(pvpDmgMatch[1]) : null,
      energyDelta: pvpCostMatch
        ? -parseInt(pvpCostMatch[1], 10)
        : pvpGainMatch
        ? parseInt(pvpGainMatch[1], 10)
        : null,
      turns: pvpTurnsMatch ? parseInt(pvpTurnsMatch[1], 10) : null,
    },
    usedBy: extractPokemonTargets(usedByHtml),
  };
}

async function mapWithConcurrency(items, limit, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);
    const out = await Promise.all(batch.map(worker));
    results.push(...out);
  }
  return results;
}

async function main() {
  console.log("Fetching Pokemon.gameinfo.io move changes...");
  console.log(`   Source: ${CHANGES_URL}`);

  let existing = null;
  if (existsSync(OUTPUT_PATH)) {
    try {
      existing = JSON.parse(readFileSync(OUTPUT_PATH, "utf8"));
    } catch {
      existing = null;
    }
  }

  try {
    const html = await fetchHtml(CHANGES_URL);
    const changes = parseMoveChanges(html);
    if (changes.length === 0) {
      throw new Error("Parsed 0 move changes from GameInfo");
    }

    const prevDetails =
      existing && typeof existing.moveDetails === "object" && existing.moveDetails !== null
        ? existing.moveDetails
        : {};
    const moveDetails = { ...prevDetails };

    // Determine which post-GameMaster moves need full move-detail page scraping
    const recentMovesToFetch = new Map();
    for (const ch of changes) {
      if (ch.datetime < POST_GM_CUTOFF) continue;
      if (!(ch.isNew || ch.isPlusMove || ch.category === "Raids & gyms" || ch.isLearnChange)) {
        continue;
      }
      const prev = recentMovesToFetch.get(ch.moveId);
      const latestDate = !prev || ch.datetime > prev.latestDate ? ch.datetime : prev.latestDate;
      recentMovesToFetch.set(ch.moveId, {
        moveId: ch.moveId,
        moveSlug: ch.moveSlug,
        moveName: ch.moveName,
        moveUrl: ch.moveUrl,
        isPlusMove: ch.isPlusMove,
        latestDate,
        forceRefresh: Boolean(ch.isNew || ch.isPlusMove || ch.category === "Raids & gyms"),
      });
    }

    const candidates = Array.from(recentMovesToFetch.values()).filter((item) => {
      const cached = moveDetails[item.moveId];
      if (!cached) return true;
      if (item.forceRefresh && cached.latestDate && cached.latestDate < item.latestDate) return true;
      if (item.isPlusMove && (!Array.isArray(cached.usedBy) || cached.usedBy.length === 0)) return true;
      return false;
    });

    if (candidates.length > 0) {
      console.log(`   Fetching ${candidates.length} detail page(s) for new/recent moves...`);
      await mapWithConcurrency(candidates, 4, async (meta) => {
        try {
          const detailHtml = await fetchHtml(`${BASE_URL}${meta.moveUrl}`);
          const detail = parseMoveDetailHtml(detailHtml, meta);
          moveDetails[meta.moveId] = detail;
        } catch (err) {
          console.warn(
            `   ⚠️  Failed detail page ${meta.moveUrl}: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      });
    }

    const newMoves = changes.filter((c) => c.isNew);
    const statChanges = changes.filter((c) => !c.isNew && c.category !== "Who learns what");
    const learnChanges = changes.filter((c) => c.isLearnChange);
    const plusMoves = changes.filter((c) => c.isPlusMove);

    const result = {
      generatedAt: new Date().toISOString(),
      source: CHANGES_URL,
      postGmCutoff: POST_GM_CUTOFF,
      totalChanges: changes.length,
      newMovesCount: newMoves.length,
      statChangesCount: statChanges.length,
      learnChangesCount: learnChanges.length,
      plusMoveEventsCount: plusMoves.length,
      cachedDetailCount: Object.keys(moveDetails).length,
      changes,
      moveDetails,
      newMoves,
      statChanges,
      learnChanges,
    };

    const dataDir = join(ROOT, "src", "data");
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }

    writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2));
    console.log(
      `✅ Saved ${OUTPUT_PATH} (${changes.length} changes, ${plusMoves.length} Plus Move entries, ${Object.keys(moveDetails).length} cached move details)`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (existing) {
      console.warn(`⚠️  GameInfo sync failed (${msg}). Keeping existing gameinfo-move-changes.json.`);
      process.exit(0);
    }
    console.error("Failed and no cached gameinfo-move-changes.json exists:", msg);
    process.exit(1);
  }
}

main();
