import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon, getAllMoves } from "@/lib/data/loaders.server";
import { DynamaxAttackerRankings } from "@/components/ui/DynamaxAttackerRankings";

export const metadata: Metadata = {
  title: "Best Dynamax & Gigantamax Attackers | Pokémon GO",
  description:
    "Tier list of the best Dynamax and Gigantamax attackers in Pokémon GO Max Battles across all 18 types with Level 1-3 Max Move damage and defensive bulk.",
};

export default function DynamaxAttackersPage() {
  const allPokemon = getAllPokemon();
  const allMoves = getAllMoves();

  return (
    <div className="container-main py-8 space-y-8">
      <section className="card bg-gradient-to-br from-rose-950/30 via-slate-900/80 to-slate-950 border-rose-500/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Best Dynamax &amp; Gigantamax Attackers
            </h1>
            <p className="text-gray-300 mt-2 max-w-2xl text-sm sm:text-base">
              Rankings for Max Battles across all 162 Dynamax forms, all 34 Gigantamax forms, and signature Max Battle legends (Crowned Zacian, Crowned Zamazenta, and Eternatus).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/db/best/raid-attackers" className="btn-secondary text-xs">
              Raid Attackers
            </Link>
            <Link href="/pokedex?max=1" className="btn-secondary text-xs">
              Browse Max Pokédex
            </Link>
          </div>
        </div>
      </section>

      <DynamaxAttackerRankings pokemonList={allPokemon} movesList={allMoves} />
    </div>
  );
}
