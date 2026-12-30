import { Metadata } from "next";
import Link from "next/link";
import { getAllPokemon } from "@/lib/data/loaders.server";
import { TypeBadge } from "@/components/ui/TypeBadge";

export const metadata: Metadata = {
  title: "Best Defenders Tier List",
  description: "Complete tier list of the best gym defenders in Pokémon GO. Find the top Pokémon for defending gyms with high defense, stamina, and optimal movesets.",
};

export default function BestDefendersPage() {
  const allPokemon = getAllPokemon();

  const defenders = allPokemon
    .filter(p => p.pokedexNumber > 0)
    .map(p => ({
      ...p,
      defenseScore: Math.floor((p.baseDefense * 0.6 + p.baseStamina * 0.4) * 10) / 10,
    }))
    .sort((a, b) => b.defenseScore - a.defenseScore)
    .slice(0, 100);

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white">
      <main className="flex-1">
        <section className="py-12 bg-slate-900/50 border-b border-white/10">
          <div className="container-main text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">
              Best Defenders Tier List
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-8">
              Complete tier list of the best gym defenders in Pokémon GO. Ranked by defense, stamina, and overall gym performance.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/db/best/raid-attackers" className="btn-secondary">Best Attackers</Link>
              <Link href="/db/best/attackers-per-type" className="btn-secondary">Best per Type</Link>
              <Link href="/db/best/dynamax-attackers-per-type" className="btn-secondary">Dynamax Attackers</Link>
            </div>
          </div>
        </section>

        <section className="py-8">
          <div className="container-main">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="section-title">Top 100 Gym Defenders</h2>
                <p className="text-gray-400 mt-2">Ranked by Defense Score (Defense × 0.6 + Stamina × 0.4)</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-white/10">
                    <th className="pb-3 pr-4">#</th>
                    <th className="pb-3 pr-4">Pokémon</th>
                    <th className="pb-3 pr-4">Types</th>
                    <th className="pb-3 pr-4 text-right">Max CP</th>
                    <th className="pb-3 pr-4 text-right">Defense</th>
                    <th className="pb-3 pr-4 text-right">Stamina</th>
                    <th className="pb-3 pr-4 text-right">Defense Score</th>
                  </tr>
                </thead>
                <tbody>
                  {(allPokemon ?? [])
                    .filter(p => p.pokedexNumber > 0)
                    .map(p => ({
                      ...p,
                      defenseScore: Math.floor((p.baseDefense * 0.6 + p.baseStamina * 0.4) * 10) / 10,
                    }))
                    .sort((a, b) => b.defenseScore - a.defenseScore)
                    .slice(0, 100)
                    .map((pokemon, index) => (
                      <tr key={pokemon.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="py-3 pr-4 font-mono text-gray-400">{index + 1}</td>
                        <td className="py-3 pr-4">
                          <Link href={`/pokedex/${pokemon.id}`} className="flex items-center gap-3 group">
                            <img
                              src={pokemon.customSpriteUrl || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`}
                              alt={pokemon.name}
                              width={40}
                              height={40}
                              className="group-hover:scale-110 transition-transform"
                            />
                            <div>
                              <p className="font-medium capitalize group-hover:text-yellow-400 transition-colors">{pokemon.name}</p>
                              <p className="text-xs text-gray-400 font-mono">#{pokemon.pokedexNumber.toString().padStart(3, "0")}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex gap-1">
                            {pokemon.types.map((t) => <TypeBadge key={t} type={t as any} size="xs" variant="pill" />)}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono">{pokemon.maxCP.toLocaleString()}</td>
                        <td className="py-3 pr-4 text-right font-mono">{pokemon.baseDefense}</td>
                        <td className="py-3 pr-4 text-right font-mono">{pokemon.baseStamina}</td>
                        <td className="py-3 pr-4 text-right font-mono font-bold text-yellow-400">{pokemon.defenseScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
        </section>
      </main>
    </div>
  );
}