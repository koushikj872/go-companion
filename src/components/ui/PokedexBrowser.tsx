"use client";

import { useEffect, useMemo, useState } from "react";
import { Pokemon } from "@/lib/data/types";
import { PokemonType } from "@/lib/types/game";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { PokedexFilterBar } from "@/components/ui/PokedexFilterBar";
import { getAllPokemon } from "@/lib/data/loaders";

/**
 * Client-side Pokédex browser.
 *
 * The site is exported as a static bundle (`output: "export"`), so the server
 * cannot react to `?type=...&gen=...` query parameters. Instead the full
 * dataset is fetched from the static `/data/processed/pokemon.json` asset and
 * filtered in the browser. The current filters are mirrored into the URL so
 * links stay shareable and bookmarkable.
 */
export function PokedexBrowser() {
  const [pokemon, setPokemon] = useState<Pokemon[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState<PokemonType | undefined>(undefined);
  const [selectedGen, setSelectedGen] = useState<number | undefined>(undefined);
  const [includeShadow, setIncludeShadow] = useState(false);
  const [includeMax, setIncludeMax] = useState(false);
  const [releaseFilter, setReleaseFilter] = useState<"all" | "released" | "unreleased">("all");
  const [ready, setReady] = useState(false);

  // Restore filters from the URL and load the dataset.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q")?.trim().toLowerCase() ?? "");
    const type = params.get("type");
    setSelectedType(type ? (type.toLowerCase() as PokemonType) : undefined);
    const gen = params.get("gen");
    setSelectedGen(gen ? parseInt(gen, 10) : undefined);
    setIncludeShadow(params.get("shadow") === "1");
    setIncludeMax(params.get("max") === "1");
    const rel = params.get("release");
    if (rel === "released" || rel === "unreleased") setReleaseFilter(rel);
    setReady(true);

    let cancelled = false;
    getAllPokemon()
      .then((data: Pokemon[]) => {
        if (!cancelled) setPokemon(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Mirror the active filters into the URL (no navigation, no server round-trip).
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (selectedType) params.set("type", selectedType);
    if (selectedGen) params.set("gen", String(selectedGen));
    if (includeShadow) params.set("shadow", "1");
    if (includeMax) params.set("max", "1");
    if (releaseFilter !== "all") params.set("release", releaseFilter);
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", url);
  }, [ready, query, selectedType, selectedGen, includeShadow, includeMax, releaseFilter]);

  const filtered = useMemo(() => {
    if (!pokemon) return [];
    return pokemon.filter((p) => {
      // Shadow & Dynamax/Gigantamax forms are hidden from the default browse
      // list unless searching or explicitly toggled (or browsing Unreleased Only).
      if (p.isShadow && !query && !includeShadow && releaseFilter !== "unreleased") return false;
      if ((p.isDynamax || p.isGigantamax) && !query && !includeMax && releaseFilter !== "unreleased") return false;
      if (releaseFilter === "released" && p.releaseStatus !== "released") return false;
      if (releaseFilter === "unreleased" && p.releaseStatus !== "unreleased") return false;
      if (selectedType && !p.types.includes(selectedType)) return false;
      if (selectedGen && p.generation !== selectedGen) return false;
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !(p.baseName || "").toLowerCase().includes(query) &&
        !p.id.toLowerCase().includes(query) &&
        !String(p.pokedexNumber).includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [pokemon, query, selectedType, selectedGen, includeShadow, includeMax, releaseFilter]);

  const basePokemonCount = useMemo(
    () => (pokemon ?? []).filter((p) => !p.isShadow && !p.isDynamax && !p.isGigantamax).length,
    [pokemon]
  );
  const unreleasedCount = useMemo(
    () => (pokemon ?? []).filter((p) => p.releaseStatus === "unreleased").length,
    [pokemon]
  );
  const shadowCount = useMemo(() => (pokemon ?? []).filter((p) => p.isShadow).length, [pokemon]);
  const maxCount = useMemo(
    () => (pokemon ?? []).filter((p) => p.isDynamax || p.isGigantamax).length,
    [pokemon]
  );

  const hasFilters = Boolean(query || selectedType || selectedGen || includeShadow || includeMax || releaseFilter !== "all");

  const resetFilters = () => {
    setQuery("");
    setSelectedType(undefined);
    setSelectedGen(undefined);
    setIncludeShadow(false);
    setIncludeMax(false);
    setReleaseFilter("all");
  };

  return (
    <div className="container-main py-8">
      <div className="mb-8">
        <h1 className="section-title">Pokédex</h1>
        <p className="text-gray-400 mt-2">
          {hasFilters
            ? `${filtered.length.toLocaleString()} matching Pokémon`
            : `${basePokemonCount.toLocaleString()} Pokémon shown · ${unreleasedCount.toLocaleString()} unreleased tagged (${shadowCount.toLocaleString()} Shadow + ${maxCount.toLocaleString()} Max forms via search & toggles)`}
        </p>
      </div>

      <PokedexFilterBar
        query={query}
        selectedType={selectedType}
        selectedGen={selectedGen}
        includeShadow={includeShadow}
        includeMax={includeMax}
        releaseFilter={releaseFilter}
        onQueryChange={setQuery}
        onTypeChange={setSelectedType}
        onGenChange={setSelectedGen}
        onShadowChange={setIncludeShadow}
        onMaxChange={setIncludeMax}
        onReleaseFilterChange={setReleaseFilter}
        onReset={resetFilters}
      />

      {loadError ? (
        <div className="text-center py-16">
          <p className="text-red-400 text-lg">Could not load the Pokédex data.</p>
          <p className="text-gray-500 text-sm mt-2">{loadError}</p>
        </div>
      ) : !pokemon ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="h-[62px] rounded-lg bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 text-lg">No Pokémon match your filters.</p>
          <button onClick={resetFilters} className="btn-secondary mt-4 text-sm">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
          {filtered.map((p) => (
            <PokemonCard key={p.id} pokemon={p} variant="compact" />
          ))}
        </div>
      )}
    </div>
  );
}
