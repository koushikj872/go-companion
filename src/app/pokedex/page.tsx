import { Metadata } from "next";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { PokemonCard } from "@/components/ui/PokemonCard";
import { PokedexFilterBar } from "@/components/ui/PokedexFilterBar";
import { PokemonType } from "@/lib/types/game";

export const metadata: Metadata = {
  title: "Pokédex",
  description:
    "Browse all Pokémon GO Pokémon with base stats, types, moves, Mega forms, Shadows, Dynamax & Gigantamax forms, and max CP.",
};

export default async function PokedexPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    gen?: string;
    q?: string;
    shadow?: string;
    max?: string;
  }>;
}) {
  const allPokemon = getAllPokemon();
  const resolvedParams = await searchParams;
  const selectedType = (resolvedParams.type || undefined) as PokemonType | undefined;
  const selectedGen = resolvedParams.gen ? parseInt(resolvedParams.gen, 10) : undefined;
  const query = resolvedParams.q?.trim().toLowerCase() ?? "";
  const includeShadow = resolvedParams.shadow === "1";
  const includeMax = resolvedParams.max === "1";

  const filtered = allPokemon.filter((p) => {
    // Exclude Shadow & Dynamax/Gigantamax forms from default list unless searching or explicitly toggled
    if (p.isShadow && !query && !includeShadow) return false;
    if ((p.isDynamax || p.isGigantamax) && !query && !includeMax) return false;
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

  const basePokemonCount = allPokemon.filter(
    (p) => !p.isShadow && !p.isDynamax && !p.isGigantamax
  ).length;
  const shadowCount = allPokemon.filter((p) => p.isShadow).length;
  const maxCount = allPokemon.filter((p) => p.isDynamax || p.isGigantamax).length;

  return (
    <div className="container-main py-8">
      <div className="mb-8">
        <h1 className="section-title">Pokédex</h1>
        <p className="text-gray-400 mt-2">
          {query || includeShadow || includeMax || selectedType || selectedGen
            ? `${filtered.length} matching Pokémon`
            : `${basePokemonCount} Pokémon shown (${shadowCount} Shadow + ${maxCount} Dynamax/Gigantamax forms accessible via Search, Form Switcher & toggles)`}
        </p>
      </div>

      <PokedexFilterBar
        query={query}
        selectedType={selectedType}
        selectedGen={selectedGen}
        includeShadow={includeShadow}
        includeMax={includeMax}
      />

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 text-lg">No Pokémon match your filters.</p>
          <a href="/pokedex" className="mt-4 inline-block text-yellow-400 hover:underline">
            Clear filters
          </a>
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
