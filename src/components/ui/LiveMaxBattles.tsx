"use client";

import { useEffect, useState } from "react";
import { fetchLiveEvents, LiveEvent } from "@/lib/data/live";
import { cn, safeExternalUrl } from "@/lib/utils";

function formatWindow(startMs: number | null, endMs: number | null): string {
  const fmt = (ms: number | null) => {
    if (!ms) return "";
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };
  const s = fmt(startMs);
  const e = fmt(endMs);
  if (s && e && s !== e) return `${s} – ${e}`;
  return s || e || "TBA";
}

export function LiveMaxBattles() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const now = Date.now();
    fetchLiveEvents()
      .then((all) => {
        if (cancelled) return;
        const maxOnly = all.filter((ev) => {
          if (ev.endTime && ev.endTime < now) return false;
          const hay = `${ev.category || ""} ${ev.title || ""}`;
          return /max-battles|max-mondays|dynamax|gigantamax|max battle|max monday/i.test(hay);
        });
        maxOnly.sort((a, b) => (a.startTime ?? Infinity) - (b.startTime ?? Infinity));
        const seen = new Set<string>();
        const unique = maxOnly.filter((ev) => {
          if (seen.has(ev.id)) return false;
          seen.add(ev.id);
          return true;
        });
        setEvents(unique.slice(0, 8));
      })
      .catch(() => {
        // Keep silent if live events unavailable
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || events.length === 0) return null;

  const now = Date.now();

  return (
    <section className="card p-4 bg-gradient-to-br from-fuchsia-950/25 via-slate-900/90 to-slate-950 border-fuchsia-500/25 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-fuchsia-200">
            Live &amp; Upcoming Max Battle Rotation (LeekDuck)
          </h2>
          <p className="text-xs text-gray-400">
            Active and scheduled Max Mondays &amp; Gigantamax Max Battle Days synced from LeekDuck events.
          </p>
        </div>
        <a
          href="https://leekduck.com/events/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-yellow-400 hover:underline"
        >
          LeekDuck Schedule ↗
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {events.map((ev) => {
          const isActive =
            ev.startTime !== null && ev.startTime <= now && (!ev.endTime || ev.endTime >= now);
          const safeUrl = safeExternalUrl(ev.articleUrl) || "https://leekduck.com/events/";
          const safeImg = safeExternalUrl(ev.bannerUrl);
          return (
            <a
              key={ev.id}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex items-center gap-3 rounded-lg border p-2.5 transition-colors hover:border-yellow-400/50",
                isActive
                  ? "bg-emerald-950/25 border-emerald-500/40"
                  : "bg-slate-900/75 border-white/10"
              )}
            >
              {safeImg && (
                <img
                  src={safeImg}
                  alt={ev.title}
                  width={56}
                  height={40}
                  loading="lazy"
                  className="w-14 h-10 object-cover rounded shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0",
                      isActive
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-fuchsia-500/20 text-fuchsia-300"
                    )}
                  >
                    {isActive ? "Live" : /gigantamax/i.test(ev.title) ? "G-Max" : "D-Max"}
                  </span>
                  <span className="text-[10px] text-gray-400 font-mono truncate">
                    {formatWindow(ev.startTime, ev.endTime)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">
                  {ev.title}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
