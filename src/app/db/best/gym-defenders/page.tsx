import { Metadata } from "next";
import Link from "next/link";
import { GymDefendersTable } from "@/components/ui/GymDefendersTable";

export const metadata: Metadata = {
  title: "Best Gym Defenders & Tank Tier List",
  description:
    "Tier list of the best gym-eligible defenders in Pokémon GO ranked by Gym HP (2×), bulk, defensive moveset DPS, and motivation decay. Excludes Legendaries, Mythicals (except Meltan/Melmetal), Ultra Beasts, Megas, and Max forms.",
};

export default function BestDefendersPage() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-10 bg-slate-900/50 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight mb-3">
              Best Gym Defenders &amp; Tanks
            </h1>
            <p className="text-base sm:text-lg text-gray-300 max-w-2xl mx-auto mb-6">
              Gym-eligible tanks ranked by doubled Gym HP, defense bulk, and ~2.0s defender AI moveset pressure.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/db/best/raid-attackers" className="btn-secondary text-xs">Best Attackers</Link>
              <Link href="/db/best/attackers-per-type" className="btn-secondary text-xs">Best per Type</Link>
              <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary text-xs">Dynamax Attackers</Link>
              <Link href="/raid-counters" className="btn-secondary text-xs">Live Raid Counters</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <GymDefendersTable />
          </div>
        </section>
      </main>
    </div>
  );
}