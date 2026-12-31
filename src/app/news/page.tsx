import { Metadata } from "next";
import Link from "next/link";
import { NewsFeed } from "@/components/ui/NewsFeed";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";

export const metadata: Metadata = {
  title: "Pokémon GO News & Announcements",
  description:
    "Latest Pokémon GO Seasons, Community Days, GO Pass updates, Research announcements, and featured event bonuses.",
};

export default function NewsPage() {
  return (
    <div className="container-main py-8 space-y-8">
      <section className="card bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Pokémon GO News &amp; Updates
            </h1>
            <p className="text-gray-300 text-sm sm:text-base mt-1">
              Current Season announcements, Community Days, GO Pass bonuses, and upcoming event news.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <DataFreshnessBadge feedKey="events" label="Events / News" maxAgeHours={36} />
              <DataFreshnessBadge feedKey="raids" label="Raids" maxAgeHours={36} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/events" className="btn-secondary text-xs">
              📅 Events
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

      <NewsFeed />
    </div>
  );
}
