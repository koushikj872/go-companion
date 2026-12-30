import { Metadata } from "next";
import Link from "next/link";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { ALL_TYPES } from "@/lib/types/game";

export const metadata: Metadata = {
  title: "Best Attackers per Type",
  description: "Best attackers for each type in Pokémon GO. Find the top Pokémon for every type with DPS, TDO, and optimal movesets.",
};

export default function BestAttackersPerTypePage() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">
              Best Attackers per Type
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Find the best attackers for each type in Pokémon GO. Includes DPS, TDO, and optimal movesets for every type.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/db/best/raid-attackers" className="btn-secondary">Best Overall Attackers</Link>
              <Link href="/move-pool" className="btn-secondary">Move Pool</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {ALL_TYPES.map((type) => (
                <Link key={type} href={`/db/best/attackers-per-type/${type}`} className="card group h-full flex flex-col items-center justify-center gap-3 py-6 text-center hover:border-yellow-400/40">
                  <TypeBadge type={type} size="md" variant="solid" />
                  <span className="text-xs text-gray-400 group-hover:text-yellow-400 transition-colors">View Top Attackers →</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}