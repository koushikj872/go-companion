import { Metadata } from "next";
import Link from "next/link";
import { LiveRaidCounters } from "@/components/ui/LiveRaidCounters";

export const metadata: Metadata = {
  title: "Live Raid Counters | GO Companion",
  description:
    "Best raid counters for current active Pokémon GO Raid Bosses (Mega, 5-Star, Shadow, 3-Star, 1-Star) with double weaknesses, weather boost, Party Power, and trainer estimator.",
};

export default function RaidCountersPage() {
  return (
    <div className="container-main py-4 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-rose-950/30 via-slate-900/90 to-slate-950 border-rose-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Live Raid Counters
            </h1>
            <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
              Optimal counters for active LeekDuck Raid Bosses or any custom boss — with 2.56× weaknesses, Mega Level 1–4, Shadows, and Party Power.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/raid-bosses" className="btn-secondary text-xs py-1.5 px-3">
              💥 Raid Bosses
            </Link>
            <Link href="/db/best/raid-attackers" className="btn-secondary text-xs py-1.5 px-3">
              🏆 Tier List
            </Link>
            <Link href="/move-pool" className="btn-secondary text-xs py-1.5 px-3">
              ⚡ Move Pool
            </Link>
          </div>
        </div>
      </section>

      <LiveRaidCounters />
    </div>
  );
}
