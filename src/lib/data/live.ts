import { BASE_PATH } from "@/lib/base-path";
import { getAllPokemon } from "@/lib/data/loaders";
import { getCP } from "@/lib/data/cp-multipliers";
import { Pokemon } from "@/lib/data/types";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";
import { normalizeSearchText } from "@/lib/utils";
import {
  parseLeekDuckEggsHtml,
  parseLeekDuckRaidHtml,
  parseManifestTimestamp,
  selectActiveRaidRotation,
} from "@/lib/data/leekduck-parser.mjs";
import {
  collectLeekDuckMegaSignals,
  predictPlusMoveRecipients,
} from "@/lib/data/move-pool-helpers.mjs";

interface LeekDuckManifestEntry {
  slug: string;
  title: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  start_timestamp?: number;
  end_timestamp?: number;
  local_time?: boolean;
  type?: string;
  tags?: string[];
  thumbnail?: string;
  file_name?: string;
  data_path?: string;
}

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_ID || "1";

export const LEEKDUCK_URLS = {
  eventsFeed: "https://leekduck.com/feeds/events.json",
  raidsManifest: "https://leekduck.com/raids/manifest.json",
  raidsHtml: "https://leekduck.com/raid-bosses/",
  eggsHtml: "https://leekduck.com/eggs/",
  raidPartial: (slug: string) => `https://leekduck.com/raids/${slug}.html`,
  scrapedEvents: "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json",
  scrapedRaids: "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.json",
  scrapedEggs: "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/eggs.json",
  legacyEvents: "https://raw.githubusercontent.com/pokelitee/leak-duck/data/events.json",
  legacyRaidBosses: "https://raw.githubusercontent.com/pokelitee/leak-duck/data/raid_bosses.json",
  legacyEggPool: "https://raw.githubusercontent.com/pokelitee/leak-duck/data/egg_pool.json",
};

const VALID_TYPE_SET = new Set<string>(ALL_TYPES);

export interface LiveEventFeaturedMon {
  name: string;
  assetUrl?: string;
  shinyAvailable?: boolean;
  pokedexId?: string | null;
}

export interface LiveEvent {
  id: string;
  title: string;
  category: string;
  articleUrl: string;
  bannerUrl?: string;
  startTime: number | null;
  endTime: number | null;
  isLocalTime: boolean;
  description?: string;
  bonuses: string[];
  featured: LiveEventFeaturedMon[];
  raids: LiveEventFeaturedMon[];
  shiny: LiveEventFeaturedMon[];
}

export interface LiveRaidRotation {
  type: "regular" | "shadow";
  slug: string;
  title: string;
  startTime: number | null;
  endTime: number | null;
  isLocalTime: boolean;
}

export interface LiveRaidBoss {
  id: string;
  name: string;
  tier: number;
  tierLabel: string;
  tierGroup: string;
  types: PokemonType[];
  cpMin: number | null;
  cpMax: number | null;
  boostedCpMin: number | null;
  boostedCpMax: number | null;
  shinyAvailable: boolean;
  isShadow: boolean;
  assetUrl?: string;
  pokedexId: string | null;
}

export interface LiveRaidSchedule {
  bosses: LiveRaidBoss[];
  rotations: LiveRaidRotation[];
}

export interface LiveEgg {
  id: string;
  name: string;
  poolName: string;
  distanceKm: number;
  rarityTier: number | null;
  shinyAvailable: boolean;
  types: PokemonType[];
  cpMin: number | null;
  cpMax: number | null;
  assetUrl?: string;
  pokedexId: string | null;
}

/** Parse ISO date strings (including `-0800` offsets or local wall-clock strings) or Unix timestamps. */
export function parseLiveTimestamp(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) {
    const ms = val < 1e12 ? val * 1000 : val;
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val === "string" && val.trim()) {
    const trimmed = val.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      return n < 1e12 ? n * 1000 : n;
    }
    const localMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/);
    if (localMatch) {
      const [, y, m, d, hh, mm, ss] = localMatch;
      const ms = new Date(
        Number(y),
        Number(m) - 1,
        Number(d),
        Number(hh),
        Number(mm),
        Number(ss)
      ).getTime();
      return Number.isFinite(ms) ? ms : null;
    }
    const normalized = trimmed
      .replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})/, "$1T$2")
      .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    const ms = Date.parse(normalized);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function hasExplicitTimezone(val: unknown): boolean {
  return typeof val === "string" && /([+-]\d{2}:?\d{2}|Z)$/i.test(val.trim());
}

