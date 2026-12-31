import { Metadata } from "next";
import Link from "next/link";
import { PokemonComparer } from "@/components/ui/PokemonComparer";

export const metadata: Metadata = {
  title: "Side-by-Side Pokémon Comparer",
  description:
    "Compare up to 4 Pokémon GO species or forms (Mega, Shadow, Legendaries) side by side across stats, Max CP, best raid movesets, eDPS, TDO, ER, Plus Moves, and weaknesses.",
};

export default function ComparePage() {
  return (
    <div className="container-main py-4 sm:py-6 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-sky-950/35 via-slate-900/95 to-slate-950 border-sky-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Pokémon Comparer
            </h1>
            <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
              Compare 2–4 Pokémon side by side: base stats, Max CP, best raid movesets, eDPS/TDO/ER, Mega Plus Moves, and weaknesses.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/db/best/raid-attackers" className="btn-secondary text-xs py-1.5 px-3">
              🏆 Tier List
            </Link>
            <Link href="/raid-counters" className="btn-secondary text-xs py-1.5 px-3">
              ⚔️ Raid Counters
            </Link>
          </div>
        </div>
      </section>

      <PokemonComparer />
    </div>
  );
}
