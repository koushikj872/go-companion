import { Metadata } from "next";
import Link from "next/link";
import { RaidBossShowcase } from "@/components/ui/RaidBossShowcase";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

export const metadata: Metadata = {
  title: "Current Raid Bosses",
  description:
    "Active 1-Star, 3-Star, 5-Star, Mega, and Shadow Raid Bosses in Pokémon GO with catch CPs, weather boost ranges, types, and shiny availability.",
};

export default function RaidBossesPage() {
  return (
    <div className="container-main py-8 space-y-8">
      <section className="card bg-gradient-to-br from-rose-950/30 via-slate-900/80 to-slate-950 border-rose-500/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Current Raid Bosses
            </h1>
            <p className="text-gray-300 text-sm sm:text-base mt-1">
              Live Pokémon GO Raid Boss rotation with Level 20 &amp; Level 25 Weather Boosted CP ranges, shiny status, and Pokédex links.
            </p>
            <div className="mt-2.5">
              <DataFreshnessBadge feedKey="raids" label="Raids updated" maxAgeHours={36} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/db/best/raid-attackers" className="btn-primary text-xs">
              Best Raid Attackers
            </Link>
            <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary text-xs">
              Max Battles
            </Link>
            <Link href="/events" className="btn-secondary text-xs">
              📅 Live Events
            </Link>
          </div>
        </div>
      </section>

      <RaidBossShowcase />
    </div>
  );
}
