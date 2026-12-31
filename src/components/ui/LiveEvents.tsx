"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchLiveEvents, LiveEvent } from "@/lib/data/live";
import { cn, safeExternalUrl } from "@/lib/utils";

function formatEventDateRange(startMs: number | null, endMs: number | null, isLocalTime: boolean): string {
  if (!startMs) return "Schedule TBA";
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  };
  const startStr = new Date(startMs).toLocaleDateString(undefined, opts);
  if (!endMs) return `${startStr}${isLocalTime ? " (local)" : ""}`;
  const endStr = new Date(endMs).toLocaleDateString(undefined, opts);
  if (startStr === endStr) {
    const startTime = new Date(startMs).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const endTime = new Date(endMs).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return `${startStr}, ${startTime} – ${endTime}${isLocalTime ? " (local)" : ""}`;
  }
  return `${startStr} – ${endStr}${isLocalTime ? " (local)" : ""}`;
}

export function LiveEvents() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "upcoming">("all");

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
          setError(err instanceof Error ? err.message : "Failed to load events");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const e of events) set.add(e.category);
    return Array.from(set).sort();
  }, [events]);

  const { activeEvents, upcomingEvents, recentEvents } = useMemo(() => {
    const now = Date.now();
    const filteredByCat =
      selectedCategory === "all"
        ? events
        : events.filter((e) => e.category === selectedCategory);

    const active: LiveEvent[] = [];
    const upcoming: LiveEvent[] = [];
    const recent: LiveEvent[] = [];

    for (const ev of filteredByCat) {
      const start = ev.startTime;
      const end = ev.endTime ?? (start ? start + 7 * 24 * 60 * 60 * 1000 : null);
      if (start !== null && start <= now && (end === null || now <= end)) {
        active.push(ev);
      } else if (start !== null && start > now) {
        upcoming.push(ev);
      } else {
        recent.push(ev);
      }
    }

    active.sort((a, b) => (a.endTime ?? Infinity) - (b.endTime ?? Infinity));
    upcoming.sort((a, b) => (a.startTime ?? Infinity) - (b.startTime ?? Infinity));
    return { activeEvents: active, upcomingEvents: upcoming, recentEvents: recent };
  }, [events, selectedCategory]);

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading live Pokémon GO events…
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="card text-center py-12 text-red-400 text-sm">
        Could not load live events: {error}
      </div>
    );
  }

  const showActive = statusFilter === "all" || statusFilter === "active";
  const showUpcoming = statusFilter === "all" || statusFilter === "upcoming";

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-l-yellow-400 bg-yellow-500/5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-yellow-300 flex items-center gap-2">
              <span>📅</span>
              <span>Live &amp; Upcoming Events</span>
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Data provided by{" "}
              <a
                href="https://leekduck.com/events/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-yellow-400 hover:underline font-medium"
              >
                LeekDuck
              </a>{" "}
              • {activeEvents.length} Active • {upcomingEvents.length} Upcoming
            </p>
          </div>

          <div className="flex gap-1.5">
            {(
              [
                { key: "all", label: "All" },
                { key: "active", label: `Active (${activeEvents.length})` },
                { key: "upcoming", label: `Upcoming (${upcomingEvents.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                  statusFilter === tab.key
                    ? "bg-yellow-500/20 text-yellow-300 border-yellow-400/40"
                    : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={cn(
              "px-2.5 py-1 rounded text-xs font-medium border transition-colors cursor-pointer",
              selectedCategory === "all"
                ? "bg-white text-slate-950 border-white"
                : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
            )}
          >
            All Categories ({events.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory((cur) => (cur === cat ? "all" : cat))}
              className={cn(
                "px-2.5 py-1 rounded text-xs font-medium border transition-colors cursor-pointer",
                selectedCategory === cat
                  ? "bg-yellow-500/20 text-yellow-300 border-yellow-400/40"
                  : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {showActive && activeEvents.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Active Now ({activeEvents.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} isActive />
            ))}
          </div>
        </section>
      )}

      {showUpcoming && upcomingEvents.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-sky-400 uppercase tracking-wider">
            Coming Up ({upcomingEvents.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {statusFilter === "all" && recentEvents.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">
            Other Scheduled / Recently Ended ({recentEvents.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentEvents.slice(0, 9).map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {activeEvents.length === 0 && upcomingEvents.length === 0 && recentEvents.length === 0 && (
        <div className="card text-center py-8 text-gray-400 text-sm">
          No events match the selected filters.
        </div>
      )}
    </div>
  );
}

function EventCard({ event, isActive = false }: { event: LiveEvent; isActive?: boolean }) {
  const highlights = [...event.featured, ...event.raids].slice(0, 6);

  return (
    <article
      className={cn(
        "card p-0 overflow-hidden flex flex-col justify-between transition-colors",
        isActive ? "border-emerald-500/40 bg-slate-900/90" : "border-white/10 bg-slate-900/60"
      )}
    >
      <div>
        {event.bannerUrl && (
          <div className="h-32 w-full bg-slate-950 overflow-hidden relative">
            <img
              src={event.bannerUrl}
              alt={event.title}
              loading="lazy"
              className="w-full h-full object-cover opacity-85"
            />
            <span
              className={cn(
                "absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded border backdrop-blur-sm",
                isActive
                  ? "bg-emerald-950/80 text-emerald-300 border-emerald-400/40"
                  : "bg-slate-950/80 text-sky-300 border-sky-400/30"
              )}
            >
              {event.category}
            </span>
          </div>
        )}

        <div className="p-4 space-y-2">
          {!event.bannerUrl && (
            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
              {event.category}
            </span>
          )}
          <h4 className="font-bold text-white leading-snug">{event.title}</h4>
          <p className="text-xs text-gray-400 font-mono">
            🗓️ {formatEventDateRange(event.startTime, event.endTime, event.isLocalTime)}
          </p>

          {event.description && (
            <p className="text-xs text-gray-300 line-clamp-3 leading-relaxed">
              {event.description}
            </p>
          )}

          {event.bonuses.length > 0 && (
            <ul className="space-y-1 pt-1">
              {event.bonuses.slice(0, 3).map((b, i) => (
                <li key={i} className="text-[11px] text-amber-300/90 flex items-start gap-1.5">
                  <span className="shrink-0">★</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}

          {highlights.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {highlights.map((mon, idx) =>
                mon.pokedexId ? (
                  <Link
                    key={`${mon.name}-${idx}`}
                    href={`/pokedex/${mon.pokedexId}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-200"
                  >
                    {mon.assetUrl && (
                      <img src={mon.assetUrl} alt={mon.name} className="w-4 h-4 object-contain" />
                    )}
                    <span>{mon.name}</span>
                  </Link>
                ) : (
                  <span
                    key={`${mon.name}-${idx}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] text-gray-300"
                  >
                    {mon.name}
                  </span>
                )
              )}
            </div>
          )}
        </div>
      </div>

      <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between text-xs">
        <a
          href={safeExternalUrl(event.articleUrl) || "https://leekduck.com/events/"}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-yellow-400 hover:underline"
        >
          View on LeekDuck ↗
        </a>
        {isActive && <span className="text-emerald-400 font-semibold">Live</span>}
      </div>
    </article>
  );
}
