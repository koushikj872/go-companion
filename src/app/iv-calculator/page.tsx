"use client";

import { useState, useMemo, useEffect } from "react";
import { getPokemonById, getAllPokemon } from "@/lib/data/loaders";
import {
  getCPM,
  getCP,
  getHP,
  getStardustCostForVariant,
  POWER_UP_VARIANTS,
  PowerUpVariant,
} from "@/lib/data/cp-multipliers";
import { matchesPokemonSearch } from "@/lib/utils";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { FormBadge } from "@/components/ui/FormSelect";
import { Pokemon } from "@/lib/data/types";

interface IVResult {
  attack: number;
  defense: number;
  stamina: number;
  level: number;
  perfection: number;
  cp: number;
  hp: number;
}

const APPRAISE_TIERS = {
  all: { min: 0, max: 100, label: "All IVs (0–100%)" },
  "4*": { min: 100, max: 100, label: "4★ Hundo (100%)" },
  "3*": { min: 82.2, max: 99.9, label: "3★ (82.2–97.8%)" },
  "2*": { min: 66.7, max: 82.1, label: "2★ (66.7–82.1%)" },
  "1*": { min: 51.1, max: 66.6, label: "1★ (51.1–66.6%)" },
  "0*": { min: 0, max: 51.0, label: "0★ (0–51.0%)" },
};

