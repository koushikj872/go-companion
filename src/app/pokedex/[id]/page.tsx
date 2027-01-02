import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  getPokemonById,
  getMovesByIds,
  getAllPokemon,
  getAllMoves,
} from "@/lib/data/loaders.server";
import { PokemonShowcase } from "@/components/ui/PokemonShowcase";
import { FormSelect } from "@/components/ui/FormSelect";
import { MovesetAnalyzer } from "@/components/ui/MovesetAnalyzer";
import { MegaLevelViewer } from "@/components/ui/MegaLevelViewer";
import { MaxMoveViewer } from "@/components/ui/MaxMoveViewer";
import { TypeMatchupChart } from "@/components/ui/TypeMatchupChart";
import { TypeBadge, VariableTypeBadge } from "@/components/ui/TypeBadge";
import { getCP } from "@/lib/data/cp-multipliers";
import { HIDDEN_POWER_ID, computeRaidAttackers, isApexMoveId, isMegaPlusMoveId } from "@/lib/data/raid-tiering";
import { Move, PokemonFormSummary } from "@/lib/data/types";

interface Props {
  params: Promise<{ id: string }>;
}

const POKEAPI_SPRITE_BASE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

/**
 * Static export requires every dynamic route to enumerate its own paths.
 * One entry per Pokémon form (regular, shadow, mega, dynamax, ...).
 */
export function generateStaticParams() {
  return getAllPokemon().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = await params;
  const id = decodeURIComponent(resolved.id);
  const pokemon = getPokemonById(id);
  if (!pokemon) return { title: "Not Found" };
  return {
    title: `${pokemon.name} (#${pokemon.pokedexNumber})`,
    description: `${pokemon.name} (#${pokemon.pokedexNumber}) — ${pokemon.types.join("/")} type. Base stats: ${pokemon.baseAttack}/${pokemon.baseDefense}/${pokemon.baseStamina}. Max CP: ${pokemon.maxCP}.`,
    openGraph: {
      title: `${pokemon.name} — GO Companion`,
      description: `Base stats: ${pokemon.baseAttack}/${pokemon.baseDefense}/${pokemon.baseStamina} | Max CP: ${pokemon.maxCP}`,
      images: [pokemon.customSpriteUrl || `${POKEAPI_SPRITE_BASE}/${pokemon.pokedexNumber}.png`],
    },
  };
}

