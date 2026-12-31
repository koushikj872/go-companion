"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useGameData } from "@/lib/data/use-game-data";
import { ALL_TYPES } from "@/lib/types/game";
import { cn, matchesPokemonSearch } from "@/lib/utils";

const CHECKLIST_KEY = "go-companion-checklists-v1";

interface ChecklistState {
  caught?: string[];
  shiny: string[];
  lucky: string[];
  megaLevels: Record<string, number>;
}

const DEFAULT_CHECKLIST: ChecklistState = { caught: [], shiny: [], lucky: [], megaLevels: {} };

const SEARCH_PRESETS = [
  { label: "4* Hundos", query: "4*", note: "Perfect 15/15/15 IV Pokémon." },
  { label: "PvP Candidates", query: "0-1attack&3-4defense&3-4hp", note: "Typical low-Attack Great/Ultra League IV spreads." },
  {
    label: "Cleanup candidates — review before transfer",
    query:
      "0*,1*,2*&!4*&!shiny&!shadow&!lucky&!legendary&!mythical&!ultrabeasts&!costume&!favorite&!xxl&!xxs&!#",
    note: "No parentheses (unsupported in Pokémon GO). `!#` excludes ALL tagged Pokémon — run the PvP Candidates search first and tag/favorite any keepers before reviewing cleanup!",
  },
  { label: "Raid Legends", query: "legendary,mythical,ultrabeasts&3*,4*", note: "High-IV Legendaries, Mythicals & Ultra Beasts." },
  { label: "Mega Ready (< Lv.3)", query: "megaevolve&!mega3&!mega4", note: "Mega-eligible Pokémon not yet at Max (Lv.3) or Super Max (Lv.4)." },
  { label: "Super Max (< Lv.4)", query: "megaevolve&!mega4", note: "Mega-eligible Pokémon below new Mega Tier 4 (Super Max)." },
  { label: "Evolve XP Grind", query: "evolve&!shiny&!4*&!legendary", note: "Excludes shiny, 4*, and Legendary species." },
  { label: "Recent (24h, excl. shiny & 4*)", query: "age0&!shiny&!4*", note: "Caught in the last 24 hours, excluding shinies and hundos." },
];

