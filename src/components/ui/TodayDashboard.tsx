"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchLiveEvents,
  fetchLiveRaidSchedule,
  LiveEvent,
  LiveRaidBoss,
} from "@/lib/data/live";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { cn, safeExternalUrl } from "@/lib/utils";

function formatShortDate(ms: number | null): string {
  if (!ms) return "TBA";
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "TBA";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function TodayDashboard() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [bosses, setBosses] = useState<LiveRaidBoss[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchLiveEvents().catch(() => [] as LiveEvent[]),
      fetchLiveRaidSchedule()
        .then((r) => r.bosses)
        .catch(() => [] as LiveRaidBoss[]),
    ])
      .then(([ev, raid]) => {
        if (cancelled) return;
        setEvents(ev);
        setBosses(raid);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const now = Date.now();

  const activeEvents = events
    .filter((ev) => {
      if (ev.startTime === null) return false;
      const end = ev.endTime ?? ev.startTime + 7 * 24 * 60 * 60 * 1000;
      return ev.startTime <= now && now <= end;
    })
    .sort((a, b) => (a.endTime ?? Infinity) - (b.endTime ?? Infinity))
    .slice(0, 4);

  const displayEvents =
    activeEvents.length > 0
      ? activeEvents
      : events
          .filter((ev) => ev.startTime !== null && ev.startTime > now)
          .sort((a, b) => (a.startTime ?? Infinity) - (b.startTime ?? Infinity))
          .slice(0, 4);

  const maxEvents = events
    .filter((ev) => {
      if (ev.endTime && ev.endTime < now) return false;
      return /max-battles|max-mondays|dynamax|gigantamax|max battle|max monday/i.test(
        `${ev.category || ""} ${ev.title || ""}`
      );
    })
    .sort((a, b) => (a.startTime ?? Infinity) - (b.startTime ?? Infinity))
    .slice(0, 4);

  const topBosses = [...bosses]
    .sort((a, b) => Number(a.isShadow) - Number(b.isShadow) || b.tier - a.tier || a.name.localeCompare(b.name))
    .slice(0, 6);

  return (
    <section className="py-8 border-b border-white/10 bg-slate-900/35">
      <div className="container-main space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-white">Today in Pokémon GO</h2>
            <p className="text-xs sm:text-sm text-gray-400">
              Live raids, active events, and upcoming Max Mondays synced from LeekDuck.
            </p>
          </div>
          <DataFreshnessBadge feedKey="raids" label="Live feeds" maxAgeHours={36} />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card h-56 animate-pulse bg-white/5" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Current Raid Bosses */}
            <div className="card p-4 flex flex-col gap-3 border-rose-500/20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-rose-300 uppercase tracking-wider">
                  Current Raid Bosses
                </h3>
                <Link href="/raid-bosses" className="text-xs text-yellow-400 hover:underline">
                  All Raids →
                </Link>
              </div>
              {topBosses.length === 0 ? (
                <p className="text-xs text-gray-500 py-4">Raid rotation currently unavailable.</p>
              ) : (
                <div className="space-y-2">
                  {topBosses.map((b) => (
                    <Link
                      key={b.id}
                      href={`/raid-counters/?boss=${encodeURIComponent((b.pokedexId || b.name).toLowerCase())}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 border border-white/10 px-2.5 py-1.5 hover:border-yellow-400/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {b.assetUrl && (
                          <img
                            src={b.assetUrl}
                            alt={b.name}
                            width={30}
                            height={30}
                            loading="lazy"
                            className="w-[30px] h-[30px] object-contain shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{b.name}</div>
                          <div className="flex items-center gap-1 mt-0.5">
                            {b.types.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" variant="pill" />
                            ))}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-200 border border-rose-400/30 shrink-0">
                        {b.isShadow ? "Shadow " : ""}{b.tierLabel}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Active Events */}
            <div className="card p-4 flex flex-col gap-3 border-yellow-500/20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-yellow-300 uppercase tracking-wider">
                  {activeEvents.length > 0 ? "Active Events" : "Upcoming Events"}
                </h3>
                <Link href="/events" className="text-xs text-yellow-400 hover:underline">
                  All Events →
                </Link>
              </div>
              {displayEvents.length === 0 ? (
                <p className="text-xs text-gray-500 py-4">No active events found.</p>
              ) : (
                <div className="space-y-2">
                  {displayEvents.map((ev) => {
                    const url = safeExternalUrl(ev.articleUrl) || "/events";
                    const isExternal = url.startsWith("https://");
                    const isLive = ev.startTime !== null && ev.startTime <= now;
                    return (
                      <a
                        key={ev.id}
                        href={url}
                        target={isExternal ? "_blank" : undefined}
                        rel={isExternal ? "noopener noreferrer" : undefined}
                        className="block rounded-lg bg-slate-900/70 border border-white/10 px-3 py-2 hover:border-yellow-400/50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                              isLive
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-sky-500/20 text-sky-300"
                            )}
                          >
                            {isLive ? "Live" : "Upcoming"}
                          </span>
                          <span className="text-[10px] font-mono text-gray-400">
                            {formatShortDate(ev.startTime)} – {formatShortDate(ev.endTime)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white line-clamp-2">{ev.title}</div>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Upcoming Max Mondays & Max Battles */}
            <div className="card p-4 flex flex-col gap-3 border-fuchsia-500/20">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-fuchsia-300 uppercase tracking-wider">
                  Max Mondays &amp; Battles
                </h3>
                <Link
                  href="/db/best/dynamax-attackers-per-type"
                  className="text-xs text-yellow-400 hover:underline"
                >
                  Max Tier List →
                </Link>
              </div>
              {maxEvents.length === 0 ? (
                <p className="text-xs text-gray-500 py-4">No upcoming Max Battles scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {maxEvents.map((ev) => {
                    const url = safeExternalUrl(ev.articleUrl) || "/db/best/dynamax-attackers-per-type";
                    const isExternal = url.startsWith("https://");
                    const isGmax = /gigantamax/i.test(ev.title);
                    const isLive = ev.startTime !== null && ev.startTime <= now;
                    return (
                      <a
                        key={ev.id}
                        href={url}
                        target={isExternal ? "_blank" : undefined}
                        rel={isExternal ? "noopener noreferrer" : undefined}
                        className="block rounded-lg bg-slate-900/70 border border-white/10 px-3 py-2 hover:border-fuchsia-400/50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                              isLive
                                ? "bg-emerald-500/20 text-emerald-300"
                                : isGmax
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-fuchsia-500/20 text-fuchsia-300"
                            )}
                          >
                            {isLive ? "Live" : isGmax ? "G-Max" : "D-Max"}
                          </span>
                          <span className="text-[10px] font-mono text-gray-400">
                            {formatShortDate(ev.startTime)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white line-clamp-2">{ev.title}</div>
                      </a>
                    );
                  })}
                </div>
              )}
              <Link
                href="/pokedex/?max=only"
                className="mt-auto text-center text-xs py-1.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/30 text-fuchsia-200 hover:bg-fuchsia-500/25 transition-colors"
              >
                Browse Max Pokédex →
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
