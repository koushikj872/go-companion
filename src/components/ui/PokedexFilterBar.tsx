"use client";

import { ALL_TYPES, PokemonType } from "@/lib/types/game";

const GENERATIONS = [
  { value: 1, label: "Gen 1 (Kanto)", range: "1–151" },
  { value: 2, label: "Gen 2 (Johto)", range: "152–251" },
  { value: 3, label: "Gen 3 (Hoenn)", range: "252–386" },
  { value: 4, label: "Gen 4 (Sinnoh)", range: "387–493" },
  { value: 5, label: "Gen 5 (Unova)", range: "494–649" },
  { value: 6, label: "Gen 6 (Kalos)", range: "650–721" },
  { value: 7, label: "Gen 7 (Alola)", range: "722–809" },
  { value: 8, label: "Gen 8 (Galar)", range: "810–905" },
  { value: 9, label: "Gen 9 (Paldea)", range: "906–1025" },
];

interface PokedexFilterBarProps {
  query: string;
  selectedType?: PokemonType;
  selectedGen?: number;
  includeShadow: boolean;
  includeMax: boolean;
  maxOnly: boolean;
  releaseFilter: "all" | "released" | "unreleased";
  onQueryChange: (value: string) => void;
  onTypeChange: (value: PokemonType | undefined) => void;
  onGenChange: (value: number | undefined) => void;
  onShadowChange: (value: boolean) => void;
  onMaxChange: (value: boolean) => void;
  onMaxOnlyChange: (value: boolean) => void;
  onReleaseFilterChange: (value: "all" | "released" | "unreleased") => void;
  onReset: () => void;
}

export function PokedexFilterBar({
  query,
  selectedType,
  selectedGen,
  includeShadow,
  includeMax,
  maxOnly,
  releaseFilter,
  onQueryChange,
  onTypeChange,
  onGenChange,
  onShadowChange,
  onMaxChange,
  onMaxOnlyChange,
  onReleaseFilterChange,
  onReset,
}: PokedexFilterBarProps) {
  const hasFilters = Boolean(query || selectedType || selectedGen || includeShadow || includeMax || maxOnly || releaseFilter !== "all");

  return (
    <div className="card mb-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label htmlFor="q" className="block text-sm font-medium text-gray-300 mb-1">
            Search
          </label>
          <input
            id="q"
            name="q"
            type="search"
            placeholder="Name or # (e.g. charizard, gmax, shadow)"
            value={query}
            onChange={(e) => onQueryChange(e.target.value.trim().toLowerCase())}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus-ring focus:border-yellow-400"
          />
        </div>

        <div>
          <label htmlFor="type" className="block text-sm font-medium text-gray-300 mb-1">
            Type
          </label>
          <select
            id="type"
            name="type"
            value={selectedType ?? ""}
            onChange={(e) => onTypeChange((e.target.value || undefined) as PokemonType | undefined)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus-ring focus:border-yellow-400 cursor-pointer"
          >
            <option value="" className="bg-slate-900 text-white">
              All Types
            </option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t} className="bg-slate-900 text-white">
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="gen" className="block text-sm font-medium text-gray-300 mb-1">
            Generation
          </label>
          <select
            id="gen"
            name="gen"
            value={selectedGen?.toString() ?? ""}
            onChange={(e) => onGenChange(e.target.value ? parseInt(e.target.value, 10) : undefined)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus-ring focus:border-yellow-400 cursor-pointer"
          >
            <option value="" className="bg-slate-900 text-white">
              All Generations
            </option>
            {GENERATIONS.map((g) => (
              <option key={g.value} value={String(g.value)} className="bg-slate-900 text-white">
                {g.label} ({g.range})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end gap-2">
          <button type="button" onClick={onReset} className="btn-primary w-full sm:w-auto cursor-pointer">
            Filter
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              className="btn-secondary text-xs px-3 py-2.5 text-center cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400">
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              name="shadow"
              value="1"
              checked={includeShadow}
              onChange={(e) => onShadowChange(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-purple-400 focus:ring-purple-400/50 cursor-pointer"
            />
            <span>Include Shadow forms</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              name="max"
              value="1"
              checked={includeMax}
              onChange={(e) => onMaxChange(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-rose-400 focus:ring-purple-400/50 cursor-pointer"
            />
            <span>Include Dynamax &amp; Gigantamax forms</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              name="maxOnly"
              value="1"
              checked={maxOnly}
              onChange={(e) => onMaxOnlyChange(e.target.checked)}
              className="rounded bg-white/10 border-white/20 text-fuchsia-400 focus:ring-fuchsia-400/50 cursor-pointer"
            />
            <span>Max Pokédex Only</span>
          </label>

          <label className="flex items-center gap-2">
            <span className="text-gray-400">Release:</span>
            <select
              aria-label="Filter by release status"
              value={releaseFilter}
              onChange={(e) => onReleaseFilterChange(e.target.value as "all" | "released" | "unreleased")}
              className="bg-slate-900 border border-white/15 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer"
            >
              <option value="all">All (tag Unreleased)</option>
              <option value="released">Released Only</option>
              <option value="unreleased">Unreleased Only</option>
            </select>
          </label>
        </div>

        <span className="text-[11px] text-gray-500 font-mono">
          Shadows, Dynamax & Gigantamax hidden from default browse; always searchable
        </span>
      </div>
    </div>
  );
}
