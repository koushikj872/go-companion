"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavLinkItem {
  href: string;
  label: string;
  desc: string;
  icon: string;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavLinkItem[];
  matchPrefixes: string[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "pokedex",
    label: "Pokédex",
    matchPrefixes: ["/pokedex", "/moves", "/move-pool", "/type-chart", "/compare"],
    items: [
      { href: "/pokedex", label: "All Pokémon", desc: "Stats, forms, moves & CP milestones", icon: "📖" },
      { href: "/pokedex?max=only", label: "Max Pokédex", desc: "Dynamax & Gigantamax forms", icon: "✨" },
      { href: "/moves", label: "Moves Database", desc: "All fast, charged, Plus & Max moves", icon: "🎯" },
      { href: "/move-pool", label: "Move Pool & Plus Moves", desc: "Upcoming moves & ranking impact", icon: "⚡" },
      { href: "/type-chart", label: "Type Chart", desc: "18×18 Pokémon GO effectiveness matrix", icon: "🧩" },
      { href: "/compare", label: "Compare Pokémon", desc: "Side-by-side stat & raid comparison", icon: "⚖️" },
    ],
  },
  {
    id: "raids",
    label: "Raids & Battles",
    matchPrefixes: [
      "/db/best/raid-attackers",
      "/db/best/attackers-per-type",
      "/db/best/dynamax-attackers-per-type",
      "/db/best/gym-defenders",
      "/raid-counters",
      "/raid-bosses",
      "/rocket",
    ],
    items: [
      { href: "/db/best/raid-attackers", label: "Top Raid Attackers", desc: "Tier list by type, Weather & Party Power", icon: "🏆" },
      { href: "/raid-counters", label: "Live Raid Counters", desc: "Exact counters & TTW for active bosses", icon: "⚔️" },
      { href: "/raid-bosses", label: "Current Raid Bosses", desc: "Active tiers, shiny odds & catch CPs", icon: "👹" },
      { href: "/db/best/dynamax-attackers-per-type", label: "Max Battle Attackers", desc: "Best Dynamax & Gigantamax counters", icon: "💥" },
      { href: "/db/best/gym-defenders", label: "Gym Defenders", desc: "Eligible tanks ranked by bulk & AI DPS", icon: "🛡️" },
      { href: "/rocket", label: "Team GO Rocket", desc: "Grunt, Leader & Giovanni lineups", icon: "🚀" },
    ],
  },
  {
    id: "live",
    label: "Live",
    matchPrefixes: ["/events", "/eggs", "/news"],
    items: [
      { href: "/events", label: "Live Events", desc: "Active & upcoming events synced daily", icon: "📅" },
      { href: "/eggs", label: "Egg Pool Updates", desc: "Current 2/5/7/10/12 km hatches & tiers", icon: "🥚" },
      { href: "/news", label: "News & Updates", desc: "Latest announcements & rotations", icon: "📰" },
    ],
  },
  {
    id: "pvp",
    label: "PvP",
    matchPrefixes: ["/db/pvp", "/pvp", "/db/best/great-league", "/db/best/ultra-league", "/db/best/master-league"],
    items: [
      { href: "/db/pvp", label: "PvP Overview", desc: "Fresh rankings powered by PvPoke", icon: "🥇" },
      { href: "/db/best/great-league", label: "Great League", desc: "Best picks under 1,500 CP cap", icon: "🔵" },
      { href: "/db/best/ultra-league", label: "Ultra League", desc: "Best picks under 2,500 CP cap", icon: "🟡" },
      { href: "/db/best/master-league", label: "Master League", desc: "Uncapped Level 50 meta rankings", icon: "🟣" },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    matchPrefixes: ["/iv-calculator", "/tools", "/credits"],
    items: [
      { href: "/iv-calculator", label: "IV Calculator", desc: "Reverse CP/HP/Dust & PvP IV Rank #1–#4096", icon: "🧮" },
      { href: "/tools", label: "Search Strings & Checklists", desc: "Safe cleanup strings & catch trackers", icon: "🧰" },
      { href: "/credits", label: "Credits & Data Sources", desc: "Community datasets & acknowledgments", icon: "🙏" },
    ],
  },
];

export function Nav() {
  const pathname = usePathname();
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // Close menus on route change
  useEffect(() => {
    setOpenGroupId(null);
    setMobileOpen(false);
  }, [pathname]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!openGroupId) return;
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroupId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenGroupId(null);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [openGroupId]);

  const isGroupActive = (g: NavGroup) =>
    g.matchPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <nav
      ref={navRef}
      className="sticky top-0 z-50 w-full bg-slate-950/85 backdrop-blur-md border-b border-white/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white shrink-0 group"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 text-slate-950 text-sm shadow-sm group-hover:scale-105 transition-transform">
              ⚡
            </span>
            <span>GO Companion</span>
          </Link>

          {/* Desktop grouped dropdown navigation */}
          <div className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap",
                pathname === "/"
                  ? "bg-yellow-400/15 text-yellow-300"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              )}
            >
              Home
            </Link>

            {NAV_GROUPS.map((group) => {
              const isOpen = openGroupId === group.id;
              const active = isGroupActive(group);
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroupId((curr) => (curr === group.id ? null : group.id))}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 cursor-pointer",
                      isOpen || active
                        ? "bg-yellow-400/15 text-yellow-300"
                        : "text-gray-300 hover:text-white hover:bg-white/5"
                    )}
                  >
                    <span>{group.label}</span>
                    <svg
                      className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {isOpen && (
                    <div
                      className={cn(
                        "absolute top-full mt-2 w-72 rounded-2xl border border-white/12 bg-slate-950/95 backdrop-blur-xl p-2 shadow-2xl z-[60]",
                        group.id === "tools" || group.id === "pvp" ? "right-0" : "left-0"
                      )}
                    >
                      {group.items.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpenGroupId(null)}
                          className="flex items-start gap-2.5 rounded-xl px-3 py-2 hover:bg-white/8 transition-colors group"
                        >
                          <span className="text-base leading-none mt-0.5 shrink-0">{item.icon}</span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-white group-hover:text-yellow-300 transition-colors">
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-gray-400 leading-snug mt-0.5">
                              {item.desc}
                            </span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right quick-jump CTA on desktop */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <Link
              href="/eggs"
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 transition-colors whitespace-nowrap"
            >
              🥚 Eggs
            </Link>
            <Link
              href="/db/best/raid-attackers"
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-950 transition-colors whitespace-nowrap shadow-sm"
            >
              🏆 Top Attackers
            </Link>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Grouped mobile drawer */}
        {mobileOpen && (
          <div className="md:hidden py-4 border-t border-white/10 max-h-[80vh] overflow-y-auto space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/db/best/raid-attackers"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-yellow-400 text-slate-950 text-center"
              >
                🏆 Top Attackers
              </Link>
              <Link
                href="/eggs"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 border border-white/15 text-white text-center"
              >
                🥚 Egg Pool
              </Link>
            </div>
            {NAV_GROUPS.map((group) => (
              <div key={group.id}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 px-2 mb-1.5">
                  {group.label}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-gray-200 hover:bg-white/5 hover:text-yellow-300"
                    >
                      <span>{item.icon}</span>
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
