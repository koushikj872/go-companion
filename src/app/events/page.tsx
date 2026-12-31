import { Metadata } from "next";
import Link from "next/link";
import { LiveEvents } from "@/components/ui/LiveEvents";
import { RaidBossShowcase } from "@/components/ui/RaidBossShowcase";
import { EggSection } from "@/components/ui/EggSection";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

export const metadata: Metadata = {
  title: "Live Events, Raid Bosses & Eggs",
  description:
    "Current Pokémon GO live events, active raid bosses, and egg hatch pools powered by LeekDuck.",
};

export default function EventsPage() {
  return (
    <div className="container-main py-8 space-y-10">
      <section className="card bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Live Events, Raid Bosses &amp; Eggs
            </h1>
            <p className="text-gray-300 text-sm sm:text-base mt-1">
              Active Pokémon GO events, upcoming schedules, current Raid Boss rotations, and Egg hatch pools from LeekDuck.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <DataFreshnessBadge feedKey="events" label="Events" maxAgeHours={36} />
              <DataFreshnessBadge feedKey="raids" label="Raids" maxAgeHours={36} />
              <DataFreshnessBadge feedKey="eggs" label="Eggs" maxAgeHours={72} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/news" className="btn-secondary text-xs">
              📰 News
            </Link>
            <Link href="/raid-bosses" className="btn-secondary text-xs">
              💥 Raid Bosses
            </Link>
            <Link href="/eggs" className="btn-secondary text-xs">
              🥚 Eggs
            </Link>
          </div>
        </div>
      </section>

      <LiveEvents />

      <RaidBossShowcase />

      <EggSection />
    </div>
  );
}
