import { Metadata } from "next";
import Link from "next/link";
import { RocketHub } from "@/components/ui/RocketHub";

export const metadata: Metadata = {
  title: "Team GO Rocket Lineups & Radar Tracker",
  description:
    "Live Team GO Rocket lineups for Giovanni, Cliff, Arlo, Sierra, and every Grunt with dialogue quotes, catchable Shadow Shiny encounters, weaknesses, best counters, and a browser-saved Radar tracker.",
};

export default function RocketPage() {
  return (
    <div className="container-main py-4 sm:py-6 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-rose-950/35 via-slate-900/95 to-slate-950 border-rose-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Team GO Rocket Hub
            </h1>
            <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
              Live Giovanni, Cliff, Arlo, Sierra &amp; Grunt lineups, dialogue quotes, Shadow Shiny encounters, best counters, and your Radar tracker.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/raid-counters" className="btn-secondary text-xs py-1.5 px-3">
              ⚔️ Raid Counters
            </Link>
            <Link href="/type-chart" className="btn-secondary text-xs py-1.5 px-3">
              📊 Type Chart
            </Link>
            <Link href="/events" className="btn-secondary text-xs py-1.5 px-3">
              📅 Events
            </Link>
          </div>
        </div>
      </section>

      <RocketHub />
    </div>
  );
}
