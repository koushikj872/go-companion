import { Metadata } from "next";
import Link from "next/link";
import { EggSection } from "@/components/ui/EggSection";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

export const metadata: Metadata = {
  title: "Current Egg Hatch Pool",
  description:
    "Current Pokémon GO 1km, 2km, 5km, 7km, 10km, 12km, and Adventure Sync Egg hatch pools with Level 20 CP ranges and shiny odds.",
};

export default function EggsPage() {
  return (
    <div className="container-main py-8 space-y-8">
      <section className="card bg-gradient-to-br from-purple-950/30 via-slate-900/80 to-slate-950 border-purple-500/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Current Egg Hatch Pools
            </h1>
            <p className="text-gray-300 text-sm sm:text-base mt-1">
              Active Pokémon available in 1 km, 2 km, 5 km, 7 km Gift/Route, 10 km, Adventure Sync, and 12 km Strange Eggs.
            </p>
            <div className="mt-2.5">
              <DataFreshnessBadge feedKey="eggs" label="Eggs updated" maxAgeHours={72} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/events" className="btn-secondary text-xs">
              📅 Live Events
            </Link>
            <Link href="/raid-bosses" className="btn-secondary text-xs">
              💥 Raid Bosses
            </Link>
            <Link href="/pokedex" className="btn-secondary text-xs">
              📖 Pokédex
            </Link>
          </div>
        </div>
      </section>

      <EggSection />
    </div>
  );
}
