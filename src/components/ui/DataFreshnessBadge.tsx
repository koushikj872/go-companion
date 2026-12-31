"use client";

import { useEffect, useState } from "react";
import { BASE_PATH } from "@/lib/base-path";
import { cn } from "@/lib/utils";

export interface SourceFreshnessEntry {
  updatedAt: string | null;
  lastAttemptAt?: string | null;
  status: "ok" | "stale_fallback";
  source?: string;
  warning?: string | null;
}

type FreshnessKey = "events" | "raids" | "eggs" | "rocket" | "move_pool" | "pokedex";

interface DataFreshnessBadgeProps {
  /** Key to fetch from /data/live/metadata.json or /data/processed/metadata.json */
  feedKey?: FreshnessKey;
  /** Or pass SSR-loaded timestamp directly (e.g., PvP overall.json generatedAt) */
  updatedAt?: string | null;
  source?: string;
  status?: "ok" | "stale_fallback";
  warning?: string | null;
  label?: string;
  maxAgeHours?: number;
  className?: string;
}

function formatAgeAndDate(iso: string | null): { text: string; ageHours: number } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const ageMs = Date.now() - d.getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  const dateLabel = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  let rel = "just now";
  if (ageHours >= 48) rel = `${Math.floor(ageHours / 24)}d ago`;
  else if (ageHours >= 1) rel = `${Math.floor(ageHours)}h ago`;
  else if (ageMs >= 60 * 1000) rel = `${Math.floor(ageMs / (60 * 1000))}m ago`;
  return { text: `${dateLabel} (${rel})`, ageHours };
}

export function DataFreshnessBadge({
  feedKey,
  updatedAt: propUpdatedAt,
  source: propSource,
  status: propStatus,
  warning: propWarning,
  label = "Data updated",
  maxAgeHours = 36,
  className,
}: DataFreshnessBadgeProps) {
  const [mounted, setMounted] = useState(false);
  const [entry, setEntry] = useState<SourceFreshnessEntry | null>(
    propUpdatedAt !== undefined
      ? {
          updatedAt: propUpdatedAt,
          status: propStatus ?? "ok",
          source: propSource,
          warning: propWarning ?? null,
        }
      : null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!feedKey) return;
    let cancelled = false;
    const url =
      feedKey === "pokedex"
        ? `${BASE_PATH}/data/processed/metadata.json`
        : `${BASE_PATH}/data/live/metadata.json`;

    fetch(url, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        if (feedKey === "pokedex") {
          setEntry({
            updatedAt: json.updatedAt ?? null,
            status: json.status === "stale_fallback" ? "stale_fallback" : "ok",
            source: json.source || "GameMaster + PoGoAPI + GameInfo",
            warning: json.warning ?? null,
          });
        } else {
          const item = json.sources?.[feedKey] || null;
          if (item) setEntry(item);
        }
      })
      .catch(() => {
        // Keep silent if metadata file isn't available yet
      });

    return () => {
      cancelled = true;
    };
  }, [feedKey]);

  const effective = propUpdatedAt !== undefined
    ? {
        updatedAt: propUpdatedAt,
        status: propStatus ?? "ok",
        source: propSource,
        warning: propWarning ?? null,
      }
    : entry;

  if (!effective) return null;

  // Defer Date.now() relative time and locale formatting until client mount
  // so SSR HTML and initial client hydration always match (prevents React #418).
  const parsed = mounted ? formatAgeAndDate(effective.updatedAt) : null;
  const staticDate = effective.updatedAt ? String(effective.updatedAt).slice(0, 10) : "Unknown";
  const isAged = parsed ? parsed.ageHours > maxAgeHours : false;
  const isFallback = effective.status === "stale_fallback";
  const showWarning = isFallback || isAged;

  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] leading-tight",
        showWarning
          ? "bg-amber-500/10 border-amber-400/35 text-amber-200"
          : "bg-emerald-500/10 border-emerald-400/25 text-emerald-200",
        className
      )}
    >
      <span
        className={cn(
          "inline-block w-1.5 h-1.5 rounded-full shrink-0",
          showWarning ? "bg-amber-400" : "bg-emerald-400"
        )}
      />
      <span className="font-medium">
        {label}:{" "}
        <strong className="font-mono text-white">
          {parsed ? parsed.text : staticDate}
        </strong>
      </span>
      {effective.source && (
        <span className="text-gray-400">· {effective.source}</span>
      )}
      {isFallback && (
        <span className="font-semibold text-amber-300">
          ⚠ Showing cached fallback{effective.warning ? ` (${effective.warning})` : ""}
        </span>
      )}
      {!isFallback && isAged && (
        <span className="font-semibold text-amber-300">
          ⚠ Cached snapshot (&gt;{Math.round(maxAgeHours / 24)}d old)
        </span>
      )}
    </div>
  );
}