function normalizePokemonTypes(rawTypes: unknown): PokemonType[] {
  if (!Array.isArray(rawTypes)) return [];
  const out: PokemonType[] = [];
  for (const item of rawTypes) {
    const raw =
      typeof item === "string"
        ? item
        : item && typeof item === "object" && "name" in item
        ? String((item as { name: unknown }).name)
        : "";
    const lower = raw.trim().toLowerCase();
    if (VALID_TYPE_SET.has(lower)) {
      out.push(lower as PokemonType);
    }
  }
  return out;
}

function normalizeLookupName(s: string): string {
  return normalizeSearchText(s);
}

function extractDexFromAssetUrl(assetUrl?: string): number | null {
  if (!assetUrl) return null;
  const m1 = assetUrl.match(/pm(\d+)/i);
  if (m1) return parseInt(m1[1], 10);
  const m2 = assetUrl.match(/pokemon_icon_(\d+)_/i);
  if (m2) return parseInt(m2[1], 10);
  return null;
}

function buildPokemonMatcher(list: Pokemon[]) {
  const exactMap = new Map<string, Pokemon>();
  const normMap = new Map<string, Pokemon>();
  const dexMap = new Map<number, Pokemon>();

  for (const p of list) {
    if (!p.isDynamax && !p.isGigantamax) {
      if (!exactMap.has(p.name.toLowerCase())) {
        exactMap.set(p.name.toLowerCase(), p);
      }
      const norm = normalizeLookupName(p.name);
      if (!normMap.has(norm)) {
        normMap.set(norm, p);
      }
    }
    if (!p.isShadow && !p.isMega && !p.isDynamax && !p.isGigantamax && !dexMap.has(p.pokedexNumber)) {
      dexMap.set(p.pokedexNumber, p);
    }
  }

  return (name: string, assetUrl?: string): Pokemon | null => {
    const lower = name.trim().toLowerCase();
    if (exactMap.has(lower)) return exactMap.get(lower)!;

    const strippedNormal = lower.replace(/\s*\(normal\)\s*$/i, "").trim();
    if (exactMap.has(strippedNormal)) return exactMap.get(strippedNormal)!;

    const norm = normalizeLookupName(name);
    if (normMap.has(norm)) return normMap.get(norm)!;

    const normStripped = normalizeLookupName(strippedNormal);
    if (normMap.has(normStripped)) return normMap.get(normStripped)!;

    const dex = extractDexFromAssetUrl(assetUrl);
    if (dex && dexMap.has(dex)) return dexMap.get(dex)!;

    return null;
  };
}

function hasPayloadContent(data: unknown): boolean {
  if (!data) return false;
  if (Array.isArray(data)) return data.length > 0;
  if (typeof data === "object") {
    return Object.entries(data as Record<string, unknown>).some(
      ([k, v]) => !k.startsWith("_") && (Array.isArray(v) ? v.length > 0 : Boolean(v))
    );
  }
  return false;
}

async function fetchJsonCandidate<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as T;
    return hasPayloadContent(json) ? json : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchTextCandidate(url: string, timeoutMs = 4500): Promise<string | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchBakedSnapshot<T>(bakedPath: string): Promise<T> {
  const sep = bakedPath.includes("?") ? "&" : "?";
  const bakedRes = await fetch(
    `${BASE_PATH}${bakedPath}${sep}v=${encodeURIComponent(BUILD_VERSION)}`,
    { cache: "no-cache" }
  );
  if (!bakedRes.ok) {
    throw new Error(`HTTP ${bakedRes.status}`);
  }
  return (await bakedRes.json()) as T;
}

