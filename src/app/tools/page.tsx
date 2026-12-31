import { Metadata } from "next";
import { TrainerTools } from "@/components/ui/TrainerTools";

export const metadata: Metadata = {
  title: "Search String Generator & Checklists",
  description:
    "Generate copy-paste Pokémon GO search strings (4*, PvP IVs, cleanup, Raid ready) and track Shiny, Lucky, and Mega Level 1–4 progress locally in your browser with JSON backup.",
};

export default function ToolsPage() {
  return (
    <div className="container-main py-4 sm:py-6 space-y-4">
      <section className="card px-4 py-3.5 bg-gradient-to-br from-emerald-950/30 via-slate-900/95 to-slate-950 border-emerald-500/25">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Trainer Tools &amp; Checklists
        </h1>
        <p className="text-gray-300 text-xs sm:text-sm mt-0.5">
          Copy-paste Pokémon GO search strings plus browser-saved Shiny, Lucky, and Mega Level 1–4 checklists (with JSON Export/Import).
        </p>
      </section>

      <TrainerTools />
    </div>
  );
}
