/**
 * Shared pure-JS parsers and schedule helpers for LeekDuck live HTML pages and manifests.
 * Zero external dependencies so both Node scripts (scripts/fetch-live-data.mjs) and the browser
 * client (src/lib/data/live.ts) run the exact same parsing and active-rotation logic.
 */

const HTML_ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "–",
  "&mdash;": "—",
  "&rsquo;": "’",
};

/** Decode common HTML entities and collapse whitespace. */
export function decodeHtmlText(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|rsquo);/g, (m) => HTML_ENTITY_MAP[m] || m)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse a LeekDuck manifest date string (`"YYYY-MM-DD HH:MM:SS -0800"`) or ISO string.
 * Matches LeekDuck's `raid-selector.js` behavior when `isLocalTime === true`: strips the
 * timezone offset and evaluates wall-clock time in the viewer's local timezone.
 */
export function parseManifestTimestamp(dateStr, isLocalTime = true, fallbackUnixSec = null) {
  if (typeof dateStr === "string" && dateStr.trim()) {
    const trimmed = dateStr.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(.*)$/);
    if (match) {
      const [, y, m, d, hh, mm, ss, rest] = match;
      if (isLocalTime || !rest.trim()) {
        const ms = new Date(
          Number(y),
          Number(m) - 1,
          Number(d),
          Number(hh),
          Number(mm),
          Number(ss)
        ).getTime();
        if (Number.isFinite(ms)) return ms;
      } else {
        const normalizedOffset = rest.trim().replace(/^([+-])(\d{2})(\d{2})$/, "$1$2:$3");
        const parsed = Date.parse(`${y}-${m}-${d}T${hh}:${mm}:${ss}${normalizedOffset}`);
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
    const direct = Date.parse(trimmed.replace(/\s+([+-]\d{2})(\d{2})$/, "$1:$2"));
    if (!Number.isNaN(direct)) return direct;
  }

  if (typeof fallbackUnixSec === "number" && Number.isFinite(fallbackUnixSec)) {
    return fallbackUnixSec < 1e12 ? fallbackUnixSec * 1000 : fallbackUnixSec;
  }
  return null;
}

/** Determine whether a manifest entry includes a given tag. */
function hasTag(entry, tag) {
  return Boolean(entry && Array.isArray(entry.tags) && entry.tags.includes(tag));
}

/** Compare two active raid rotations matching LeekDuck's priority: Event tag, earliest end, shortest window. */
function compareActiveRotations(a, b) {
  const aEvent = hasTag(a.entry, "Event") ? 0 : 1;
  const bEvent = hasTag(b.entry, "Event") ? 0 : 1;
  if (aEvent !== bEvent) return aEvent - bEvent;

  if (a.endMs !== b.endMs) return a.endMs - b.endMs;

  const aDur = a.endMs - a.startMs;
  const bDur = b.endMs - b.startMs;
  if (aDur !== bDur) return aDur - bDur;

  return b.startMs - a.startMs;
}

/**
 * Select the currently active (or next upcoming) raid rotation from a LeekDuck
 * `/raids/manifest.json` array using the viewer's clock (`nowMs`).
 */
export function selectActiveRaidRotation(entries, nowMs = Date.now()) {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const parsed = entries
    .map((entry) => {
      const startMs = parseManifestTimestamp(entry.start_date, Boolean(entry.local_time), entry.start_timestamp);
      const endMs = parseManifestTimestamp(entry.end_date, Boolean(entry.local_time), entry.end_timestamp);
      if (startMs === null || endMs === null) return null;
      return { entry, startMs, endMs };
    })
    .filter(Boolean);

  if (parsed.length === 0) return null;

  const nonExclusive = parsed.filter((item) => !hasTag(item.entry, "Exclusive"));
  const pool = nonExclusive.length > 0 ? nonExclusive : parsed;

  const active = pool.filter((item) => nowMs >= item.startMs && nowMs <= item.endMs);
  if (active.length > 0) {
    active.sort(compareActiveRotations);
    return active[0];
  }

  const upcoming = pool.filter((item) => item.startMs > nowMs);
  if (upcoming.length > 0) {
    upcoming.sort((a, b) => a.startMs - b.startMs || compareActiveRotations(a, b));
    return upcoming[0];
  }

  const ended = [...pool].sort((a, b) => b.endMs - a.endMs);
  return ended[0] || null;
}

/** Extract `[min, max]` integers from a CP snippet like `CP 1614 - 1699`. */
function parseCpPair(rawSnippet) {
  const clean = decodeHtmlText(rawSnippet);
  const nums = clean.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  const min = parseInt(nums[0], 10);
  const max = parseInt(nums[nums.length > 1 ? 1 : 0], 10);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return { min: Math.min(min, max), max: Math.max(min, max) };
}

/**
 * Parse a LeekDuck raid HTML fragment (`/raids/<slug>.html`) or full `/raid-bosses/` page
 * into tier-grouped boss entries compatible with `raid_bosses.json`.
 */
export function parseLeekDuckRaidHtml(html, options = {}) {
  const { isShadowSection = false } = options;
  if (typeof html !== "string" || !html.includes('class="card')) {
    return {};
  }

  const shadowBoundaryMatch = html.match(/class="shadow-raid-bosses"|<h2>\s*Shadow Raids\s*<\/h2>/i);
  const shadowBoundaryIndex = shadowBoundaryMatch ? shadowBoundaryMatch.index : -1;

  const grouped = {};
  const tierMarker = '<div class="tier">';
  let searchFrom = 0;

  while (true) {
    const start = html.indexOf(tierMarker, searchFrom);
    if (start < 0) break;
    const nextStart = html.indexOf(tierMarker, start + tierMarker.length);
    const tierBlock = nextStart >= 0 ? html.slice(start, nextStart) : html.slice(start);
    searchFrom = nextStart >= 0 ? nextStart : html.length;

    const inShadowByPosition = shadowBoundaryIndex >= 0 && start >= shadowBoundaryIndex;
    const labelMatch =
      tierBlock.match(/<span class="tier-label">([\s\S]*?)<\/span>/i) ||
      tierBlock.match(/<h2[^>]*data-tier="([^"]+)"/i);
    const rawLabel = labelMatch ? decodeHtmlText(labelMatch[1]) : "Raids";
    const tierLabel = /^\d+$/.test(rawLabel)
      ? `${rawLabel}-Star Raids`
      : /^mega$/i.test(rawLabel)
      ? "Mega Raids"
      : rawLabel;

    const dataTierMatch = tierBlock.match(/data-tier="([^"]+)"/i);
    const tierHint = (dataTierMatch ? dataTierMatch[1] : tierLabel).toLowerCase();
    const tierRank = tierHint.includes("primal")
      ? 7
      : tierHint.includes("mega")
      ? 6
      : parseInt((tierHint.match(/\d+/) || ["5"])[0], 10);

    const cards = tierBlock.split('<div class="card').slice(1);
    for (const cardChunk of cards) {
      const nameMatch = cardChunk.match(/<p[^>]*class="[^"]*\bname\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
      const name = nameMatch ? decodeHtmlText(nameMatch[1]) : "";
      if (!name) continue;

      const imgMatch = cardChunk.match(/<div class="boss-img[\s\S]*?<img[^>]*src="([^"]+)"/i);
      const asset_url = imgMatch ? imgMatch[1].trim() : undefined;

      const typeLabels = Array.from(
        cardChunk.matchAll(/<span class="type-label">([\s\S]*?)<\/span>/gi),
        (m) => decodeHtmlText(m[1])
      ).filter(Boolean);

      const cpRangeMatch = cardChunk.match(/<div class="cp-range">([\s\S]*?)<\/div>/i);
      const cp_range = cpRangeMatch ? parseCpPair(cpRangeMatch[1]) : null;

      const boostedMatch =
        cardChunk.match(/<div class="boosted-cp-row">([\s\S]*?)<\/div>/i) ||
        cardChunk.match(/<span class="boosted-cp">([\s\S]*?)<\/span>/i);
      const boosted_cp_range = boostedMatch ? parseCpPair(boostedMatch[1]) : null;

      const hasShadowClass = /^[^"]*?-shadow/.test(cardChunk);
      const is_shadow = Boolean(isShadowSection || inShadowByPosition || hasShadowClass || /\bshadow\b/i.test(name));
      const shiny_available = /class="shiny-icon"|use href="#shiny-icon"/i.test(cardChunk);

      if (!grouped[tierLabel]) grouped[tierLabel] = [];
      grouped[tierLabel].push({
        name,
        shiny_available,
        asset_url,
        tier: Number.isFinite(tierRank) ? tierRank : tierLabel,
        cp_range,
        boosted_cp_range,
        types: typeLabels,
        is_shadow,
      });
    }
  }

  return grouped;
}

/**
 * Parse LeekDuck's `/eggs/` HTML page into pool-keyed egg entries compatible with `egg_pool.json`.
 */
export function parseLeekDuckEggsHtml(html) {
  if (typeof html !== "string" || !html.includes("pokemon-card")) {
    return {};
  }

  const startIdx = html.indexOf("<h2");
  if (startIdx < 0) return {};
  const endIdx = html.indexOf("</article>", startIdx);
  const body = endIdx > startIdx ? html.slice(startIdx, endIdx) : html.slice(startIdx);

  const headings = Array.from(body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi));
  const grouped = {};

  for (let i = 0; i < headings.length; i++) {
    const match = headings[i];
    const poolName = decodeHtmlText(match[1]);
    const sliceStart = (match.index ?? 0) + match[0].length;
    const sliceEnd = i + 1 < headings.length ? headings[i + 1].index ?? body.length : body.length;
    const section = body.slice(sliceStart, sliceEnd);
    if (!section.includes("pokemon-card")) continue;

    const distMatch = poolName.match(/(\d+)\s*km/i);
    const hatch_distance = distMatch ? parseInt(distMatch[1], 10) : 2;

    const cards = section.match(/<li class="pokemon-card[^"]*">[\s\S]*?<\/li>/gi) || [];
    if (cards.length === 0) continue;

    grouped[poolName] = [];
    for (const cardHtml of cards) {
      const nameMatch = cardHtml.match(/<span[^>]*class="[^"]*\bname\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const name = nameMatch ? decodeHtmlText(nameMatch[1]) : "";
      if (!name) continue;

      const imgMatch = cardHtml.match(/<img[^>]*src="([^"]+)"/i);
      const asset_url = imgMatch ? imgMatch[1].trim() : undefined;
      const shiny_available = /class="shiny-icon"|use href="#shiny-icon"/i.test(cardHtml);

      const rarityMatch = cardHtml.match(/<div class="rarity">([\s\S]*?)<\/div>/i);
      const miniEggs = rarityMatch ? (rarityMatch[1].match(/mini-egg/gi) || []).length : 0;

      const cpMatch = cardHtml.match(/<div class="cp-range">([\s\S]*?)<\/div>/i);
      const parsedCp = cpMatch ? parseCpPair(cpMatch[1]) : null;

      grouped[poolName].push({
        name,
        shiny_available,
        asset_url,
        hatch_distance,
        rarity_tier: miniEggs > 0 ? miniEggs : null,
        max_cp: parsedCp ? parsedCp.max : null,
        is_regional: /class="[^"]*\bregional\b/i.test(cardHtml),
        is_gift: /from friend gifts|from route gift/i.test(poolName),
      });
    }
  }

  return grouped;
}