function extractExtraDataHighlights(
  extraData: unknown,
  mapMonList: (rawArr: unknown) => LiveEventFeaturedMon[]
): {
  bonuses: string[];
  featured: LiveEventFeaturedMon[];
  raids: LiveEventFeaturedMon[];
  shiny: LiveEventFeaturedMon[];
} {
  const bonuses: string[] = [];
  const featured: LiveEventFeaturedMon[] = [];
  const raids: LiveEventFeaturedMon[] = [];
  const shiny: LiveEventFeaturedMon[] = [];

  if (!extraData || typeof extraData !== "object") {
    return { bonuses, featured, raids, shiny };
  }

  const ed = extraData as Record<string, unknown>;

  const rb = ed.raidbattles && typeof ed.raidbattles === "object" ? (ed.raidbattles as Record<string, unknown>) : null;
  if (rb) {
    raids.push(...mapMonList(rb.bosses));
    shiny.push(...mapMonList(rb.shinies));
  }

  const sp = ed.spotlight && typeof ed.spotlight === "object" ? (ed.spotlight as Record<string, unknown>) : null;
  if (sp) {
    if (typeof sp.bonus === "string" && sp.bonus.trim()) bonuses.push(sp.bonus.trim());
    if (Array.isArray(sp.list)) {
      featured.push(...mapMonList(sp.list));
    } else if (typeof sp.name === "string" && sp.name.trim()) {
      featured.push(...mapMonList([{ name: sp.name, image: sp.image, canBeShiny: sp.canBeShiny }]));
    }
  }

  const cd = ed.communityday && typeof ed.communityday === "object" ? (ed.communityday as Record<string, unknown>) : null;
  if (cd) {
    featured.push(...mapMonList(cd.spawns));
    shiny.push(...mapMonList(cd.shinies));
    if (Array.isArray(cd.bonuses)) {
      for (const b of cd.bonuses) {
        if (typeof b === "string" && b.trim()) {
          bonuses.push(b.trim());
        } else if (b && typeof b === "object" && "text" in b && typeof (b as { text: unknown }).text === "string") {
          bonuses.push((b as { text: string }).text.trim());
        }
      }
    }
  }

  const br = ed.researchbreakthrough && typeof ed.researchbreakthrough === "object"
    ? (ed.researchbreakthrough as Record<string, unknown>)
    : null;
  if (br) {
    featured.push(...mapMonList(br.list));
  }

  return { bonuses, featured, raids, shiny };
}

