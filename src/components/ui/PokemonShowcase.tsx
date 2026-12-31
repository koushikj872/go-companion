"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pokemon, PokemonFormSummary } from "@/lib/data/types";
import { WEATHER_BOOSTS } from "@/lib/data/raid-tiering";
import { PokemonType, WeatherCondition } from "@/lib/types/game";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { formatFormName } from "@/components/ui/FormSelect";
import { cn } from "@/lib/utils";

const POKEAPI_SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";
const POKEAPI_SPRITE_SHINY = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny";
const POKEAPI_ICON_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
const POKEAPI_CRY_BASE = "https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest";
const POGO_CRY_ADDR_BASE =
  "https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Sounds/Pokemon%20Cries/Addressable%20Assets";
const POGO_CRY_LEGACY_BASE =
  "https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Sounds/Pokemon%20Cries";
const CHECKLIST_KEY = "go-companion-checklists-v1";

function getCryCandidates(pokemon: Pokemon): string[] {
  const dex = pokemon.pokedexNumber;
  const candidates: string[] = [];
  const formUpper = String(pokemon.form || "").toUpperCase();

  // Form-specific authentic Pokémon GO cries (e.g., pm6.fMEGA_X.cry.wav, pm905.fTHERIAN.cry.wav)
  if (pokemon.isMega) {
    if (formUpper.includes("MEGA_X")) candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fMEGA_X.cry.wav`);
    else if (formUpper.includes("MEGA_Y")) candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fMEGA_Y.cry.wav`);
    else if (formUpper.includes("PRIMAL")) candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fPRIMAL.cry.wav`);
    else candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fMEGA.cry.wav`);
  } else if (formUpper.includes("THERIAN")) {
    candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fTHERIAN.cry.wav`);
  } else if (formUpper.includes("ORIGIN")) {
    candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fORIGIN.cry.wav`);
  } else if (formUpper.includes("ALOLA")) {
    candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fALOLA.cry.wav`);
  } else if (formUpper.includes("GALAR")) {
    candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fGALARIAN.cry.wav`);
  } else if (formUpper.includes("HISUI")) {
    candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.fHISUIAN.cry.wav`);
  }

  // Authentic Pokémon GO base cry (e.g., pm25.cry.wav = "Pikachu!")
  candidates.push(`${POGO_CRY_ADDR_BASE}/pm${dex}.cry.wav`);
  // Legacy PokeMiners pvXXX.wav fallback
  candidates.push(`${POGO_CRY_LEGACY_BASE}/pv${String(dex).padStart(3, "0")}.wav`);
  // Final fallback: PokeAPI main-series OGG cry
  candidates.push(`${POKEAPI_CRY_BASE}/${dex}.ogg`);

  return Array.from(new Set(candidates));
}

const WEATHER_META: Record<WeatherCondition, { icon: string; label: string }> = {
  clear: { icon: "☀️", label: "Sunny / Clear" },
  rainy: { icon: "🌧️", label: "Rainy" },
  partly_cloudy: { icon: "⛅", label: "Partly Cloudy" },
  cloudy: { icon: "☁️", label: "Cloudy" },
  windy: { icon: "🌬️", label: "Windy" },
  fog: { icon: "🌫️", label: "Fog" },
  snow: { icon: "❄️", label: "Snow" },
};

interface ChecklistSnapshot {
  caught?: string[];
  shiny: string[];
  lucky: string[];
  megaLevels: Record<string, number>;
}

interface PokemonShowcaseProps {
  pokemon: Pokemon;
  allForms: PokemonFormSummary[];
  prev?: Pokemon | null;
  next?: Pokemon | null;
  perfectCP50: number;
  bestMovesetStr: string;
}

export function PokemonShowcase({
  pokemon,
  allForms,
  prev,
  next,
  perfectCP50,
  bestMovesetStr,
}: PokemonShowcaseProps) {
  const router = useRouter();
  const [isShiny, setIsShiny] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [imgFallback, setImgFallback] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [cryState, setCryState] = useState<"idle" | "playing" | "unavailable">("idle");
  const [isCaught, setIsCaught] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cryRunRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const boostingWeathers = useMemo(() => {
    const entries = Object.entries(WEATHER_BOOSTS) as Array<[WeatherCondition, PokemonType[]]>;
    return entries
      .filter(([, types]) => types.some((t) => pokemon.types.includes(t)))
      .map(([key, types]) => ({
        key,
        ...WEATHER_META[key],
        matchedTypes: types.filter((t) => pokemon.types.includes(t)),
      }));
  }, [pokemon.types]);

  const primaryWeather = boostingWeathers[0] ?? {
    key: "clear" as WeatherCondition,
    icon: "☀️",
    label: "Sunny / Clear",
    matchedTypes: [] as PokemonType[],
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_KEY);
      if (!raw) {
        setIsCaught(false);
        return;
      }
      const parsed = JSON.parse(raw) as Partial<ChecklistSnapshot>;
      const caughtList = Array.isArray(parsed.caught) ? parsed.caught : [];
      setIsCaught(caughtList.includes(pokemon.id));
    } catch {
      setIsCaught(false);
    }
  }, [pokemon.id]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2200);
  };

  const handleToggleCaught = () => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_KEY);
      const parsed: ChecklistSnapshot = raw
        ? {
            caught: [],
            shiny: [],
            lucky: [],
            megaLevels: {},
            ...(JSON.parse(raw) as Partial<ChecklistSnapshot>),
          }
        : { caught: [], shiny: [], lucky: [], megaLevels: {} };
      const caughtSet = new Set(Array.isArray(parsed.caught) ? parsed.caught : []);
      if (caughtSet.has(pokemon.id)) {
        caughtSet.delete(pokemon.id);
        setIsCaught(false);
        showToast(`Removed ${pokemon.name} from Caught`);
      } else {
        caughtSet.add(pokemon.id);
        setIsCaught(true);
        showToast(`Marked ${pokemon.name} as Caught`);
      }
      parsed.caught = Array.from(caughtSet);
      window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(parsed));
    } catch {
      showToast("Could not update local checklist");
    }
  };

  const handlePlayCry = async () => {
    const runId = ++cryRunRef.current;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const candidates = getCryCandidates(pokemon);
    setCryState("playing");

    for (const url of candidates) {
      if (cryRunRef.current !== runId) return;
      const started = await new Promise<boolean>((resolve) => {
        const audio = new Audio(url);
        audioRef.current = audio;
        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          resolve(ok);
        };
        audio.onended = () => {
          if (cryRunRef.current === runId) setCryState("idle");
        };
        audio.onerror = () => done(false);
        audio.play().then(() => done(true)).catch(() => done(false));
      });
      if (started) return;
    }

    if (cryRunRef.current === runId) {
      setCryState("unavailable");
      showToast(`Cry audio unavailable for ${pokemon.name}`);
      setTimeout(() => {
        if (cryRunRef.current === runId) setCryState("idle");
      }, 1500);
    }
  };

  const fallbackSprite = `${POKEAPI_SPRITE_BASE}/${pokemon.pokedexNumber}.png`;
  const normalSprite = pokemon.customSpriteUrl || fallbackSprite;
  const shinySprite = pokemon.customSpriteUrl
    ? pokemon.customSpriteUrl.replace("/official-artwork/", "/official-artwork/shiny/")
    : `${POKEAPI_SPRITE_SHINY}/${pokemon.pokedexNumber}.png`;

  const currentSprite = imgFallback ? fallbackSprite : isShiny ? shinySprite : normalSprite;

  const weaknesses = (pokemon.typeMatchups?.weaknesses || [])
    .map((w: { type: string }) => w.type.charAt(0).toUpperCase() + w.type.slice(1))
    .join(", ");

  const typeNames = pokemon.types
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .join("- and ") + "-type";

  return (
    <div className="space-y-4">
      {/* 1. Header with Name & Number */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold text-white tracking-tight capitalize flex items-center gap-2 flex-wrap">
          {pokemon.name}
          {pokemon.isShadow && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
              Shadow
            </span>
          )}
          {pokemon.isGigantamax && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-pink-500/20 text-pink-300 border border-pink-500/40">
              Gigantamax
            </span>
          )}
          {pokemon.isDynamax && !pokemon.isGigantamax && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
              Dynamax
            </span>
          )}
        </h1>
        <span className="text-sm font-mono text-gray-400 font-bold">
          #{pokemon.pokedexNumber.toString().padStart(3, "0")}
        </span>
      </div>

      {/* 2. Previous & Next Navigation Bar */}
      <div className="grid grid-cols-2 gap-2">
        {prev ? (
          <Link
            href={`/pokedex/${prev.id}`}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all text-xs font-semibold text-gray-300 hover:text-white"
          >
            <span className="text-gray-400 text-sm">&lsaquo;</span>
            <div className="relative w-6 h-6 shrink-0">
              <Image
                src={`${POKEAPI_ICON_BASE}/${prev.pokedexNumber}.png`}
                alt={prev.name}
                fill
                className="object-contain"
                sizes="24px"
              />
            </div>
            <span className="truncate">{prev.name}</span>
          </Link>
        ) : (
          <div className="bg-white/2 rounded-xl border border-white/5" />
        )}

        {next ? (
          <Link
            href={`/pokedex/${next.id}`}
            className="flex items-center justify-end gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all text-xs font-semibold text-gray-300 hover:text-white text-right"
          >
            <span className="truncate">{next.name}</span>
            <div className="relative w-6 h-6 shrink-0">
              <Image
                src={`${POKEAPI_ICON_BASE}/${next.pokedexNumber}.png`}
                alt={next.name}
                fill
                className="object-contain"
                sizes="24px"
              />
            </div>
            <span className="text-gray-400 text-sm">&rsaquo;</span>
          </Link>
        ) : (
          <div className="bg-white/2 rounded-xl border border-white/5" />
        )}
      </div>

      {/* 3. Main Pokémon Showcase Box */}
      <div className="relative rounded-2xl bg-gradient-to-b from-slate-900/90 via-slate-950/90 to-slate-900/90 border border-white/10 overflow-hidden shadow-2xl backdrop-blur-xl">
        {/* Subtle radial glow */}
        <div
          className={cn(
            "absolute inset-0 bg-radial from-amber-500/10 via-transparent to-transparent pointer-events-none",
            pokemon.isShadow && "from-purple-600/20"
          )}
        />

        {/* Top Form Selection Dropdown */}
        {allForms.length > 1 && (
          <div className="p-3 border-b border-white/10 bg-black/20 flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative w-6 h-6 shrink-0">
                <Image
                  src={normalSprite}
                  alt={pokemon.name}
                  fill
                  className="object-contain"
                  sizes="24px"
                />
              </div>
              <span className="text-xs font-bold text-gray-200 truncate">
                {pokemon.name}
              </span>
            </div>

            <select
              value={pokemon.id}
              onChange={(e) => {
                if (e.target.value && e.target.value !== pokemon.id) {
                  router.push(`/pokedex/${e.target.value}`);
                }
              }}
              className="bg-slate-900/90 border border-white/20 text-white text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer max-w-[160px]"
            >
              {allForms.map((f) => (
                <option key={f.id} value={f.id} className="bg-slate-900 text-white">
                  {formatFormName(f.form, f.id)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Central Model Showcase */}
        <div className="relative p-6 flex flex-col items-center justify-center min-h-[300px]">
          {/* Floating Action Controls */}
          {/* Left Controls */}
          <div className="absolute left-4 top-4 flex flex-col gap-2 z-20">
            <button
              type="button"
              onClick={() => setWeatherOpen((v) => !v)}
              title={`Weather Boost: ${boostingWeathers.map((w) => w.label).join(", ")}`}
              aria-label={`Weather boost info for ${pokemon.name}`}
              aria-expanded={weatherOpen}
              className={cn(
                "w-8 h-8 rounded-full border flex items-center justify-center text-xs transition-all shadow cursor-pointer",
                weatherOpen
                  ? "bg-yellow-400 text-slate-950 border-yellow-300 ring-2 ring-yellow-400/50 scale-105"
                  : "bg-black/40 text-yellow-300 border-white/15 hover:border-yellow-400/60"
              )}
            >
              {primaryWeather.icon}
            </button>
            <button
              type="button"
              onClick={handlePlayCry}
              title={`Play ${pokemon.name} cry`}
              aria-label={`Play ${pokemon.name} cry`}
              className={cn(
                "w-8 h-8 rounded-full border flex items-center justify-center text-xs transition-all shadow cursor-pointer",
                cryState === "playing"
                  ? "bg-emerald-400 text-slate-950 border-emerald-300 ring-2 ring-emerald-400/50 animate-pulse"
                  : cryState === "unavailable"
                  ? "bg-red-900/50 text-red-200 border-red-400/40"
                  : "bg-black/40 text-gray-300 border-white/15 hover:border-white/40 hover:text-white"
              )}
            >
              {cryState === "playing" ? "🎶" : "🔊"}
            </button>
          </div>

          {/* Weather Boost Popover */}
          {weatherOpen && (
            <div className="absolute left-14 top-4 z-30 w-56 rounded-xl bg-slate-900/95 border border-yellow-400/35 p-2.5 text-[11px] shadow-2xl space-y-1.5 backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="font-bold text-yellow-300">Weather Boost (+20%)</span>
                <button
                  type="button"
                  onClick={() => setWeatherOpen(false)}
                  aria-label="Close weather boost panel"
                  className="text-gray-400 hover:text-white px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-[10px] text-gray-400 leading-snug">
                Boosts wild/raid catches to Lv.25 and adds +20% attack damage.
              </p>
              <div className="space-y-1">
                {boostingWeathers.map((w) => (
                  <div
                    key={w.key}
                    className="flex items-center justify-between gap-1.5 rounded-lg bg-white/5 px-2 py-1"
                  >
                    <span className="text-white font-medium">
                      {w.icon} {w.label}
                    </span>
                    <div className="flex gap-1">
                      {w.matchedTypes.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" variant="pill" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Right Controls */}
          <div className="absolute right-4 top-4 flex flex-col gap-2 z-20">
            <button
              type="button"
              onClick={() => {
                setImgFallback(false);
                setIsShiny(!isShiny);
              }}
              title={isShiny ? "View Normal Artwork" : "View Shiny Artwork"}
              aria-label={isShiny ? "View normal artwork" : "View shiny artwork"}
              aria-pressed={isShiny}
              className={cn(
                "w-8 h-8 rounded-full border flex items-center justify-center text-xs transition-all shadow cursor-pointer",
                isShiny
                  ? "bg-amber-400 text-slate-950 border-yellow-300 shadow-yellow-500/30 ring-2 ring-yellow-400/50 scale-105"
                  : "bg-black/40 text-gray-300 border-white/15 hover:border-white/30 hover:text-white"
              )}
            >
              ✨
            </button>
            <button
              type="button"
              onClick={handleToggleCaught}
              title={isCaught ? "Caught! Click to remove from checklist" : "Mark Caught in Checklist"}
              aria-label={isCaught ? `Remove ${pokemon.name} from caught checklist` : `Mark ${pokemon.name} as caught`}
              aria-pressed={isCaught}
              className={cn(
                "w-8 h-8 rounded-full border flex items-center justify-center text-xs transition-all shadow cursor-pointer",
                isCaught
                  ? "bg-red-500/90 text-white border-red-300 ring-2 ring-red-400/50 scale-105"
                  : "bg-black/40 text-gray-300 border-white/15 hover:border-red-400/50 hover:text-white"
              )}
            >
              {isCaught ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
                  <path d="M2 12a10 10 0 0 1 20 0z" fill="#ef4444" stroke="#1e293b" strokeWidth="1.5" />
                  <line x1="2" y1="12" x2="22" y2="12" stroke="#1e293b" strokeWidth="2" />
                  <circle cx="12" cy="12" r="3" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4 opacity-80" aria-hidden="true">
                  <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="currentColor" strokeWidth="2" />
                  <circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              )}
            </button>
          </div>

          {/* Feedback Toast */}
          {toastMsg && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 rounded-full bg-slate-900/95 border border-white/20 px-3 py-1 text-[11px] font-medium text-white shadow-xl whitespace-nowrap">
              {toastMsg}
            </div>
          )}

          {/* Central Sprite */}
          <div className="relative w-64 h-64 my-2">
            <Image
              src={currentSprite}
              alt={`${pokemon.name} artwork`}
              fill
              onError={() => {
                if (!imgFallback) setImgFallback(true);
              }}
              className={cn(
                "object-contain drop-shadow-2xl transition-all duration-300",
                pokemon.isShadow && "filter drop-shadow-[0_0_40px_rgba(168,85,247,0.7)]",
                (pokemon.isDynamax || pokemon.isGigantamax) && "filter drop-shadow-[0_0_36px_rgba(244,63,94,0.6)]"
              )}
              priority
              sizes="256px"
            />
          </div>

          {/* Type Badges Centered Below Artwork */}
          <div className="flex items-center gap-2 mt-2">
            {pokemon.types.map((t) => (
              <TypeBadge key={t} type={t} size="sm" variant="solid" />
            ))}
          </div>
        </div>

        {/* Collapsible Table of Contents Bar */}
        <div className="border-t border-white/10 bg-black/20">
          <button
            type="button"
            onClick={() => setTocOpen(!tocOpen)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-gray-300 hover:text-white transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span>☰</span>
              <span>Table of contents</span>
            </span>
            <span className="text-gray-400 font-mono text-[10px]">
              {tocOpen ? "▲" : "▼"}
            </span>
          </button>

          {tocOpen && (
            <div className="px-4 pb-3 pt-1 space-y-1.5 text-xs text-gray-400 border-t border-white/5 bg-slate-950/40">
              <a href="#moveset" className="block hover:text-yellow-400 transition-colors">
                • Best Raid Moveset &amp; Simulation
              </a>
              <a href="#stats" className="block hover:text-yellow-400 transition-colors">
                • Base Stats &amp; CP Multipliers
              </a>
              <a href="#weaknesses" className="block hover:text-yellow-400 transition-colors">
                • Type Weaknesses &amp; Resistances
              </a>
              <a href="#evolution" className="block hover:text-yellow-400 transition-colors">
                • Evolutionary Family
              </a>
            </div>
          )}
        </div>
      </div>

      {/* 4. Description Summary Paragraph */}
      <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-xs text-gray-300 leading-relaxed">
        <p>
          <strong className="text-white font-semibold">{pokemon.name}</strong> is a{" "}
          <strong className="text-white">{typeNames}</strong> Pokémon in Pokémon GO. At level 50,{" "}
          {pokemon.name} has a maximum CP of{" "}
          <strong className="text-white font-mono">{perfectCP50.toLocaleString()}</strong>.
          {weaknesses && (
            <>
              {" "}It is weak to <strong className="text-white">{weaknesses}-type attacks</strong>.
            </>
          )}
          {bestMovesetStr && (
            <>
              {" "}The best raid moveset for {pokemon.name} is{" "}
              <strong className="text-yellow-400 font-semibold">{bestMovesetStr}</strong>.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
