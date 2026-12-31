import { Metadata } from "next";
import Link from "next/link";
import { MovesDatabase } from "@/components/ui/MovesDatabase";

export const metadata: Metadata = {
  title: "Moves Database (Fast, Charged, Plus & Max)",
  description:
    "Searchable Pokémon GO database of all 424 moves with PvE power, energy, duration, DPS, DPE, Mega Plus L1–L4 scaling, and every Pokémon that learns each move.",
};

export default function MovesPage() {
  return (
    <div className="container-main py-4 sm:py-6 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-amber-950/30 via-slate-900/95 to-slate-950 border-amber-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Moves Database
            </h1>
            <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
              Browse all Fast, Charged, Mega Plus (+), and Dynamax/Gigantamax moves by DPS, DPE, energy, and learner Pokémon.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/move-pool" className="btn-secondary text-xs py-1.5 px-3">
              ⚡ Move Pool Changes
            </Link>
            <Link href="/type-chart" className="btn-secondary text-xs py-1.5 px-3">
              📊 Type Chart
            </Link>
          </div>
        </div>
      </section>

      <MovesDatabase />
    </div>
  );
}