export async function fetchLiveEvents(): Promise<LiveEvent[]> {
  const pokemonPromise = getAllPokemon().catch(() => [] as Pokemon[]);

  // Fetch LeekDuck official events feed + ScrapedDuck enrichment in parallel
  const [ldFeed, scrapedFeed] = await Promise.all([
    fetchJsonCandidate<unknown>(LEEKDUCK_URLS.eventsFeed, 4500),
    fetchJsonCandidate<unknown>(LEEKDUCK_URLS.scrapedEvents, 2500),
  ]);

  let rawData: unknown = ldFeed;

  if (Array.isArray(ldFeed) && Array.isArray(scrapedFeed)) {
    const extraById = new Map<string, unknown>();
    for (const item of scrapedFeed) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        if (typeof rec.eventID === "string" && rec.extraData) {
          extraById.set(rec.eventID, rec.extraData);
        }
      }
    }
    rawData = ldFeed.map((item) => {
      if (!item || typeof item !== "object") return item;
      const rec = item as Record<string, unknown>;
      if (!rec.extraData && typeof rec.eventID === "string" && extraById.has(rec.eventID)) {
        return { ...rec, extraData: extraById.get(rec.eventID) };
      }
      return rec;
    });
  }

  if (!hasPayloadContent(rawData)) {
    rawData =
      scrapedFeed ||
      (await fetchJsonCandidate<unknown>(LEEKDUCK_URLS.legacyEvents, 3500)) ||
      (await fetchBakedSnapshot<unknown>("/data/live/events.json"));
  }

  const pokemonList = await pokemonPromise;
  const matchPokemon = buildPokemonMatcher(pokemonList);

  const flat: Array<{ category: string; item: Record<string, unknown> }> = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        flat.push({
          category: String(rec.heading || rec.category || rec.eventType || "Event"),
          item: rec,
        });
      }
    }
  } else if (rawData && typeof rawData === "object") {
    for (const [cat, arr] of Object.entries(rawData as Record<string, unknown>)) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (item && typeof item === "object") {
          flat.push({ category: cat, item: item as Record<string, unknown> });
        }
      }
    }
  }

  const seen = new Set<string>();
  const normalized: LiveEvent[] = [];

  const mapFeatured = (rawArr: unknown): LiveEventFeaturedMon[] => {
    if (!Array.isArray(rawArr)) return [];
    return rawArr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map((x) => {
        const name = String(x.name || "").trim();
        const assetUrl =
          typeof x.asset_url === "string"
            ? x.asset_url
            : typeof x.image === "string"
            ? x.image
            : undefined;
        const matched = name ? matchPokemon(name, assetUrl) : null;
        return {
          name,
          assetUrl,
          shinyAvailable: Boolean(x.shiny_available ?? x.canBeShiny),
          pokedexId: matched?.id ?? null,
        };
      })
      .filter((x) => x.name.length > 0);
  };

  for (const { category: groupCategory, item } of flat) {
    const title = String(item.title || item.name || "").trim();
    const eventId = typeof item.eventID === "string" ? item.eventID : "";
    if (!title || eventId === "example_event" || /^example event template/i.test(title)) {
      continue;
    }

    const category = String(item.heading || item.category || groupCategory || "Event");
    const articleUrl = String(item.link || item.article_url || "https://leekduck.com/events/");
    const rawStart = item.start ?? item.start_time ?? item.startDate;
    const rawEnd = item.end ?? item.end_time ?? item.endDate;
    const startTime = parseLiveTimestamp(rawStart);
    const endTime = parseLiveTimestamp(rawEnd);
    const id = `${articleUrl}#${startTime ?? ""}#${title}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const details =
      item.details && typeof item.details === "object"
        ? (item.details as Record<string, unknown>)
        : {};
    const extraHighlights = extractExtraDataHighlights(item.extraData, mapFeatured);
    // Preserve Shadow form links when LeekDuck's raidbattles payload omits "Shadow " prefix
    // (e.g., "Shadow Dialga in Shadow Raids" has bosses[0].name === "Dialga").
    const isShadowRaidEvent = /\bshadow\b/i.test(title) || /\bshadow-raid/i.test(eventId);
    const resolvedRaids = isShadowRaidEvent
      ? extraHighlights.raids.map((r) => {
          if (/\bshadow\b/i.test(r.name)) return r;
          const shadowName = `Shadow ${r.name}`;
          const shadowMatched = matchPokemon(shadowName, r.assetUrl);
          return {
            ...r,
            name: shadowName,
            pokedexId: shadowMatched?.id ?? r.pokedexId,
          };
        })
      : extraHighlights.raids;
    const detailBonuses = Array.isArray(details.bonuses)
      ? details.bonuses
      : Array.isArray(item.bonuses)
      ? item.bonuses
      : [];
    const bonuses = [
      ...detailBonuses.map((b) => String(b)).filter(Boolean),
      ...extraHighlights.bonuses,
    ];

    const isLocalTime =
      typeof item.is_local_time === "boolean"
        ? item.is_local_time
        : typeof rawStart === "string"
        ? !hasExplicitTimezone(rawStart)
        : true;

    normalized.push({
      id,
      title,
      category,
      articleUrl,
      bannerUrl:
        typeof item.banner_url === "string"
          ? item.banner_url
          : typeof item.image === "string"
          ? item.image
          : undefined,
      startTime,
      endTime,
      isLocalTime,
      description: typeof item.description === "string" ? item.description : undefined,
      bonuses,
      featured: [...mapFeatured(details.features), ...extraHighlights.featured],
      raids: [...mapFeatured(details.raids), ...resolvedRaids],
      shiny: [...mapFeatured(details.shiny), ...extraHighlights.shiny],
    });
  }

  return normalized;
}

function parseRaidTier(rawKey: string, rawTier: unknown): { tier: number; label: string } {
  const lower = `${rawKey} ${String(rawTier ?? "")}`.toLowerCase();
  if (lower.includes("primal")) return { tier: 7, label: "Primal Raids" };
  if (lower.includes("mega")) return { tier: 6, label: "Mega Raids" };
  if (lower.includes("ultra beast")) return { tier: 5, label: "5-Star / Ultra Beast" };
  if (lower.includes("5-star") || lower.includes("5 star") || rawTier === 5) {
    return { tier: 5, label: "5-Star Raids" };
  }
  if (lower.includes("4-star") || lower.includes("4 star") || rawTier === 4) {
    return { tier: 4, label: "4-Star Raids" };
  }
  if (lower.includes("3-star") || lower.includes("3 star") || rawTier === 3) {
    return { tier: 3, label: "3-Star Raids" };
  }
  if (lower.includes("1-star") || lower.includes("1 star") || rawTier === 1) {
    return { tier: 1, label: "1-Star Raids" };
  }
  const numMatch = lower.match(/\d+/);
  const parsed = numMatch ? parseInt(numMatch[0], 10) : 5;
  return { tier: parsed, label: rawKey || `Tier ${parsed}` };
}

interface ManifestPayload {
  regular_raids?: LeekDuckManifestEntry[];
  shadow_raids?: LeekDuckManifestEntry[];
}

async function fetchLiveRaidsFromLeekDuck(): Promise<{
  rawData: Record<string, unknown>;
  rotations: LiveRaidRotation[];
} | null> {
  const manifest = await fetchJsonCandidate<ManifestPayload>(LEEKDUCK_URLS.raidsManifest, 4000);
  if (manifest && (manifest.regular_raids?.length || manifest.shadow_raids?.length)) {
    const nowMs = Date.now();
    const activeReg = selectActiveRaidRotation(manifest.regular_raids || [], nowMs);
    const activeShadow = selectActiveRaidRotation(manifest.shadow_raids || [], nowMs);

    const [regHtml, shadowHtml] = await Promise.all([
      activeReg ? fetchTextCandidate(LEEKDUCK_URLS.raidPartial(activeReg.entry.slug), 4000) : null,
      activeShadow ? fetchTextCandidate(LEEKDUCK_URLS.raidPartial(activeShadow.entry.slug), 4000) : null,
    ]);

    const merged: Record<string, Array<Record<string, unknown>>> = {};
    const rotations: LiveRaidRotation[] = [];

    const addPart = (
      kind: "regular" | "shadow",
      sel: { entry: LeekDuckManifestEntry; startMs: number; endMs: number } | null,
      html: string | null
    ) => {
      if (!sel || !html) return;
      const parsed = parseLeekDuckRaidHtml(html, {
        isShadowSection: kind === "shadow",
      }) as Record<string, Array<Record<string, unknown>>>;
      let partCount = 0;
      for (const [tierKey, list] of Object.entries(parsed)) {
        if (!Array.isArray(list)) continue;
        if (!merged[tierKey]) merged[tierKey] = [];
        merged[tierKey].push(...list);
        partCount += list.length;
      }
      if (partCount > 0) {
        rotations.push({
          type: kind,
          slug: sel.entry.slug,
          title: sel.entry.title,
          startTime: sel.startMs,
          endTime: sel.endMs,
          isLocalTime: Boolean(sel.entry.local_time),
        });
      }
    };

    addPart("regular", activeReg, regHtml);
    addPart("shadow", activeShadow, shadowHtml);

    if (hasPayloadContent(merged)) {
      return { rawData: merged, rotations };
    }
  }

  const pageHtml = await fetchTextCandidate(LEEKDUCK_URLS.raidsHtml, 4000);
  if (pageHtml) {
    const parsed = parseLeekDuckRaidHtml(pageHtml);
    if (hasPayloadContent(parsed)) {
      return { rawData: parsed, rotations: [] };
    }
  }

  return null;
}

export async function fetchLiveRaidSchedule(): Promise<LiveRaidSchedule> {
  const pokemonPromise = getAllPokemon().catch(() => [] as Pokemon[]);

  let rawData: unknown = null;
  let rotations: LiveRaidRotation[] = [];

  const directLeekDuck = await fetchLiveRaidsFromLeekDuck();
  if (directLeekDuck) {
    rawData = directLeekDuck.rawData;
    rotations = directLeekDuck.rotations;
  }

  if (!hasPayloadContent(rawData)) {
    rawData =
      (await fetchJsonCandidate<unknown>(LEEKDUCK_URLS.scrapedRaids, 3500)) ||
      (await fetchJsonCandidate<unknown>(LEEKDUCK_URLS.legacyRaidBosses, 3500)) ||
      (await fetchBakedSnapshot<unknown>("/data/live/raid_bosses.json"));
  }

  if (
    rotations.length === 0 &&
    rawData &&
    typeof rawData === "object" &&
    !Array.isArray(rawData) &&
    Array.isArray((rawData as Record<string, unknown>)._rotations)
  ) {
    const metaList = (rawData as { _rotations: Array<Record<string, unknown>> })._rotations;
    rotations = metaList
      .filter((r) => r && typeof r.title === "string")
      .map((r) => ({
        type: r.type === "shadow" ? "shadow" : "regular",
        slug: String(r.slug || ""),
        title: String(r.title),
        startTime: parseManifestTimestamp(
          typeof r.start_date === "string" ? r.start_date : null,
          Boolean(r.local_time)
        ),
        endTime: parseManifestTimestamp(
          typeof r.end_date === "string" ? r.end_date : null,
          Boolean(r.local_time)
        ),
        isLocalTime: Boolean(r.local_time),
      }));
  }

  const pokemonList = await pokemonPromise;
  const matchPokemon = buildPokemonMatcher(pokemonList);

  const entries: Array<{ groupKey: string; item: Record<string, unknown> }> = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        entries.push({ groupKey: String(rec.tier || "Raids"), item: rec });
      }
    }
  } else if (rawData && typeof rawData === "object") {
    for (const [groupKey, arr] of Object.entries(rawData as Record<string, unknown>)) {
      if (!Array.isArray(arr) || groupKey.startsWith("_")) continue;
      for (const item of arr) {
        if (item && typeof item === "object") {
          entries.push({ groupKey, item: item as Record<string, unknown> });
        }
      }
    }
  }

  const bosses: LiveRaidBoss[] = [];
  for (let i = 0; i < entries.length; i++) {
    const { groupKey, item } = entries[i];
    const name = String(item.name || "").trim();
    if (!name) continue;

    const assetUrl =
      typeof item.asset_url === "string"
        ? item.asset_url
        : typeof item.image === "string"
        ? item.image
        : undefined;
    const matched = matchPokemon(name, assetUrl);
    const { tier, label } = parseRaidTier(groupKey, item.tier);

    const cpRange =
      item.cp_range && typeof item.cp_range === "object"
        ? (item.cp_range as { min?: number; max?: number })
        : item.combatPower &&
          typeof item.combatPower === "object" &&
          "normal" in item.combatPower
        ? ((item.combatPower as { normal?: { min?: number; max?: number } }).normal ?? {})
        : {};

    const boostedRange =
      item.boosted_cp_range && typeof item.boosted_cp_range === "object"
        ? (item.boosted_cp_range as { min?: number; max?: number })
        : item.combatPower &&
          typeof item.combatPower === "object" &&
          "boosted" in item.combatPower
        ? ((item.combatPower as { boosted?: { min?: number; max?: number } }).boosted ?? {})
        : {};

    const rawTypes = normalizePokemonTypes(item.types);
    const types = rawTypes.length > 0 ? rawTypes : matched?.types || [];

    const cpMin =
      typeof cpRange.min === "number"
        ? cpRange.min
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 10, 10, 10, 20)
        : null;
    const cpMax =
      typeof cpRange.max === "number"
        ? cpRange.max
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 15, 15, 15, 20)
        : null;
    const boostedCpMin =
      typeof boostedRange.min === "number"
        ? boostedRange.min
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 10, 10, 10, 25)
        : null;
    const boostedCpMax =
      typeof boostedRange.max === "number"
        ? boostedRange.max
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 15, 15, 15, 25)
        : null;

    bosses.push({
      id: `${groupKey}-${name}-${i}`,
      name,
      tier,
      tierLabel: label,
      tierGroup: groupKey,
      types,
      cpMin,
      cpMax,
      boostedCpMin,
      boostedCpMax,
      shinyAvailable: Boolean(item.shiny_available ?? item.canBeShiny),
      isShadow: Boolean(item.is_shadow || /shadow/i.test(groupKey) || /\bshadow\b/i.test(name)),
      assetUrl,
      pokedexId: matched?.id ?? null,
    });
  }

  return { bosses, rotations };
}

export async function fetchLiveRaidBosses(): Promise<LiveRaidBoss[]> {
  const { bosses } = await fetchLiveRaidSchedule();
  return bosses;
}

export async function fetchLiveEggs(): Promise<LiveEgg[]> {
  const pokemonPromise = getAllPokemon().catch(() => [] as Pokemon[]);

  let rawData: unknown = null;
  const html = await fetchTextCandidate(LEEKDUCK_URLS.eggsHtml, 4000);
  if (html) {
    const parsed = parseLeekDuckEggsHtml(html);
    if (hasPayloadContent(parsed)) {
      rawData = parsed;
    }
  }

  if (!hasPayloadContent(rawData)) {
    rawData =
      (await fetchJsonCandidate<unknown>(LEEKDUCK_URLS.scrapedEggs, 3500)) ||
      (await fetchJsonCandidate<unknown>(LEEKDUCK_URLS.legacyEggPool, 3500)) ||
      (await fetchBakedSnapshot<unknown>("/data/live/egg_pool.json"));
  }

  const pokemonList = await pokemonPromise;
  const matchPokemon = buildPokemonMatcher(pokemonList);

  const items: Array<{ poolKey: string; item: Record<string, unknown> }> = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        const eggType = String(rec.eggType || `${rec.tier ?? 2} km Eggs`);
        items.push({ poolKey: eggType, item: rec });
      }
    }
  } else if (rawData && typeof rawData === "object") {
    for (const [poolKey, arr] of Object.entries(rawData as Record<string, unknown>)) {
      if (!Array.isArray(arr) || poolKey.startsWith("_")) continue;
      for (const item of arr) {
        if (item && typeof item === "object") {
          items.push({ poolKey, item: item as Record<string, unknown> });
        }
      }
    }
  }

  const eggs: LiveEgg[] = [];
  for (let i = 0; i < items.length; i++) {
    const { poolKey, item } = items[i];
    const name = String(item.name || "").trim();
    if (!name) continue;

    const assetUrl =
      typeof item.asset_url === "string"
        ? item.asset_url
        : typeof item.image === "string"
        ? item.image
        : undefined;
    const matched = matchPokemon(name, assetUrl);

    const distMatch = poolKey.match(/(\d+)\s*km/i);
    const distanceKm =
      typeof item.hatch_distance === "number"
        ? item.hatch_distance
        : distMatch
        ? parseInt(distMatch[1], 10)
        : 2;

    const rawTypes = normalizePokemonTypes(item.types);
    const types = rawTypes.length > 0 ? rawTypes : matched?.types || [];

    const cpObj =
      item.combatPower && typeof item.combatPower === "object"
        ? (item.combatPower as { min?: number; max?: number })
        : null;
    const rawCpMin = typeof cpObj?.min === "number" ? cpObj.min : null;
    const rawCpMax =
      typeof cpObj?.max === "number"
        ? cpObj.max
        : typeof item.max_cp === "number"
        ? item.max_cp
        : null;

    const cpMin = matched
      ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 10, 10, 10, 20)
      : rawCpMin;
    const cpMax = matched
      ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 15, 15, 15, 20)
      : rawCpMax;

    eggs.push({
      id: `${poolKey}-${name}-${i}`,
      name,
      poolName: poolKey,
      distanceKm,
      rarityTier:
        typeof item.rarity_tier === "number"
          ? item.rarity_tier
          : typeof item.rarity === "number"
          ? item.rarity
          : null,
      shinyAvailable: Boolean(item.shiny_available ?? item.canBeShiny),
      types,
      cpMin,
      cpMax,
      assetUrl,
      pokedexId: matched?.id ?? null,
    });
  }

  return eggs;
}

export interface MovePoolRecipient {
  pokemonId: string;
  pokedexNumber: number;
  name: string;
  types: PokemonType[];
  spriteUrl: string | null;
  releaseStatus?: string;
  isMega?: boolean;
  source: string;
  status?: "added" | "removed";
  addedDate?: string | null;
  note?: string | null;
  confidence?: string;
  sourceUrl?: string | null;
  eventDate?: string | null;
  reason?: string;
}

export interface MovePoolChange {
  date: string;
  displayDate: string;
  category: string;
  summary: string;
}

export interface MovePoolEntry {
  id: string;
  moveId: string | null;
  moveName: string;
  moveType: "fast" | "charged";
  element: PokemonType;
  variantTypes?: PokemonType[] | null;
  isPlusMove: boolean;
  isNewMove: boolean;
  hasLearnChanges: boolean;
  hasStatChanges: boolean;
  isLeekDuckUpcoming?: boolean;
  latestDate: string;
  firstDate: string;
  pve: {
    power: number | null;
    energyDelta: number | null;
    durationMs: number | null;
    dps: number | null;
    chargeBars: number | null;
  } | null;
  pvp: {
    power: number | null;
    energyDelta: number | null;
    turns: number | null;
    effect: string | null;
  } | null;
  plusPowersByLevel: Record<number, number> | null;
  confirmedRecipients: MovePoolRecipient[];
  possibleRecipients: MovePoolRecipient[];
  sourceUrl: string;
  changes: MovePoolChange[];
}

export interface MovePoolSignal {
  megaName: string;
  priority: number;
  isSuperMega: boolean;
  eventName: string;
  eventId: string;
  eventUrl: string;
  start: string | null;
  end: string | null;
  source: string;
  pokedexNumber: number | null;
  pokemonId: string | null;
  types: PokemonType[];
  hasPlusMove: boolean;
  plusMoveName: string | null;
}

export interface LiveMovePool {
  generatedAt: string;
  gameInfoGeneratedAt: string | null;
  sources: { gameInfo: string; leekDuck: string };
  summary: {
    totalEntries: number;
    plusMovesCount: number;
    newMovesCount: number;
    learnsetUpdatesCount: number;
    predictedOrUpcomingCount: number;
    statRebalancesCount: number;
  };
  leekDuckMegaSignals: MovePoolSignal[];
  leekDuckEventCache?: Record<
    string,
    {
      featuredAttacks?: Array<{
        moveName: string;
        element?: PokemonType | null;
        recipientName?: string | null;
        pvePower?: number | null;
        pvpPower?: number | null;
        effect?: string | null;
        summary?: string | null;
      }>;
      eventName?: string;
      eventUrl?: string;
      start?: string | null;
      end?: string | null;
    }
  >;
  entries: MovePoolEntry[];
}

/**
 * Fetch baked Move Pool snapshot (`/data/live/move_pool.json`) and live-enrich any unconfirmed
 * Plus Moves against fresh LeekDuck events in the browser so new announcements surface promptly.
 */
export async function fetchLiveMovePool(): Promise<LiveMovePool> {
  const [snapshot, liveEventsFeed, pokemonList] = await Promise.all([
    fetchBakedSnapshot<LiveMovePool>("/data/live/move_pool.json"),
    fetchJsonCandidate<Array<Record<string, unknown>>>(LEEKDUCK_URLS.eventsFeed, 4000).catch(
      () => null
    ),
    getAllPokemon().catch(() => [] as Pokemon[]),
  ]);

  if (!Array.isArray(liveEventsFeed) || liveEventsFeed.length === 0 || pokemonList.length === 0) {
    return snapshot;
  }

  try {
    const liveSignals = collectLeekDuckMegaSignals({
      events: liveEventsFeed,
      raidBosses: null,
      parsedEventPages: {},
    }) as Array<Record<string, unknown>>;

    if (liveSignals.length === 0) return snapshot;

    const mergedSignalsMap = new Map<string, MovePoolSignal>();
    for (const sig of snapshot.leekDuckMegaSignals || []) {
      mergedSignalsMap.set(sig.megaName.toLowerCase(), sig);
    }

    const byName = new Map<string, Pokemon>();
    for (const p of pokemonList) {
      if (!byName.has(p.name.toLowerCase())) byName.set(p.name.toLowerCase(), p);
    }

    for (const sig of liveSignals) {
      const name = String(sig.megaName || "");
      const key = name.toLowerCase();
      if (!mergedSignalsMap.has(key)) {
        const baseName = name.replace(/^Mega\s+/i, "").toLowerCase();
        const match = byName.get(key) || byName.get(baseName);
        mergedSignalsMap.set(key, {
          megaName: name,
          priority: Number(sig.priority || 150),
          isSuperMega: Boolean(sig.isSuperMega),
          eventName: String(sig.eventName || ""),
          eventId: String(sig.eventId || ""),
          eventUrl: String(sig.eventUrl || "https://leekduck.com/events/"),
          start: (sig.start as string) || null,
          end: (sig.end as string) || null,
          source: String(sig.source || "LeekDuck Live"),
          pokedexNumber: match?.pokedexNumber ?? null,
          pokemonId: match?.id ?? null,
          types: (match?.types as PokemonType[]) || [],
          hasPlusMove: Boolean(match?.megaData?.plusMove),
          plusMoveName: match?.megaData?.plusMove?.name || null,
        });
      }
    }

    const enrichedEntries = snapshot.entries.map((entry) => {
      if (!entry.isPlusMove || entry.confirmedRecipients.length > 0) return entry;
      const baseMoveName = entry.moveName.replace(/\s*\+\s*$/, "").trim();
      const predicted = predictPlusMoveRecipients({
        moveName: entry.moveName,
        element: entry.element,
        baseMoveName,
        pokemonList,
        leekDuckMegaSignals: Array.from(mergedSignalsMap.values()),
      }) as MovePoolRecipient[];

      if (predicted.length === 0) return entry;
      const mergedMap = new Map<string, MovePoolRecipient>();
      for (const r of entry.possibleRecipients) {
        mergedMap.set(r.name.toLowerCase(), r);
      }
      for (const r of predicted) {
        if (!mergedMap.has(r.name.toLowerCase())) {
          mergedMap.set(r.name.toLowerCase(), r);
        }
      }
      return {
        ...entry,
        possibleRecipients: Array.from(mergedMap.values()),
      };
    });

    return {
      ...snapshot,
      leekDuckMegaSignals: Array.from(mergedSignalsMap.values()).sort(
        (a, b) => b.priority - a.priority
      ),
      entries: enrichedEntries,
    };
  } catch {
    return snapshot;
  }
}

export interface LiveRocketMon {
  name: string;
  pokedexNumber: number | null;
  types: PokemonType[];
  doubleWeaknesses: PokemonType[];
  singleWeaknesses: PokemonType[];
  shiny: boolean;
  assetUrl: string | null;
}

export interface LiveRocketSlot {
  slot: number;
  isEncounter: boolean;
  pokemon: LiveRocketMon[];
}

export interface LiveRocketProfile {
  id: string;
  name: string;
  title: string;
  role: "boss" | "leader" | "grunt" | "decoy";
  type: PokemonType | null;
  quote: string;
  avatarUrl: string | null;
  slots: LiveRocketSlot[];
}

export interface LiveRocketSnapshot {
  updatedAt: string;
  source: string;
  profiles: LiveRocketProfile[];
}

export async function fetchLiveRocketLineups(): Promise<LiveRocketSnapshot> {
  const data = await fetchBakedSnapshot<LiveRocketSnapshot>("/data/live/rocket_lineups.json");
  if (!data || !Array.isArray(data.profiles)) {
    return { updatedAt: "", source: "https://leekduck.com/rocket-lineups/", profiles: [] };
  }
  return data;
}
