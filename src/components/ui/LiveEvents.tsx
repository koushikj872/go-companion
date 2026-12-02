"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Event } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const EVENTS_URL =
  "https://raw.githubusercontent.com/zhenga8533/leak-duck/data/events.json";

export function LiveEvents() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchEvents() {
      try {
        const res = await fetch(EVENTS_URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // leak-duck events.json is an array of event objects
        const arr: Event[] = Array.isArray(data) ? data : [];
        if (!cancelled) {
          setEvents(arr);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
          // Fallback: try baked-in data from public/data/live/events.json
          try {
            const bakedRes = await fetch("/data/live/events.json", {
              cache: "no-store",
            });
            if (bakedRes.ok) {
              const baked = await bakedRes.json();
              const arr: Event[] = Array.isArray(baked) ? baked : [];
              if (!cancelled) setEvents(arr);
            }
          } catch {
            // silent fallback failure
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }

      return () => {
        cancelled = true;
      };
    }

    fetchEvents();
  }, []);

  if (loading) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Loading live events…
      </div>
    );
  }

  if (error && events.length === 0) {
    return (
      <div className="card text-center py-12 text-gray-400 text-sm">
        Could not load live events: {error}
      </div>
    );
  }

  const now = new Date();
  const active = events.filter((e) => {
    const start = new Date(e.startDate);
    const end = e.endDate ? new Date(e.endDate) : new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
    return start <= now && now <= end;
  });
  const upcoming = events.filter((e) => new Date(e.startDate) > now);

  return (
    <div className="space-y-6">
      <div className="card border-l-4 border-yellow-400 bg-yellow-500/5">
        <div className="p-4">
          <h3 className="text-lg font-bold text-yellow-800 flex items-center gap-2">
            <span>📅</span>
            <span>Live Events</span>
          </h3>
          <p className="text-sm text-yellow-700 mt-1">
            Data provided by{" "}
            <a
              href="https://leekduck.com"
              target="_blank"
              rel="noopener"
              className="font-bold text-yellow-700 hover:underline"
            >
              LeekDuck
            </a>
            . Updated hourly.
          </p>
        </div>
      </div>

      {active.length > 0 && (
        <div className="card">
          <div className="p-4 border-b border-gray-100">
            <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
              Now Active ({active.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {active.map((e) => (
              <div key={e.id} className="p-3 rounded-lg bg-white border border-gray-200 flex flex-col">
                <div className="flex items-start gap-2">
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">
                    {e.eventType.replace(/-/g, " ").toUpperCase()}
                  </span>
                </div>
                <h5 className="font-bold text-gray-800 mt-2">{e.name}</h5>
                <p className="text-xs text-gray-600 mt-1">{e.heading}</p>
                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
                  <span>📅</span>
                  <span>{new Date(e.startDate).toLocaleDateString()}</span>
                  {e.endDate && (
                    <>
                      <span> to </span>
                      <span>{new Date(e.endDate).toLocaleDateString()}</span>
                    </>
                  )}
                </div>
                <Link
                  href={e.link}
                  target="_blank"
                  rel="noopener"
                  className="mt-2 inline-block text-sm font-bold text-blue-600 hover:underline"
                >
                  View on LeekDuck →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="card">
          <div className="p-4 border-b border-gray-100">
            <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
              Coming Up ({upcoming.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {upcoming.slice(0, 6).map((e) => (
              <div key={e.id} className="p-3 rounded-lg bg-white border border-gray-200 flex flex-col">
                <div className="flex items-start gap-2">
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">
                    {e.eventType.replace(/-/g, " ").toUpperCase()}
                  </span>
                </div>
                <h5 className="font-bold text-gray-800 mt-2">{e.name}</h5>
                <p className="text-xs text-gray-600 mt-1">{e.heading}</p>
                <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
                  <span>📅</span>
                  <span>{new Date(e.startDate).toLocaleDateString()}</span>
                </div>
                <Link
                  href={e.link}
                  target="_blank"
                  rel="noopener"
                  className="mt-2 inline-block text-sm font-bold text-blue-600 hover:underline"
                >
                  View on LeekDuck →
                </Link>
              </div>
            ))}
            {upcoming.length > 6 && (
              <div className="col-span-full text-center text-xs text-gray-500 mt-2">
                +{upcoming.length - 6} more upcoming events
              </div>
            )}
          </div>
        </div>
      )}

      {active.length === 0 && upcoming.length === 0 && events.length > 0 && (
        <div className="card text-center py-8 text-gray-500 text-sm">
          No active or upcoming events right now.
        </div>
      )}
    </div>
  );
}
