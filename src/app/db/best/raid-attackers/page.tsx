import { Metadata } from "next";
import Link from "next/link";
import { RaidAttackerRankings } from "@/components/ui/RaidAttackerRankings";

export const metadata: Metadata = {
  title: "Best Attackers Tier List | Pokémon GO",
  description: "Complete tier list of the best raid attackers in Pokémon GO with real simulation settings for Weather, Party Power, Shadow bonus, and Megas.",
};

export default function BestAttackersPage() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">
              Best Attackers Tier List
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Complete tier list of the best raid attackers in Pokémon GO. Simulated by Comprehensive DPS, eDPS, TDO, and Equivalent Rating (ER) with STAB, Weather Boost, Party Power, Mega Level, and Shadow multipliers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary">Dynamax &amp; Gigantamax</Link>
              <Link href="/db/best/gym-defenders" className="btn-secondary">Best Defenders</Link>
              <Link href="/db/best/attackers-per-type" className="btn-secondary">Best per Type</Link>
              <Link href="/pokedex" className="btn-secondary">Pokédex</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <RaidAttackerRankings />
          </div>
        </section>
      </main>
    </div>
  );
}