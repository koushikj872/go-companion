import { BASE_PATH } from "@/lib/base-path";
import { getAllPokemon } from "@/lib/data/loaders";
import { getCP } from "@/lib/data/cp-multipliers";
import { Pokemon } from "@/lib/data/types";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";

const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_ID || "1";

export const LEEKDUCK_URLS = {
  events: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/events.json",
  raidBosses: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/raid_bosses.json",
  eggPool: "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/egg_pool.json",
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

/** Parse ISO date strings or Unix timestamps (seconds or ms) safely. */
export function parseLiveTimestamp(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) {
    const ms = val < 1e12 ? val * 1000 : val;
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val === "string" && val.trim()) {
    if (/^\d+$/.test(val.trim())) {
      const n = Number(val.trim());
      return n < 1e12 ? n * 1000 : n;
    }
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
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
  return s
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[()]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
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

    // Handle "Deoxys (Normal)" -> "Deoxys" or "Basculin (White Striped)" -> "Basculin (White-Striped)"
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

async function fetchJsonWithFallback<T>(upstreamUrl: string, bakedPath: string): Promise<T> {
  try {
    const res = await fetch(upstreamUrl, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as T;
      if (json && ((Array.isArray(json) && json.length > 0) || (!Array.isArray(json) && typeof json === "object" && Object.keys(json).length > 0))) {
        return json;
      }
    }
  } catch {
    // Fall through to baked local snapshot
  }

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

export async function fetchLiveEvents(): Promise<LiveEvent[]> {
  const [rawData, pokemonList] = await Promise.all([
    fetchJsonWithFallback<unknown>(LEEKDUCK_URLS.events, "/data/live/events.json"),
    getAllPokemon().catch(() => [] as Pokemon[]),
  ]);
  const matchPokemon = buildPokemonMatcher(pokemonList);

  const flat: Array<{ category: string; item: Record<string, unknown> }> = [];
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        flat.push({
          category: String(rec.category || rec.eventType || "Event"),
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
        const assetUrl = typeof x.asset_url === "string" ? x.asset_url : undefined;
        const matched = name ? matchPokemon(name, assetUrl) : null;
        return {
          name,
          assetUrl,
          shinyAvailable: Boolean(x.shiny_available),
          pokedexId: matched?.id ?? null,
        };
      })
      .filter((x) => x.name.length > 0);
  };

  for (const { category: groupCategory, item } of flat) {
    const title = String(item.title || item.name || "").trim();
    if (!title) continue;
    const category = String(item.category || groupCategory || "Event");
    const articleUrl = String(item.article_url || item.link || "https://leekduck.com/events/");
    const startTime = parseLiveTimestamp(item.start_time ?? item.startDate ?? item.start);
    const endTime = parseLiveTimestamp(item.end_time ?? item.endDate ?? item.end);
    const id = `${articleUrl}#${startTime ?? ""}#${title}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const details =
      item.details && typeof item.details === "object"
        ? (item.details as Record<string, unknown>)
        : {};
    const rawBonuses = Array.isArray(details.bonuses)
      ? details.bonuses
      : Array.isArray(item.bonuses)
      ? item.bonuses
      : [];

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
      isLocalTime: Boolean(item.is_local_time),
      description: typeof item.description === "string" ? item.description : undefined,
      bonuses: rawBonuses.map((b) => String(b)).filter(Boolean),
      featured: mapFeatured(details.features),
      raids: mapFeatured(details.raids),
      shiny: mapFeatured(details.shiny),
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

export async function fetchLiveRaidBosses(): Promise<LiveRaidBoss[]> {
  const [rawData, pokemonList] = await Promise.all([
    fetchJsonWithFallback<unknown>(LEEKDUCK_URLS.raidBosses, "/data/live/raid_bosses.json"),
    getAllPokemon().catch(() => [] as Pokemon[]),
  ]);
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
      if (!Array.isArray(arr)) continue;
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

  return bosses;
}

export async function fetchLiveEggs(): Promise<LiveEgg[]> {
  const [rawData, pokemonList] = await Promise.all([
    fetchJsonWithFallback<unknown>(LEEKDUCK_URLS.eggPool, "/data/live/egg_pool.json"),
    getAllPokemon().catch(() => [] as Pokemon[]),
  ]);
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
      if (!Array.isArray(arr)) continue;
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

    // Enrich types & Level 20 Hatch CP (IV 10/10/10 to 15/15/15) from pokemon.json
    const rawTypes = normalizePokemonTypes(item.types);
    const types = rawTypes.length > 0 ? rawTypes : matched?.types || [];

    const cpObj =
      item.combatPower && typeof item.combatPower === "object"
        ? (item.combatPower as { min?: number; max?: number })
        : null;
    const cpMin =
      typeof cpObj?.min === "number"
        ? cpObj.min
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 10, 10, 10, 20)
        : null;
    const cpMax =
      typeof cpObj?.max === "number"
        ? cpObj.max
        : matched
        ? getCP(matched.baseAttack, matched.baseDefense, matched.baseStamina, 15, 15, 15, 20)
        : null;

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
