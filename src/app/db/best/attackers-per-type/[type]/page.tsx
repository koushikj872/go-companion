import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getAllPokemon, getAllMoves } from "@/lib/data/loaders.server";
import { RaidAttackerRankings } from "@/components/ui/RaidAttackerRankings";
import { ALL_TYPES, PokemonType } from "@/lib/types/game";

interface Props {
  params: Promise<{ type: string }>;
}

export function generateStaticParams() {
  return ALL_TYPES.map((type) => ({ type }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = await params;
  const type = resolved.type.toLowerCase();
  if (!ALL_TYPES.includes(type as PokemonType)) return { title: "Type Not Found" };
  const label = type.charAt(0).toUpperCase() + type.slice(1);
  return {
    title: `Best ${label}-Type Raid Attackers | Pokémon GO`,
    description: `Best ${label}-type raid attackers in Pokémon GO ranked by eDPS and Equivalent Rating (ER).`,
  };
}

export default async function BestAttackersByTypePage({ params }: Props) {
  const resolved = await params;
  const type = resolved.type.toLowerCase();
  if (!ALL_TYPES.includes(type as PokemonType)) notFound();

  const label = type.charAt(0).toUpperCase() + type.slice(1);
  const allPokemon = getAllPokemon();
  const allMoves = getAllMoves();

  return (
    <div className="container-main py-8 space-y-6">
      <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <nav className="text-xs text-gray-400 mb-2 flex items-center gap-1.5">
            <Link href="/db" className="hover:text-white">Database</Link>
            <span>/</span>
            <Link href="/db/best/attackers-per-type" className="hover:text-white">Attackers per Type</Link>
            <span>/</span>
            <span className="text-white capitalize">{type}</span>
          </nav>
          <h1 className="text-3xl font-extrabold text-white">
            Best {label}-Type Raid Attackers
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Filtered by {label}-type Charged Moves and ranked by eDPS &amp; Equivalent Rating (ER).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/db/best/raid-attackers" className="btn-secondary text-xs">
            All Types Tier List
          </Link>
          <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary text-xs">
            Dynamax / G-Max
          </Link>
        </div>
      </div>

      <RaidAttackerRankings
        pokemonList={allPokemon}
        movesList={allMoves}
        initialType={type}
      />
    </div>
  );
}
