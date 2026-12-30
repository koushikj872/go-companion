import { Metadata } from "next";
import Link from "next/link";
import { MovePoolExplorer } from "@/components/ui/MovePoolExplorer";

export const metadata: Metadata = {
  title: "Move Pool & Plus Move Tracker | GO Companion",
  description:
    "Track new Pokémon GO moves, Mega Plus Moves (+), GameInfo learnset changes, balance updates, and likely Mega recipients predicted from LeekDuck schedules.",
};

export default function MovePoolPage() {
  return (
    <div className="container-main py-8 space-y-8">
      <section className="card bg-gradient-to-br from-fuchsia-950/30 via-slate-900/90 to-slate-950 border-fuchsia-500/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Move Pool &amp; Plus Moves
            </h1>
            <p className="text-gray-300 text-sm sm:text-base mt-1 max-w-2xl">
              Live feed of newly added moves, Mega Plus Moves (+), Pokémon learnset updates from GameInfo, and likely recipients matched from upcoming LeekDuck Raid Days &amp; Community Days.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/events" className="btn-secondary text-xs">
              📅 Live Events
            </Link>
            <Link href="/raid-bosses" className="btn-secondary text-xs">
              💥 Raid Bosses
            </Link>
            <Link href="/pokedex" className="btn-primary text-xs">
              📖 Pokédex
            </Link>
          </div>
        </div>
      </section>

      <MovePoolExplorer />
    </div>
  );
}