export default async function PokemonDetailPage({ params }: Props) {
  const resolved = await params;
  const id = decodeURIComponent(resolved.id);
  const pokemon = getPokemonById(id);

  if (!pokemon) notFound();

  const allPokemon = getAllPokemon();
  const allMoves = getAllMoves();
  const movesMap = new Map(allMoves.map((m) => [m.id, m]));

  // All forms sharing this Pokédex number
  const allForms = allPokemon.filter((p) => p.pokedexNumber === pokemon.pokedexNumber);

  // Only a slim summary of each form is sent to the client components. Passing
  // the full objects would add ~20 KB to every one of the ~2,000 prerendered
  // Pokémon pages.
  const formSummaries: PokemonFormSummary[] = allForms.map((f) => ({
    id: f.id,
    name: f.name,
    form: f.form,
    isMega: f.isMega,
    isShadow: f.isShadow,
    isDynamax: f.isDynamax,
    isGigantamax: !!f.isGigantamax,
    baseAttack: f.baseAttack,
    baseDefense: f.baseDefense,
    baseStamina: f.baseStamina,
    megaData: f.megaData,
  }));

  // Previous / Next base species for top showcase navigation
  const baseByDex = new Map<number, typeof allPokemon[number]>();
  for (const p of allPokemon) {
    if (p.isShadow || p.isMega || p.isDynamax || p.isGigantamax) continue;
    if (!baseByDex.has(p.pokedexNumber)) baseByDex.set(p.pokedexNumber, p);
  }
  const prev = baseByDex.get(pokemon.pokedexNumber - 1) || null;
  const next = baseByDex.get(pokemon.pokedexNumber + 1) || null;

  // Gather moves (ensuring Mega Plus Move isn't shown on non-Megas)
  // Include elite moves so they display with their ★ badge (e.g. Meteor Mash on Metagross)
  // For Gigantamax Pokemon: only the species-specific G-Max Move is usable
  // as the attacking Max Move; regular charged moves don't apply.
  const allFastMoveIds = Array.from(
    new Set([...(pokemon.fastMoveIds || []), ...(pokemon.eliteFastMoveIds || [])])
  );
  let allChargedMoveIds: string[];
  if (pokemon.isGigantamax && pokemon.maxBattleData?.gmaxMoveId) {
    allChargedMoveIds = [pokemon.maxBattleData.gmaxMoveId];
  } else {
    allChargedMoveIds = Array.from(
      new Set([...(pokemon.chargedMoveIds || []), ...(pokemon.eliteChargedMoveIds || [])])
    );
  }
  const fastMoves = getMovesByIds(allFastMoveIds);
  const chargedMoves = getMovesByIds(allChargedMoveIds).filter((m) => {
    if (!pokemon.isMega && isMegaPlusMoveId(m.id)) return false;
    if (!pokemon.isApex && isApexMoveId(m.id)) return false;
    return true;
  });
  const specialMoves = getMovesByIds(pokemon.specialMoveIds || []).filter((m) => {
    if (!pokemon.isMega && isMegaPlusMoveId(m.id)) return false;
    if (!pokemon.isApex && isApexMoveId(m.id)) return false;
    return true;
  });
  const specialMoveIdSet = new Set(pokemon.specialMoveIds || []);

  // Max Battle moves
  const maxMoveIds = Array.from(
    new Set([
      ...(pokemon.maxBattleData?.availableMaxMoveIds || []),
      ...(pokemon.maxBattleData?.gmaxMoveId ? [pokemon.maxBattleData.gmaxMoveId] : []),
    ])
  );
  const maxMoves = maxMoveIds
    .map((mid) => movesMap.get(mid))
    .filter((m): m is Move => !!m);
  const relatedMaxForms = allForms.filter((f) => f.isDynamax || f.isGigantamax);

  // The moveset analyzer only ever looks at this Pokémon's own moves, so only
  // those are sent to the client instead of the complete move list.
  const relevantMoveIds = new Set<string>([
    ...pokemon.fastMoveIds,
    ...allChargedMoveIds,
    ...pokemon.eliteFastMoveIds,
    ...pokemon.eliteChargedMoveIds,
    ...(pokemon.specialMoveIds || []),
  ]);
  const relevantMoves = allMoves.filter((m) => relevantMoveIds.has(m.id));

  // Best raid moveset string using shared calibrated raid engine
  const simInput = pokemon.isDynamax || pokemon.isGigantamax
    ? [{ ...pokemon, isDynamax: false, isGigantamax: false }]
    : [pokemon];
  const simResult = computeRaidAttackers(simInput, movesMap, {
    includeUnavailable: true,
    includeShadows: true,
    includeMegas: true,
  })[0];
  const bestMovesetStr = simResult
    ? `${simResult.bestFast.name} and ${simResult.bestCharged.name}`
    : "";

  const perfectCP51 = getCP(pokemon.baseAttack, pokemon.baseDefense, pokemon.baseStamina, 15, 15, 15, 51);
  const perfectCP50 = getCP(pokemon.baseAttack, pokemon.baseDefense, pokemon.baseStamina, 15, 15, 15, 50);
  const perfectCP40 = getCP(pokemon.baseAttack, pokemon.baseDefense, pokemon.baseStamina, 15, 15, 15, 40);

  const hasMegaSection =
    pokemon.isMega || pokemon.isMegaEligible || allForms.some((p) => p.isMega);
  const hasMaxSection =
    pokemon.isDynamax ||
    pokemon.isGigantamax ||
    pokemon.isDynamaxEligible ||
    maxMoves.length > 0;

  return (
    <article className="container-main py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6" aria-label="Breadcrumb">
        <Link href="/pokedex" className="hover:text-white">
          Pokédex
        </Link>
        <span>/</span>
        <span className="text-white font-mono">
          #{pokemon.pokedexNumber.toString().padStart(3, "0")}
        </span>
        <span>/</span>
        <span className="text-white">{pokemon.name}</span>
        {pokemon.isApex && (
          <span className="text-amber-300 text-xs font-bold border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 rounded ml-1.5">
            Apex
          </span>
        )}
        {pokemon.releaseStatus === "unreleased" && (
          <span className="text-red-400 text-xs font-bold border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 rounded ml-2" title="Unreleased in Pokémon GO">
            Unreleased{pokemon.releaseDate ? ` · ${pokemon.releaseDate}` : ""}
          </span>
        )}
      </nav>

      <div className="grid lg:grid-cols-3 gap-8 items-start">
        {/* Left Column: Showcase + Form Selector + Physical Details */}
        <div className="lg:col-span-1 space-y-6">
          <PokemonShowcase
            pokemon={pokemon}
            allForms={formSummaries}
            prev={prev}
            next={next}
            perfectCP50={perfectCP50}
            bestMovesetStr={bestMovesetStr}
          />

          {allForms.length > 1 && (
            <div className="card">
              <FormSelect
                pokemonId={pokemon.id}
                currentFormId={pokemon.id}
                forms={allForms.map((f) => ({ id: f.id, name: f.name, form: f.form }))}
                baseUrl="/pokedex"
              />
            </div>
          )}

          {/* Physical & GO Profile */}
          <div className="card">
            <h2 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-3">
              Profile &amp; Candy
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <dt className="text-gray-400">Generation</dt>
                <dd className="font-medium text-white">Gen {pokemon.generation}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <dt className="text-gray-400">Height</dt>
                <dd className="font-medium text-white">{pokemon.height} m</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <dt className="text-gray-400">Weight</dt>
                <dd className="font-medium text-white">{pokemon.weight} kg</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <dt className="text-gray-400">Buddy Distance</dt>
                <dd className="font-medium text-white">{pokemon.buddyDistanceKm} km</dd>
              </div>
              {pokemon.candyToEvolve && (
                <div className="flex justify-between py-1.5 border-b border-white/5">
                  <dt className="text-gray-400">Candy to Evolve</dt>
                  <dd className="font-medium text-white">{pokemon.candyToEvolve}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {/* Right Column: Moveset Analyzer, Stats, Mega/Super Max, Max Moves, Defense Chart, Movepool */}
        <div className="lg:col-span-2 space-y-8">
          {/* Interactive Moveset Analyzer */}
          <section id="moveset">
            <MovesetAnalyzer pokemon={pokemon} moves={relevantMoves} maxBattleData={pokemon.maxBattleData} />
          </section>

          {/* Base Stats & Max CP */}
          <section id="stats" className="card">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <span>📊</span>
                <span>Base Stats &amp; Maximum CP</span>
              </h2>
              {pokemon.isShadow && (
                <span className="text-xs font-bold text-purple-300 bg-purple-500/15 border border-purple-500/40 px-2.5 py-1 rounded">
                  Shadow Bonus: +20% ATK / −17% DEF
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              <StatCard
                label="Attack"
                value={pokemon.baseAttack}
                color="red"
                max={350}
                shadow={pokemon.isShadow}
              />
              <StatCard
                label="Defense"
                value={pokemon.baseDefense}
                color="blue"
                max={350}
                shadow={pokemon.isShadow}
              />
              <StatCard label="Stamina" value={pokemon.baseStamina} color="green" max={350} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-gradient-to-br from-yellow-500/20 via-amber-500/10 to-transparent border border-yellow-500/40 shadow-sm">
                <dt className="text-xs text-yellow-400 font-bold mb-1 flex items-center gap-1.5">
                  <span>⭐</span>
                  <span>Max CP (Lv 51 Buddy)</span>
                </dt>
                <dd className="text-3xl font-extrabold font-mono text-yellow-400 mb-0.5">
                  {perfectCP51.toLocaleString()}
                </dd>
                <span className="text-[11px] text-gray-400">Best Buddy Boost (+1 Lv)</span>
              </div>
              <StatCard label="Max CP (Lv 50)" value={perfectCP50} color="yellow" max={5500} />
              <StatCard label="Max CP (Lv 40)" value={perfectCP40} color="yellow" max={5000} />
            </div>
          </section>

          {/* Interactive Mega Levels (1-4) & Plus Moves */}
          {hasMegaSection && (
            <section id="mega">
              <MegaLevelViewer pokemon={pokemon} allForms={formSummaries} />
            </section>
          )}

          {/* Dynamax & Gigantamax Max Moves */}
          {hasMaxSection && (
            <section id="max-moves">
              <MaxMoveViewer
                pokemon={pokemon}
                maxMoves={maxMoves}
                relatedMaxForms={relatedMaxForms}
              />
            </section>
          )}

          {/* Type Matchup & Weakness Chart */}
          <section id="weaknesses">
            <TypeMatchupChart
              types={pokemon.types}
              weaknesses={pokemon.typeMatchups?.weaknesses}
              resistances={pokemon.typeMatchups?.resistances}
              immunities={pokemon.typeMatchups?.immunities}
            />
          </section>

          {/* Minior Shields Down Form Change & 7 Core Colors */}
          {pokemon.pokedexNumber === 774 && (
            <section className="card border border-sky-400/30 bg-sky-950/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                    <span>☄️</span>
                    <span>Shields Down: Meteor ↔ Core Forms (PvP Stat Shift)</span>
                  </h2>
                  <p className="text-xs text-gray-300 mt-1">
                    Minior enters PvP in its defensive <strong>Meteor Form</strong> and transforms irreversibly into <strong>Core Form</strong> below 50% HP. All 7 color cores share identical stats, typing, and moves in Pokémon GO.
                  </p>
                </div>
                <div className="flex gap-2 text-xs">
                  <Link href="/pokedex/minior" className="btn-secondary py-1.5 px-3">
                    Meteor Form
                  </Link>
                  <Link href="/pokedex/minior-core" className="btn-primary py-1.5 px-3">
                    Core Form (GL #160)
                  </Link>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900/70 border border-white/10">
                  <div className="font-bold text-amber-300 mb-1">Meteor Form (Start of Battle)</div>
                  <p className="font-mono text-white">ATK 116 / DEF 194 / STA 155</p>
                  <p className="text-gray-400 mt-1">High bulk lets Minior safely farm energy with Rollout.</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/70 border border-sky-400/30">
                  <div className="font-bold text-sky-300 mb-1">Core Form (&lt;50% HP · PvPoke GL #160 / UL #431)</div>
                  <p className="font-mono text-white">ATK 218 (+102) / DEF 131 (−63) / STA 155</p>
                  <p className="text-gray-400 mt-1">High attack turns Acrobatics / Power Gem into closing nukes.</p>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {[
                  { name: "Red", id: 10136, dot: "bg-rose-500" },
                  { name: "Orange", id: 10137, dot: "bg-orange-400" },
                  { name: "Yellow", id: 10138, dot: "bg-yellow-400" },
                  { name: "Green", id: 10139, dot: "bg-emerald-400" },
                  { name: "Blue", id: 10140, dot: "bg-sky-400" },
                  { name: "Indigo", id: 10141, dot: "bg-indigo-500" },
                  { name: "Violet", id: 10142, dot: "bg-violet-400" },
                ].map((c) => (
                  <div
                    key={c.id}
                    className="p-2 rounded-xl bg-slate-900/60 border border-white/10 text-center"
                  >
                    <img
                      src={`${POKEAPI_SPRITE_BASE}/${c.id}.png`}
                      alt={`Minior ${c.name} Core`}
                      loading="lazy"
                      className="w-12 h-12 mx-auto object-contain"
                    />
                    <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-gray-200 font-semibold">
                      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
                      <span>{c.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Special / Signature / Condition-Locked Moves */}
          {specialMoves.length > 0 && (
            <section className="card border border-purple-500/30 bg-purple-950/10">
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <span>🔮</span>
                <span>Signature &amp; Special Condition Moves</span>
              </h2>
              <div className="space-y-3">
                {specialMoves.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-white/5 border border-purple-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <TypeBadge type={m.type} size="xs" variant="pill" />
                      <span className="font-bold text-white">{m.name}</span>
                      {m.specialCondition && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/40">
                          {m.specialCondition.badge}
                        </span>
                      )}
                    </div>
                    {m.specialCondition && (
                      <p className="text-xs text-gray-300">{m.specialCondition.condition}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Full Movepool Reference */}
          <section className="card">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span>📖</span>
              <span>All Available Moves</span>
            </h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold text-gray-300 mb-3 flex items-center gap-2 text-sm">
                  <span>⚡</span>
                  <span>Fast Moves ({fastMoves.length})</span>
                </h3>
                <div className="space-y-2">
                  {fastMoves.length === 0 ? (
                    <p className="text-gray-500 text-sm">No fast moves</p>
                  ) : (
                    fastMoves.map((m) => (
                      <MoveRow
                        key={m.id}
                        move={m}
                        elite={pokemon.eliteFastMoveIds.includes(m.id)}
                        special={specialMoveIdSet.has(m.id)}
                      />
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-gray-300 mb-3 flex items-center gap-2 text-sm">
                  <span>💥</span>
                  <span>Charged Moves ({chargedMoves.length})</span>
                </h3>
                <div className="space-y-2">
                  {chargedMoves.length === 0 ? (
                    <p className="text-gray-500 text-sm">No charged moves</p>
                  ) : (
                    chargedMoves.map((m) => (
                      <MoveRow
                        key={m.id}
                        move={m}
                        elite={pokemon.eliteChargedMoveIds.includes(m.id)}
                        special={specialMoveIdSet.has(m.id)}
                      />
                    ))
                  )}
                </div>
              </div>
            </div>

          </section>

          {/* CP Progression Guide */}
          <section id="evolution" className="card">
            <h2 className="text-xl font-semibold mb-1 flex items-center gap-2">
              <span>📈</span>
              <span>CP Progression Guide (Lv 15 – 51)</span>
            </h2>
            <p className="text-xs text-gray-400 mb-4">
              Perfect 100% IV (15/15/15) CP milestones for {pokemon.name}, including Lv 51 Best Buddy boost.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {[15, 20, 25, 30, 35, 40, 42, 44, 46, 48, 50, 51].map((level: number) => {
                  const isSuperMax = level === 51;
                  const cp = getCP(
                    pokemon.baseAttack,
                    pokemon.baseDefense,
                    pokemon.baseStamina,
                    15,
                    15,
                    15,
                    level
                  );
                  return (
                    <div
                      key={level}
                      className={`p-3 rounded-lg text-center border ${
                        isSuperMax
                          ? "bg-yellow-500/15 border-yellow-500/40 shadow-sm"
                          : "bg-white/5 border-white/5"
                      }`}
                    >
                      <div
                        className={`text-xs font-mono ${
                          isSuperMax ? "text-yellow-400 font-bold" : "text-gray-400"
                        }`}
                      >
                        {isSuperMax ? "👑 Lv 51 Buddy" : `Level ${level}`}
                      </div>
                      <div
                        className={`text-lg font-bold font-mono mt-1 ${
                          isSuperMax ? "text-yellow-400" : "text-white"
                        }`}
                      >
                        {cp.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-gray-500">MAX CP</div>
                    </div>
                  );
                })}
            </div>
          </section>
        </div>
      </div>
    </article>
  );
}

function StatCard({
  label,
  value,
  color,
  max,
  shadow,
}: {
  label: string;
  value: number;
  color: string;
  max: number;
  shadow?: boolean;
}) {
  const pct = Math.min((value / max) * 100, 100);
  const shadowBadge =
    shadow && label === "Attack" ? "+20% ATK" : shadow && label === "Defense" ? "-17% DEF" : null;
  return (
    <div className="bg-white/5 rounded-xl p-4 border border-white/5">
      <dt className="text-xs text-gray-400 mb-1 font-medium">{label}</dt>
      <dd className="text-2xl font-bold font-mono mb-2 text-white">{value.toLocaleString()}</dd>
      {shadowBadge && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-300 border border-purple-500/40 block w-fit mb-2">
          {shadowBadge}
        </span>
      )}
      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: `var(--color-${color}-500)` }}
        />
      </div>
    </div>
  );
}

function MoveRow({ move, elite, special }: { move: Move; elite?: boolean; special?: boolean }) {
  const isLegacy =
    move.isLegacy ||
    move.id.includes("LEGACY") ||
    move.id.includes("_SHADOW") ||
    move.id.includes("_PURIFIED");
  return (
    <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors border border-white/5">
      {move.id === HIDDEN_POWER_ID ? (
        <VariableTypeBadge size="sm" label="Variable (16)" />
      ) : (
        <TypeBadge type={move.type} size="sm" variant="pill" />
      )}
      <span className="font-medium capitalize flex-1 text-sm text-white">
        {move.name}
        {move.id === HIDDEN_POWER_ID && (
          <span className="block text-[10px] font-normal normal-case text-cyan-300/85">
            Any type except Normal &amp; Fairy (no Normal STAB)
          </span>
        )}
        {elite && (
          <span
            className="badge bg-yellow-500/20 text-yellow-400 text-[10px] ml-1.5 border border-yellow-500/30"
            title="Elite TM"
          >
            ★
          </span>
        )}
        {special && !elite && (
          <span
            className="badge bg-purple-500/20 text-purple-400 text-[10px] ml-1.5 border border-purple-500/30"
            title="Special / Signature Move"
          >
            ✦
          </span>
        )}
        {isLegacy && (
          <span className="badge bg-purple-500/20 text-purple-400 text-[10px] ml-1.5" title="Legacy">
            †
          </span>
        )}
      </span>
      <span className="text-xs text-gray-300 font-mono w-14 text-right">
        <span className="text-gray-500 block text-[10px]">POWER</span>
        <span className="text-white text-sm font-bold">{move.power}</span>
      </span>
      <span className="text-xs text-gray-300 font-mono w-16 text-right">
        <span className="text-gray-500 block text-[10px]">ENERGY</span>
        <span className="text-white text-sm font-bold">
          {move.energyDelta >= 0 ? `+${move.energyDelta}` : move.energyDelta}
        </span>
      </span>
      <span className="text-xs text-gray-300 font-mono w-14 text-right">
        <span className="text-gray-500 block text-[10px]">DURATION</span>
        <span className="text-white text-sm font-bold">{move.durationMs / 1000}s</span>
      </span>
    </div>
  );
}
