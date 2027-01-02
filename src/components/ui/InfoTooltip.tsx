"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface InfoTooltipProps {
  text: string;
  label?: string;
  className?: string;
  title?: string;
}

/**
 * Compact accessible "i" info popover button.
 * Works on both desktop click and mobile tap, uses viewport-clamped fixed
 * positioning so it never gets clipped inside overflow-x-auto tables/cards,
 * and stops propagation so it can safely sit inside sortable <th> or <label>.
 */
export function InfoTooltip({
  text,
  label = "More info",
  title,
  className,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 264;
    const below = rect.top < 150;
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const top = below ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left, below });
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || tipRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  const toggle = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!open) updatePosition();
    setOpen((v) => !v);
  };

  return (
    <span className={cn("inline-flex items-center align-middle", className)}>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-expanded={open}
        title={label}
        className={cn(
          "inline-flex items-center justify-center w-4 h-4 rounded-full border text-[10px] font-bold leading-none transition-colors cursor-pointer shrink-0 normal-case",
          open
            ? "border-yellow-400 bg-yellow-400/20 text-yellow-300"
            : "border-white/25 bg-white/5 text-gray-300 hover:border-yellow-400/70 hover:text-yellow-300"
        )}
      >
        i
      </button>

      {open && (
        <div
          ref={tipRef}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: coords.top,
            left: coords.left,
            width: 264,
            transform: coords.below ? "none" : "translateY(-100%)",
          }}
          className="z-[100] rounded-xl border border-yellow-400/35 bg-slate-950/95 backdrop-blur-md p-3 text-left text-[11px] font-normal normal-case tracking-normal text-gray-200 shadow-2xl leading-relaxed"
        >
          {title && (
            <div className="font-bold text-yellow-300 mb-1 text-[11px]">{title}</div>
          )}
          <p>{text}</p>
        </div>
      )}
    </span>
  );
}
