"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchLiveEvents, LiveEvent } from "@/lib/data/live";
import { cn, safeExternalUrl } from "@/lib/utils";

const NEWS_PRIORITY_CATEGORIES = new Set([
  "Season",
  "Update",
  "Community Day",
  "GO Pass",
  "Pokémon GO Tour",
  "Pokémon GO Fest",
  "Wild Area",
  "Event",
  "Research",
  "Timed Research",
  "Max Battles",
  "Raid Day",
  "Choose Your Path",
]);

function formatDate(ms: number | null): string {
  if (!ms) return "Ongoing / TBA";
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function NewsFeed() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"highlights" | "all">("highlights");

  useEffect(() => {
    let cancelled = false;
    fetchLiveEvents()
      .then((list) => {
        if (!cancelled) {
          setEvents(list);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load news");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const items = useMemo(() => {
    const now = Date.now();
    const list =
      filterMode === "highlights"
        ? events.filter((e) => NEWS_PRIORITY_CATEGORIES.has(e.category))
        : events;

    // Sort active announcements first (ending soonest), then upcoming NEAREST-first, then past (most recent first)
    return [...list].sort((a, b) => {
      const aBucket =
        a.startTime !== null && a.startTime <= now && (a.endTime ?? Infinity) >= now
          ? 0
          : a.startTime !== null && a.startTime > now
          ? 1
          : 2;
      const bBucket =
        b.startTime !== null && b.startTime <= now && (b.endTime ?? Infinity) >= now
          ? 0
          : b.startTime !== null && b.startTime > now
          ? 1
          : 2;
      if (aBucket !== bBucket) return aBucket - bBucket;
      if (aBucket === 0) return (a.endTime ?? Infinity) - (b.endTime ?? Infinity);
      if (aBucket === 1) return (a.startTime ?? Infinity) - (b.startTime ?? Infinity);
      return (b.startTime ?? 0) - (a.startTime ?? 0);
    });
  }, [events, filterMode]);

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading Pokémon GO news &amp; announcements…
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="card text-center py-12 text-red-400 text-sm">
        Could not load news: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-l-sky-400 bg-sky-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-sky-300 flex items-center gap-2">
            <span>📰</span>
            <span>Seasons, Announcements &amp; Updates ({items.length})</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Official Seasons, Community Days, GO Pass, Research, and major events sourced from LeekDuck.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilterMode("highlights")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer",
              filterMode === "highlights"
                ? "bg-sky-500/20 text-sky-300 border-sky-400/40"
                : "bg-white/5 text-gray-300 border-white/10"
            )}
          >
            Major News
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer",
              filterMode === "all"
                ? "bg-sky-500/20 text-sky-300 border-sky-400/40"
                : "bg-white/5 text-gray-300 border-white/10"
            )}
          >
            All Feed ({events.length})
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {items.map((item) => {
          const now = Date.now();
          const isActive =
            item.startTime !== null &&
            item.startTime <= now &&
            (item.endTime === null || item.endTime >= now);
          const featuredMons = [...item.featured, ...item.raids, ...item.shiny].slice(0, 8);

          return (
            <article
              key={item.id}
              className="card p-0 overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              {item.bannerUrl && (
                <div className="md:col-span-4 bg-slate-950 min-h-[160px] overflow-hidden">
                  <img
                    src={item.bannerUrl}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className={cn("p-5 space-y-2.5 flex flex-col justify-between", item.bannerUrl ? "md:col-span-8" : "md:col-span-12")}>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
                      {item.category}
                    </span>
                    {isActive ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                        Active Now
                      </span>
                    ) : item.endTime !== null && item.endTime < Date.now() ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-700/60 text-gray-300 border border-white/15">
                        Ended
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                        Upcoming
                      </span>
                    )}
                    <span className="text-xs font-mono text-gray-400">
                      {formatDate(item.startTime)}
                      {item.endTime ? ` – ${formatDate(item.endTime)}` : ""}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white">{item.title}</h3>

                  {item.description && (
                    <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line line-clamp-4">
                      {item.description}
                    </p>
                  )}

                  {item.bonuses.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {item.bonuses.slice(0, 6).map((b, i) => (
                        <li key={i} className="text-xs text-amber-300/90 flex items-start gap-1.5">
                          <span className="shrink-0">★</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {featuredMons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {featuredMons.map((m, idx) =>
                        m.pokedexId ? (
                          <Link
                            key={`${m.name}-${idx}`}
                            href={`/pokedex/${m.pokedexId}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200"
                          >
                            {m.assetUrl && (
                              <img src={m.assetUrl} alt={m.name} className="w-4 h-4 object-contain" />
                            )}
                            <span>{m.name}</span>
                          </Link>
                        ) : (
                          <span
                            key={`${m.name}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/10 text-xs text-gray-300"
                          >
                            {m.name}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-white/10 flex justify-end">
                  <a
                    href={safeExternalUrl(item.articleUrl) || "https://leekduck.com/events/"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-yellow-400 hover:underline"
                  >
                    Read Full Announcement on LeekDuck ↗
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