function PokemonSearch({ onSelect, selected }: { onSelect: (p: Pokemon) => void; selected: Pokemon | null }) {
  const [query, setQuery] = useState("");
  const [pokemon, setPokemon] = useState<Pokemon[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const all = await getAllPokemon();
      setPokemon(all);
      setLoading(false);
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!query) return pokemon.slice(0, 20);
    return pokemon.filter((p) => matchesPokemonSearch(p, query)).slice(0, 20);
  }, [pokemon, query]);

  return (
    <div>
      <input
        type="search"
        aria-label="Search Pokémon for IV calculation"
        placeholder={loading ? "Loading..." : "Search by name or #..."}
        value={query}
        onChange={e => setQuery(e.target.value)}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus-ring focus:border-yellow-400 mb-4"
        disabled={loading}
      />
      {selected && (
        <div className="flex items-center gap-4 p-3 bg-white/5 rounded-lg">
          <img src={selected.customSpriteUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${selected.pokedexNumber}.png`} alt={selected.name} width={64} height={64} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold capitalize">{selected.name}</p>
              <FormBadge form={selected.form} id={selected.id} />
            </div>
            <p className="text-sm text-gray-400">#{selected.pokedexNumber.toString().padStart(3, "0")}</p>
            <div className="flex gap-1 mt-1">{selected.types.map(t => <TypeBadge key={t} type={t} size="sm" variant="pill" />)}</div>
          </div>
        </div>
      )}
      <ul className="max-h-60 overflow-y-auto space-y-1">
        {filtered.map(p => (
          <li key={p.id}>
            <button onClick={() => onSelect(p)} className={`
              w-full text-left p-2 rounded-lg transition-colors flex items-center gap-3
              ${selected?.id === p.id ? "bg-white/10" : "hover:bg-white/5"}
            `}>
              <img src={p.customSpriteUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.pokedexNumber}.png`} alt={p.name} width={32} height={32} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium capitalize truncate">#{p.pokedexNumber.toString().padStart(3, "0")} {p.name}</span>
                  <FormBadge form={p.form} id={p.id} />
                </div>
              </div>
              <div className="flex gap-1">{p.types.map(t => <TypeBadge key={t} type={t} size="sm" variant="pill" />)}</div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function IVCalculatorPage() {
  const [selectedPokemon, setSelectedPokemon] = useState<Pokemon | null>(null);
  const [mode, setMode] = useState<"exact" | "cp">("exact");
  const [exactAtk, setExactAtk] = useState(0);
  const [exactDef, setExactDef] = useState(15);
  const [exactSta, setExactSta] = useState(15);
  const [maxLevel, setMaxLevel] = useState<50 | 51>(50);
  const [cp, setCp] = useState("");
  const [hp, setHp] = useState("");
  const [dust, setDust] = useState("");
  const [poweredUp, setPoweredUp] = useState(true);
  const [powerVariant, setPowerVariant] = useState<PowerUpVariant>("normal");
  const [appraise, setAppraise] = useState<keyof typeof APPRAISE_TIERS>("all");
  const [results, setResults] = useState<IVResult[]>([]);
  const [error, setError] = useState("");

  const handlePokemonSelect = (p: Pokemon) => {
    setSelectedPokemon(p);
    setPowerVariant(p.isShadow ? "shadow" : "normal");
    setCp(""); setHp(""); setDust(""); setResults([]); setError("");
  };

  const calculateIVs = () => {
    if (!selectedPokemon) return;
    const cpVal = parseInt(cp);
    const hpVal = parseInt(hp);
    const dustVal = parseInt(dust);

    if (isNaN(cpVal) || isNaN(hpVal) || isNaN(dustVal)) { setError("Please fill in all fields"); return; }

    const possible: IVResult[] = [];

    for (let level = 1; level <= 50; level += 0.5) {
      if (!poweredUp && level % 1 !== 0) continue;
      const dustCost = getStardustCostForVariant(level, powerVariant);
      if (dustCost !== dustVal) continue;

      for (let atk = 0; atk <= 15; atk++) {
        for (let def = 0; def <= 15; def++) {
          for (let sta = 0; sta <= 15; sta++) {
            const calcCP = getCP(selectedPokemon.baseAttack, selectedPokemon.baseDefense, selectedPokemon.baseStamina, atk, def, sta, level);
            if (calcCP !== cpVal) continue;
            const calcHP = getHP(selectedPokemon.baseStamina, sta, level);
            if (calcHP !== hpVal) continue;
            const perfection = Math.round(((atk + def + sta) / 45) * 1000) / 10;
            possible.push({ attack: atk, defense: def, stamina: sta, level, perfection, cp: calcCP, hp: calcHP });
          }
        }
      }
    }

    if (possible.length === 0) { setError("No matching IV combinations found. Check your inputs."); setResults([]); return; }
    setError(""); setResults(possible);
  };

  const getAppraiseTier = (perfection: number) => {
    if (perfection >= 100) return "4*";
    if (perfection >= 82.2) return "3*";
    if (perfection >= 66.7) return "2*";
    if (perfection >= 51.1) return "1*";
    return "0*";
  };

  const filteredResults = useMemo(() => {
    const tier = APPRAISE_TIERS[appraise];
    return results.filter(r => r.perfection >= tier.min && r.perfection <= tier.max);
  }, [results, appraise]);

  return (
    <div className="container-main py-8">
      <header className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="section-title">IV Calculator &amp; PvP Rank Checker</h1>
          <p className="text-gray-400 mt-1 text-sm">
            Check exact PvP Rank (#1–#4096) for Little, Great, Ultra &amp; Master League — or reverse-calculate IVs from CP, HP &amp; Stardust.
          </p>
        </div>
        <div className="flex gap-2 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setMode("exact")}
            className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
              mode === "exact"
                ? "bg-yellow-400 text-slate-950 border-yellow-400"
                : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
            }`}
          >
            PvP Rank (#1–#4096)
          </button>
          <button
            type="button"
            onClick={() => setMode("cp")}
            className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
              mode === "cp"
                ? "bg-yellow-400 text-slate-950 border-yellow-400"
                : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10"
            }`}
          >
            From CP / HP / Dust
          </button>
        </div>
      </header>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <section className="card p-4"><h2 className="text-base font-semibold mb-3">Select Pokémon</h2><PokemonSearch onSelect={handlePokemonSelect} selected={selectedPokemon} /></section>
          {selectedPokemon && mode === "exact" && (
            <section className="card p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Enter Exact IVs (0–15)</h2>
                <select
                  aria-label="Max level cap"
                  value={maxLevel}
                  onChange={(e) => setMaxLevel(Number(e.target.value) as 50 | 51)}
                  className="bg-slate-900 border border-white/15 rounded px-2 py-1 text-xs text-white cursor-pointer"
                >
                  <option value={50}>Max Lv.50</option>
                  <option value={51}>Max Lv.51 (BB)</option>
                </select>
              </div>
              {([
                { label: "Attack IV", val: exactAtk, set: setExactAtk, color: "accent-rose-400" },
                { label: "Defense IV", val: exactDef, set: setExactDef, color: "accent-sky-400" },
                { label: "Stamina IV", val: exactSta, set: setExactSta, color: "accent-emerald-400" },
              ] as const).map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-300 font-medium">{item.label}</span>
                    <span className="font-mono font-bold text-white">{item.val} / 15</span>
                  </div>
                  <input
                    type="range"
                    aria-label={item.label}
                    min={0}
                    max={15}
                    value={item.val}
                    onChange={(e) => item.set(Number(e.target.value))}
                    className={`w-full cursor-pointer ${item.color}`}
                  />
                </div>
              ))}
              <div className="pt-2 border-t border-white/10 text-xs text-gray-400 flex justify-between font-mono">
                <span>Total: {exactAtk + exactDef + exactSta}/45</span>
                <span>{(((exactAtk + exactDef + exactSta) / 45) * 100).toFixed(1)}% IV</span>
              </div>
            </section>
          )}
          {selectedPokemon && mode === "cp" && (
            <section className="card p-4">
              <h2 className="text-base font-semibold mb-4">Enter Details</h2>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div><label htmlFor="iv-cp" className="block text-sm font-medium text-gray-300 mb-1">CP</label><input id="iv-cp" type="number" min="10" value={cp} onChange={e => setCp(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus-ring focus:border-yellow-400" /></div>
                <div><label htmlFor="iv-hp" className="block text-sm font-medium text-gray-300 mb-1">HP</label><input id="iv-hp" type="number" min="10" value={hp} onChange={e => setHp(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus-ring focus:border-yellow-400" /></div>
              </div>
              <div className="mb-4"><label htmlFor="iv-dust" className="block text-sm font-medium text-gray-300 mb-1">Stardust to Power Up</label><input id="iv-dust" type="number" min="90" value={dust} onChange={e => setDust(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus-ring focus:border-yellow-400" /><p className="text-xs text-gray-500 mt-1">Found on the power-up screen</p></div>
              <div className="mb-4">
                <label htmlFor="iv-variant" className="block text-sm font-medium text-gray-300 mb-1">Power-Up Cost Type</label>
                <select
                  id="iv-variant"
                  value={powerVariant}
                  onChange={e => setPowerVariant(e.target.value as PowerUpVariant)}
                  className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-sm text-white focus-ring focus:border-yellow-400 cursor-pointer"
                >
                  {POWER_UP_VARIANTS.map(v => (
                    <option key={v.id} value={v.id} className="bg-slate-900 text-white">{v.label}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">GameMaster multipliers: Shadow 1.2×, Purified 0.9×, Lucky 0.5×</p>
              </div>
              <div className="flex items-center gap-4 mb-4"><label htmlFor="iv-powered-up" className="flex items-center gap-2 cursor-pointer"><input id="iv-powered-up" type="checkbox" checked={poweredUp} onChange={e => setPoweredUp(e.target.checked)} className="w-4 h-4 rounded border-gray-600 bg-white/10 text-yellow-500 focus:ring-yellow-500" /><span className="text-sm">Already powered up at least once</span></label></div>
              <button onClick={calculateIVs} className="btn-primary w-full" disabled={!cp || !hp || !dust}>Calculate IVs</button>
            </section>
          )}
        </div>
        <div className="lg:col-span-2">
          {mode === "exact" && selectedPokemon && (
            <section className="card p-4 space-y-4">
              <div>
                <h2 className="text-lg font-semibold">
                  PvP Stat Product Ranks ({exactAtk}/{exactDef}/{exactSta}, Max Lv.{maxLevel})
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Ranked across all 4,096 IV combinations (0/0/0 – 15/15/15) by Attack × Defense × HP stat product.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PvPRankCard league="Little Cup (500)" cap={500} maxLevel={maxLevel} results={[{ attack: exactAtk, defense: exactDef, stamina: exactSta, level: 1, perfection: ((exactAtk + exactDef + exactSta) / 45) * 100, cp: 10, hp: 10 }]} pokemon={selectedPokemon} />
                <PvPRankCard league="Great League (1500)" cap={1500} maxLevel={maxLevel} results={[{ attack: exactAtk, defense: exactDef, stamina: exactSta, level: 1, perfection: ((exactAtk + exactDef + exactSta) / 45) * 100, cp: 10, hp: 10 }]} pokemon={selectedPokemon} />
                <PvPRankCard league="Ultra League (2500)" cap={2500} maxLevel={maxLevel} results={[{ attack: exactAtk, defense: exactDef, stamina: exactSta, level: 1, perfection: ((exactAtk + exactDef + exactSta) / 45) * 100, cp: 10, hp: 10 }]} pokemon={selectedPokemon} />
                <PvPRankCard league="Master League (∞)" cap={Infinity} maxLevel={maxLevel} results={[{ attack: exactAtk, defense: exactDef, stamina: exactSta, level: 1, perfection: ((exactAtk + exactDef + exactSta) / 45) * 100, cp: 10, hp: 10 }]} pokemon={selectedPokemon} />
              </div>
            </section>
          )}
          {mode === "cp" && error && <div className="card bg-red-500/10 border-red-500/30 mb-6"><p className="text-red-400">{error}</p></div>}
          {mode === "cp" && selectedPokemon && results.length > 0 && (
            <>
              <section className="card mb-6">
                <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold">Possible IV Combinations ({results.length})</h2><select value={appraise} onChange={e => setAppraise(e.target.value as keyof typeof APPRAISE_TIERS)} className="bg-white/5 border border-white/10 rounded-lg px-3 py-1 text-white text-sm focus-ring focus:border-yellow-400"><option value="all" className="bg-slate-900 text-white">All IVs (0–100%)</option><option value="4*" className="bg-slate-900 text-white">4★ Hundo (100%)</option><option value="3*" className="bg-slate-900 text-white">3★ (82.2–97.8%)</option><option value="2*" className="bg-slate-900 text-white">2★ (66.7–82.1%)</option><option value="1*" className="bg-slate-900 text-white">1★ (51.1–66.6%)</option><option value="0*" className="bg-slate-900 text-white">0★ (0–51.0%)</option></select></div>
                <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-gray-400 border-b border-white/10"><th className="pb-2 pr-3">Level</th><th className="pb-2 pr-3">ATK / DEF / STA</th><th className="pb-2 pr-3">Total / 45</th><th className="pb-2 pr-5">Perfection</th><th className="pb-2 pr-3">Appraisal</th><th className="pb-2">CP / HP</th></tr></thead><tbody>{filteredResults.length === 0 ? (<tr><td colSpan={6} className="py-8 text-center text-gray-500">No results match the selected appraisal tier.</td></tr>) : (filteredResults.slice(0, 50).map((r, i) => (<tr key={i} className="border-b border-white/5 hover:bg-white/5"><td className="py-2 pr-3 font-mono">{r.level}</td><td className="py-2 pr-3 font-mono font-medium">{r.attack} / {r.defense} / {r.stamina}</td><td className="py-2 pr-3 font-mono">{r.attack + r.defense + r.stamina} / 45</td><td className="py-2 pr-5"><div className="flex items-center gap-2 min-w-[140px]"><div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{width: `${r.perfection}%`, backgroundColor: r.perfection >= 82.2 ? "#22c55e" : r.perfection >= 66.7 ? "#facc15" : r.perfection >= 51.1 ? "#f97316" : "#ef4444"}}/></div><span className="font-mono w-12 text-right shrink-0">{r.perfection}%</span></div></td><td className="py-2 pr-3 whitespace-nowrap"><span className={`px-2 py-0.5 rounded text-xs font-medium ${r.perfection >= 82.2 ? "bg-green-500/20 text-green-400" : r.perfection >= 66.7 ? "bg-yellow-500/20 text-yellow-400" : r.perfection >= 51.1 ? "bg-orange-500/20 text-orange-400" : "bg-red-500/20 text-red-400"}`}>{getAppraiseTier(r.perfection).replace("*", "★")}</span></td><td className="py-2 font-mono whitespace-nowrap">{r.cp} / {r.hp}</td></tr>)))}</tbody></table></div>{filteredResults.length > 50 && <p className="mt-4 text-sm text-gray-500 text-center">Showing first 50 of {filteredResults.length} results.</p>}</section>
              <section className="card p-4"><h2 className="text-lg font-semibold mb-4">PvP IV Rankings</h2><p className="text-xs text-gray-400 mb-4">Based on stat product optimization. Exact matchup wins depend on breakpoints.</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><PvPRankCard league="Little Cup (500)" cap={500} maxLevel={maxLevel} results={filteredResults} pokemon={selectedPokemon} /><PvPRankCard league="Great League (1500)" cap={1500} maxLevel={maxLevel} results={filteredResults} pokemon={selectedPokemon} /><PvPRankCard league="Ultra League (2500)" cap={2500} maxLevel={maxLevel} results={filteredResults} pokemon={selectedPokemon} /><PvPRankCard league="Master League (∞)" cap={Infinity} maxLevel={maxLevel} results={filteredResults} pokemon={selectedPokemon} /></div></section>
            </>
          )}{!selectedPokemon && <div className="card text-center py-12"><p className="text-gray-400 text-lg">Select a Pokémon on the left to check PvP Ranks (#1–#4096) or reverse-calculate IVs.</p></div>}
        </div>
      </div>
    </div>
  );
}

function PvPRankCard({ league, cap, maxLevel = 50, results, pokemon }: { league: string; cap: number; maxLevel?: 50 | 51; results: IVResult[]; pokemon: Pokemon }) {
  // Compute all legal IV spreads (0-15) under cap across Levels 1.0 - maxLevel to rank Stat Product accurately
  const spreadStatProd = (atkIV: number, defIV: number, staIV: number) => {
    const ba = pokemon.baseAttack + atkIV;
    const bd = pokemon.baseDefense + defIV;
    const bs = pokemon.baseStamina + staIV;

    if (!Number.isFinite(cap)) {
      const cpm = getCPM(maxLevel);
      const cp = getCP(pokemon.baseAttack, pokemon.baseDefense, pokemon.baseStamina, atkIV, defIV, staIV, maxLevel);
      const hp = getHP(pokemon.baseStamina, staIV, maxLevel);
      return { prod: (ba * cpm) * (bd * cpm) * hp, cp, level: maxLevel };
    }

    const baseFactor = (ba * Math.sqrt(bd) * Math.sqrt(bs)) / 10;
    if (Math.max(10, Math.floor(baseFactor * getCPM(1) ** 2)) > cap) return null;

    let bestLevel = 1;
    let bestCp = 10;
    for (let lvl = maxLevel; lvl >= 1; lvl -= 0.5) {
      const cpm = getCPM(lvl);
      const cp = Math.max(10, Math.floor(baseFactor * cpm * cpm));
      if (cp <= cap) {
        bestLevel = lvl;
        bestCp = cp;
        break;
      }
    }
    const cpm = getCPM(bestLevel);
    const hp = Math.max(10, Math.floor(bs * cpm));
    return { prod: (ba * cpm) * (bd * cpm) * hp, cp: bestCp, level: bestLevel };
  };

  let rank1Prod = 0;
  let rank1Spread: { atk: number; def: number; sta: number; level: number; cp: number } | null = null;
  const eligible = results.filter((r) => r.cp <= cap && r.level <= 50);

  if (eligible.length > 0) {
    const allProds: number[] = [];
    for (let a = 0; a <= 15; a++) {
      for (let d = 0; d <= 15; d++) {
        for (let s = 0; s <= 15; s++) {
          const sp = spreadStatProd(a, d, s);
          if (!sp) continue;
          allProds.push(sp.prod);
          if (sp.prod > rank1Prod) {
            rank1Prod = sp.prod;
            rank1Spread = { atk: a, def: d, sta: s, level: sp.level, cp: sp.cp };
          }
        }
      }
    }

    let best: (IVResult & { prod: number; targetLevel: number; targetCP: number; pvpRank: number }) | null = null;
    for (const r of eligible) {
      const sp = spreadStatProd(r.attack, r.defense, r.stamina);
      if (!sp) continue;
      if (!best || sp.prod > best.prod) {
        const pvpRank = allProds.filter((p) => p > sp.prod).length + 1;
        best = { ...r, prod: sp.prod, targetLevel: sp.level, targetCP: sp.cp, pvpRank };
      }
    }

    if (best && rank1Prod > 0) {
      const pct = ((best.prod / rank1Prod) * 100).toFixed(2);
      return (
        <div className="bg-white/5 rounded-lg p-4 space-y-1.5">
          <h3 className="font-semibold mb-1">{league}</h3>
          <p className="text-xs text-yellow-300 font-semibold">
            Rank #{best.pvpRank} ({pct}%)
          </p>
          <div className="font-mono text-base text-white">
            {best.attack} / {best.defense} / {best.stamina}
          </div>
          <div className="text-xs text-gray-400">
            Powers to Lv.{best.targetLevel} • {best.targetCP} CP
          </div>
          {rank1Spread && (
            <div className="text-[11px] text-gray-500 pt-1 border-t border-white/10">
              Rank 1: {rank1Spread.atk}/{rank1Spread.def}/{rank1Spread.sta} (Lv.{rank1Spread.level}, {rank1Spread.cp} CP)
            </div>
          )}
        </div>
      );
    }
  }

  return (
    <div className="bg-white/5 rounded-lg p-4">
      <h3 className="font-semibold mb-3">{league}</h3>
      <p className="text-gray-500 text-sm">No valid spreads under CP cap</p>
    </div>
  );
}