export function TrainerTools() {
  const { pokemon, loading } = useGameData();
  const [activeTab, setActiveTab] = useState<"strings" | "checklist">("strings");

  // Search string builder state
  const [stars, setStars] = useState<string[]>([]);
  const [includeFlags, setIncludeFlags] = useState<string[]>([]);
  const [excludeFlags, setExcludeFlags] = useState<string[]>(["favorite"]);
  const [selectedType, setSelectedType] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [customOut, setCustomOut] = useState("");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Checklist state
  const [checklist, setChecklist] = useState<ChecklistState>(DEFAULT_CHECKLIST);
  const [loaded, setLoaded] = useState(false);
  const [monQuery, setMonQuery] = useState("");
  const [listFilter, setListFilter] = useState<"all" | "mega" | "caught" | "shiny" | "lucky" | "missing_shiny">("all");
  const [importMsg, setImportMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ChecklistState>;
        setChecklist({
          caught: Array.isArray(parsed.caught) ? parsed.caught : [],
          shiny: Array.isArray(parsed.shiny) ? parsed.shiny : [],
          lucky: Array.isArray(parsed.lucky) ? parsed.lucky : [],
          megaLevels: parsed.megaLevels && typeof parsed.megaLevels === "object" ? parsed.megaLevels : {},
        });
      }
    } catch {
      // Ignore storage errors
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklist));
    } catch {
      // Ignore quota errors
    }
  }, [checklist, loaded]);

  const generatedString = useMemo(() => {
    if (customOut) return customOut;
    const parts: string[] = [];
    if (stars.length > 0) parts.push(stars.join(","));
    for (const f of includeFlags) parts.push(f);
    for (const f of excludeFlags) parts.push(`!${f}`);
    if (selectedType) parts.push(selectedType);
    if (maxAge.trim()) parts.push(`age0-${maxAge.trim()}`);
    return parts.join("&") || "4*";
  }, [customOut, stars, includeFlags, excludeFlags, selectedType, maxAge]);

  const toggleArr = (arr: string[], val: string, setter: (next: string[]) => void) => {
    setCustomOut("");
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const copyString = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedText(txt);
      setTimeout(() => setCopiedText(null), 1800);
    } catch {
      setCopiedText("Copy failed — select manually");
      setTimeout(() => setCopiedText(null), 2000);
    }
  };

  const basePokemon = useMemo(() => {
    return (pokemon ?? []).filter((p) => {
      if (p.isShadow || p.isDynamax || p.isGigantamax) return false;
      if (listFilter === "mega" && !p.isMega) return false;
      if (listFilter === "caught" && !(checklist.caught ?? []).includes(p.id)) return false;
      if (listFilter === "shiny" && !checklist.shiny.includes(p.id)) return false;
      if (listFilter === "lucky" && !checklist.lucky.includes(p.id)) return false;
      if (listFilter === "missing_shiny" && checklist.shiny.includes(p.id)) return false;
      if (monQuery.trim() && !matchesPokemonSearch(p, monQuery)) {
        return false;
      }
      return true;
    });
  }, [pokemon, listFilter, monQuery, checklist]);

  const toggleSet = (field: "caught" | "shiny" | "lucky", id: string) => {
    setChecklist((prev) => {
      const current = prev[field] ?? [];
      const has = current.includes(id);
      return {
        ...prev,
        [field]: has ? current.filter((x) => x !== id) : [...current, id],
      };
    });
  };

  const setMegaLvl = (id: string, lvl: number) => {
    setChecklist((prev) => ({
      ...prev,
      megaLevels: { ...prev.megaLevels, [id]: lvl },
    }));
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(checklist, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "go-companion-checklists.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = (file: File | undefined) => {
    if (!file) return;
    file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt) as Partial<ChecklistState>;
        setChecklist({
          caught: Array.isArray(parsed.caught) ? parsed.caught.filter((x) => typeof x === "string") : [],
          shiny: Array.isArray(parsed.shiny) ? parsed.shiny.filter((x) => typeof x === "string") : [],
          lucky: Array.isArray(parsed.lucky) ? parsed.lucky.filter((x) => typeof x === "string") : [],
          megaLevels: parsed.megaLevels && typeof parsed.megaLevels === "object" ? parsed.megaLevels : {},
        });
        setImportMsg("Backup imported!");
        setTimeout(() => setImportMsg(null), 2500);
      } catch {
        setImportMsg("Invalid JSON backup file.");
        setTimeout(() => setImportMsg(null), 2500);
      }
    });
  };

  const megaTrackedCount = Object.values(checklist.megaLevels).filter((v) => v > 0).length;

  return (
    <div className="space-y-4">
      {/* Mode Switch */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("strings")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border cursor-pointer",
            activeTab === "strings"
              ? "bg-yellow-400 text-slate-950 border-yellow-400"
              : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
          )}
        >
          🔎 Search String Generator
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("checklist")}
          className={cn(
            "px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border cursor-pointer",
            activeTab === "checklist"
              ? "bg-yellow-400 text-slate-950 border-yellow-400"
              : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
          )}
        >
          ✅ Shiny / Lucky / Mega Checklist
        </button>
      </div>

      {activeTab === "strings" ? (
        <div className="space-y-4">
          {/* Output Box */}
          <section className="card p-4 space-y-3 border-yellow-400/30 bg-slate-900/90">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-yellow-300">
                Generated Search String
              </span>
              <button
                type="button"
                onClick={() => copyString(generatedString)}
                className="btn-primary text-xs py-1.5 px-3 cursor-pointer"
              >
                {copiedText === generatedString ? "✓ Copied!" : "Copy String"}
              </button>
            </div>
            <div className="rounded-lg bg-slate-950 border border-white/15 p-3 font-mono text-xs sm:text-sm text-emerald-300 break-all">
              {generatedString}
            </div>
          </section>

          {/* One-Click Presets */}
          <section className="card p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-300">
              One-Click Presets
            </h2>
            <div className="flex flex-wrap gap-2">
              {SEARCH_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  title={pr.note}
                  onClick={() => setCustomOut(pr.query)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer",
                    customOut === pr.query
                      ? "bg-yellow-400/20 text-yellow-200 border-yellow-400/50"
                      : "bg-white/5 text-gray-200 border-white/10 hover:bg-white/10"
                  )}
                >
                  {pr.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-gray-400">
              {SEARCH_PRESETS.find((pr) => pr.query === customOut)?.note ||
                "Click a preset above or build your own filter below. Always verify Pokémon before mass-transferring."}
            </p>
            {customOut.includes("!#") && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 p-2.5 text-[11px] text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  <strong>Step 1 (Protect PvP first):</strong> Pokémon GO doesn&apos;t support parentheses in search strings. Tag or favorite your keepers from <code className="font-mono text-amber-300">0-1attack&amp;3-4defense&amp;3-4hp</code> first — <code className="font-mono text-amber-300">!#</code> then hides all tagged Pokémon.
                </span>
                <button
                  type="button"
                  onClick={() => copyString("0-1attack&3-4defense&3-4hp")}
                  className="btn-secondary text-[11px] py-1 px-2.5 shrink-0 cursor-pointer"
                >
                  {copiedText === "0-1attack&3-4defense&3-4hp" ? "✓ Copied!" : "Copy Step 1"}
                </button>
              </div>
            )}
          </section>

          {/* Custom Builder */}
          <section className="card p-4 space-y-4 text-xs">
            <div>
              <div className="font-semibold text-gray-300 mb-2">Appraisal Stars</div>
              <div className="flex flex-wrap gap-1.5">
                {["0*", "1*", "2*", "3*", "4*"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleArr(stars, st, setStars)}
                    className={cn(
                      "px-3 py-1 rounded border font-mono cursor-pointer",
                      stars.includes(st)
                        ? "bg-yellow-400 text-slate-950 border-yellow-400 font-bold"
                        : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="font-semibold text-gray-300 mb-2">Must Include</div>
              <div className="flex flex-wrap gap-1.5">
                {["shiny", "shadow", "purified", "lucky", "legendary", "mythical", "ultrabeasts", "megaevolve", "evolve", "traded"].map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => toggleArr(includeFlags, fl, setIncludeFlags)}
                    className={cn(
                      "px-2.5 py-1 rounded border capitalize cursor-pointer",
                      includeFlags.includes(fl)
                        ? "bg-emerald-500/25 text-emerald-200 border-emerald-400/50 font-semibold"
                        : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                    )}
                  >
                    +{fl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="font-semibold text-gray-300 mb-2">Exclude (!)</div>
              <div className="flex flex-wrap gap-1.5">
                {["favorite", "shiny", "shadow", "lucky", "legendary", "mythical", "costume", "4*", "xxl", "xxs"].map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => toggleArr(excludeFlags, fl, setExcludeFlags)}
                    className={cn(
                      "px-2.5 py-1 rounded border cursor-pointer",
                      excludeFlags.includes(fl)
                        ? "bg-rose-500/25 text-rose-200 border-rose-400/50 font-semibold"
                        : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
                    )}
                  >
                    !{fl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                aria-label="Filter type"
                value={selectedType}
                onChange={(e) => {
                  setCustomOut("");
                  setSelectedType(e.target.value);
                }}
                className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white cursor-pointer"
              >
                <option value="">Any Type</option>
                {ALL_TYPES.map((t) => (
                  <option key={t} value={t} className="capitalize">
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                value={maxAge}
                onChange={(e) => {
                  setCustomOut("");
                  setMaxAge(e.target.value);
                }}
                placeholder="Max age in days (e.g. 7 for age0-7)"
                className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white placeholder-gray-500"
              />
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary + Backup */}
          <section className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex flex-wrap gap-4">
                <span>🔴 Caught: <strong className="text-red-300 font-mono">{loading ? "…" : (checklist.caught?.length ?? 0)}</strong></span>
                <span>✨ Shinies: <strong className="text-yellow-300 font-mono">{loading ? "…" : checklist.shiny.length}</strong></span>
                <span>🍀 Luckies: <strong className="text-emerald-300 font-mono">{loading ? "…" : checklist.lucky.length}</strong></span>
                <span>🧬 Megas Tracked: <strong className="text-fuchsia-300 font-mono">{loading ? "…" : megaTrackedCount}</strong></span>
              </div>
              <p className="text-[10px] text-gray-500">
                Caught, Shiny, and Lucky badges are tracked independently in your browser&apos;s localStorage.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {importMsg && <span className="text-emerald-300">{importMsg}</span>}
              <button type="button" onClick={exportBackup} className="btn-secondary text-xs py-1 px-2.5 cursor-pointer">
                Export JSON
              </button>
              <label className="btn-secondary text-xs py-1 px-2.5 cursor-pointer">
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => importBackup(e.target.files?.[0])}
                />
              </label>
            </div>
          </section>

          {/* Filters */}
          <section className="card p-3.5 flex flex-col sm:flex-row gap-2.5 text-xs">
            <input
              type="search"
              value={monQuery}
              onChange={(e) => setMonQuery(e.target.value)}
              placeholder="Search Pokémon name or #dex…"
              className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white placeholder-gray-500"
            />
            <select
              aria-label="Filter checklist"
              value={listFilter}
              onChange={(e) => setListFilter(e.target.value as typeof listFilter)}
              className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-white cursor-pointer"
            >
              <option value="all">All Pokémon</option>
              <option value="caught">Caught</option>
              <option value="mega">Mega Evolutions Only</option>
              <option value="shiny">Shiny Caught</option>
              <option value="missing_shiny">Shiny Missing</option>
              <option value="lucky">Lucky Caught</option>
            </select>
          </section>

          {/* List */}
          <section className="card p-3.5">
            {loading ? (
              <div className="py-10 text-center text-gray-400 text-sm">Loading checklist…</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {basePokemon.slice(0, 90).map((p) => {
                  const isCaught = (checklist.caught ?? []).includes(p.id);
                  const isShiny = checklist.shiny.includes(p.id);
                  const isLucky = checklist.lucky.includes(p.id);
                  const ml = checklist.megaLevels[p.id] || 0;
                  return (
                    <div
                      key={p.id}
                      className="rounded-lg bg-slate-900/75 border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <Link href={`/pokedex/${p.id}`} className="min-w-0 flex-1 hover:text-yellow-400">
                        <div className="font-semibold text-white truncate">{p.name}</div>
                        <div className="text-[10px] font-mono text-gray-500">#{p.pokedexNumber}</div>
                      </Link>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSet("caught", p.id)}
                          aria-label={`Toggle caught for ${p.name}`}
                          aria-pressed={isCaught}
                          className={cn(
                            "px-1.5 py-1 rounded border text-[11px] cursor-pointer",
                            isCaught
                              ? "bg-red-500/25 border-red-400/60 text-red-200"
                              : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
                          )}
                          title="Toggle Caught"
                        >
                          🔴
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSet("shiny", p.id)}
                          aria-label={`Toggle shiny for ${p.name}`}
                          aria-pressed={isShiny}
                          className={cn(
                            "px-1.5 py-1 rounded border text-[11px] cursor-pointer",
                            isShiny
                              ? "bg-yellow-400/25 border-yellow-400/60 text-yellow-200"
                              : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
                          )}
                          title="Toggle Shiny"
                        >
                          ✨
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSet("lucky", p.id)}
                          aria-label={`Toggle lucky for ${p.name}`}
                          aria-pressed={isLucky}
                          className={cn(
                            "px-1.5 py-1 rounded border text-[11px] cursor-pointer",
                            isLucky
                              ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-200"
                              : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
                          )}
                          title="Toggle Lucky"
                        >
                          🍀
                        </button>
                        {p.isMega && (
                          <select
                            aria-label={`Mega level for ${p.name}`}
                            value={ml}
                            onChange={(e) => setMegaLvl(p.id, Number(e.target.value))}
                            className="bg-slate-950 border border-fuchsia-500/30 rounded px-1 py-1 text-[10px] text-fuchsia-200 cursor-pointer"
                          >
                            <option value={0}>M0</option>
                            <option value={1}>M1</option>
                            <option value={2}>M2</option>
                            <option value={3}>M3</option>
                            {p.megaData?.hasSuperMax && <option value={4}>M4👑</option>}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {basePokemon.length > 90 && (
              <p className="text-[11px] text-gray-500 text-center mt-3">
                Showing first 90 of {basePokemon.length} Pokémon — use the search box to filter.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
