import { Metadata } from "next";
import { LiveEvents } from "@/components/ui/LiveEvents";
import { RaidBossShowcase } from "@/components/ui/RaidBossShowcase";
import { EggSection } from "@/components/ui/EggSection";

export const metadata: Metadata = {
  title: "Live Events & Raid Bosses | GO Companion",
  description:
    "Current Pokémon GO raid bosses, events, and egg hatches. Data provided by LeekDuck, updated hourly.",
};

export default function EventsPage() {
  return (
    <div className="container-main py-8 space-y-8">
      <header className="mb-6">
        <h1 className="text-3xl font-extrabold text-white mb-2">
          Live Events & Raid Bosses
        </h1>
        <p className="text-gray-400 text-sm">
          Current Pokémon GO raid bosses, active events, and egg hatches. Data
          provided by LeekDuck, updated hourly.
        </p>
      </header>

      <LiveEvents />

      <RaidBossShowcase />

      <EggSection />
    </div>
  );
}
