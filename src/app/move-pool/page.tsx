import { Metadata } from "next";
import Link from "next/link";
import { MovePoolExplorer } from "@/components/ui/MovePoolExplorer";

export const metadata: Metadata = {
  title: "Move Pool & Plus Move Tracker | GO Companion",
  description:
    "Track new Pokémon GO moves listed on GameInfo, Mega Plus Moves (+), learnset changes, balance updates, and likely Mega recipients predicted from LeekDuck.",
};

export default function MovePoolPage() {
  return (
    <div className="container-main py-4 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-fuchsia-950/30 via-slate-900/90 to-slate-950 border-fuchsia-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Move Pool &amp; Plus Moves
            </h1>
            <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
              GameInfo-tracked moves, Mega Plus Moves (+), and likely recipients from upcoming LeekDuck schedules.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/events" className="btn-secondary text-xs py-1.5 px-3">
              📅 Events
            </Link>
            <Link href="/raid-bosses" className="btn-secondary text-xs py-1.5 px-3">
              💥 Raids
            </Link>
            <Link href="/pokedex" className="btn-primary text-xs py-1.5 px-3">
              📖 Pokédex
            </Link>
          </div>
        </div>
      </section>

      <MovePoolExplorer />
    </div>
  );
}
