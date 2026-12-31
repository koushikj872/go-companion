import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function slugify(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/**
 * Only allow external `https:` links (blocks `javascript:`, `data:`, `http:`, etc.).
 */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Normalize Pokémon/move search strings:
 * - Strips leading `#` (so `#150` matches `150` / Mewtwo)
 * - Converts curly/smart apostrophes & gender symbols (`♀` -> `female`, `♂` -> `male`)
 * - Removes punctuation (`.`, `-`, `'`, `:`) and collapses whitespace
 */
export function normalizeSearchText(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/♀/g, " female ")
    .replace(/♂/g, " male ")
    .replace(/[’‘`]/g, "'")
    .replace(/['.:\-_,()]/g, " ")
    .replace(/\bnidoran\s+f\b/g, "nidoran female")
    .replace(/\bnidoran\s+m\b/g, "nidoran male")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesPokemonSearch(
  p: { name: string; baseName?: string; id: string; pokedexNumber: number },
  rawQuery: string
): boolean {
  const trimmed = String(rawQuery || "").trim();
  if (!trimmed) return true;

  // Handle `#150`, `#025`, or pure numeric Dex queries exactly
  const dexMatch = trimmed.match(/^#?\s*0*(\d{1,4})$/);
  if (dexMatch) {
    const target = Number(dexMatch[1]);
    return p.pokedexNumber === target;
  }

  const q = normalizeSearchText(trimmed.replace(/^#/, ""));
  if (!q) return true;
  const compactQ = q.replace(/\s+/g, "");

  const fields = [p.name, p.baseName || "", p.id, String(p.pokedexNumber)];
  for (const field of fields) {
    const norm = normalizeSearchText(field);
    if (norm.includes(q) || norm.replace(/\s+/g, "").includes(compactQ)) return true;
  }
  return false;
}