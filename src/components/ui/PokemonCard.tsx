"use client";

import Link from "next/link";
import Image from "next/image";
import { Pokemon } from "@/lib/data/types";
import { TypeBadge } from "@/components/ui/TypeBadge";
import { FormBadge } from "@/components/ui/FormSelect";
import { cn } from "@/lib/utils";

interface PokemonCardProps {
  pokemon: Pokemon;
  variant?: "default" | "compact";
  showStats?: boolean;
}

const POKEAPI_SPRITE_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

function FormBadges({ pokemon }: { pokemon: Pokemon }) {
  const badge = <FormBadge form={pokemon.form} id={pokemon.id} />;
  if (!badge) return null;

  return <div className="flex flex-wrap items-center gap-1 mb-2">{badge}</div>;
}

export function PokemonCard({ pokemon, variant = "default", showStats = false }: PokemonCardProps) {
  const spriteUrl = pokemon.customSpriteUrl || `${POKEAPI_SPRITE_BASE}/${pokemon.pokedexNumber}.png`;

  if (variant === "compact") {
    return (
      <Link
        href={`/pokedex/${pokemon.id}`}
        className="group flex items-center gap-3 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
      >
        <Image
          src={spriteUrl}
          alt={pokemon.name}
          width={48}
          height={48}
          className="group-hover:scale-110 transition-transform"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-medium truncate">#{pokemon.pokedexNumber.toString().padStart(3, "0")} {pokemon.name}</p>
            <FormBadge form={pokemon.form} id={pokemon.id} />
            {pokemon.releaseStatus === "unreleased" && (
              <span className="badge bg-red-500/20 text-red-400 text-[10px] border border-red-500/30" title="Unreleased in Pokémon GO">
                Unreleased
              </span>
            )}
          </div>
          <div className="flex gap-1 mt-1">
            {pokemon.types.map((t) => <TypeBadge key={t} type={t} size="sm" variant="pill" />)}
          </div>
        </div>
        {showStats && (
          <div className="text-right text-xs text-gray-400">
            <p>Max CP: <span className="text-white font-mono">{pokemon.maxCP}</span></p>
            <p>ATK {pokemon.baseAttack} / DEF {pokemon.baseDefense} / STA {pokemon.baseStamina}</p>
          </div>
        )}
      </Link>
    );
  }

  return (
    <Link
      href={`/pokedex/${pokemon.id}`}
      className="group block bg-white/5 rounded-xl p-4 hover:bg-white/10 transition-all duration-200 border border-white/10 hover:border-white/20"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-gray-500 font-mono">#{pokemon.pokedexNumber.toString().padStart(3, "0")}</span>
        <span className="text-xs text-gray-400">Gen {pokemon.generation}</span>
      </div>

      <div className="relative aspect-square mb-4">
        <Image
          src={spriteUrl}
          alt={pokemon.name}
          fill
          className="object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-lg"
          sizes="128px"
        />
      </div>

      <FormBadges pokemon={pokemon} />
      {pokemon.releaseStatus === "unreleased" && (
        <span className="badge bg-red-500/20 text-red-400 text-[10px] border border-red-500/30" title="Unreleased in Pokémon GO">
          Unreleased
        </span>
      )}

      <h3 className="text-lg font-bold capitalize mb-2">{pokemon.name}</h3>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {pokemon.types.map((t) => (
          <TypeBadge key={t} type={t} size="sm" variant="solid" />
        ))}
      </div>

      {showStats && (
        <div className="grid grid-cols-3 gap-2 text-center pt-3 border-t border-white/10">
          <div>
            <p className="text-xs text-gray-500">Max CP</p>
            <p className="font-bold font-mono">{pokemon.maxCP}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">ATK</p>
            <p className="font-bold">{pokemon.baseAttack}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">DEF</p>
            <p className="font-bold">{pokemon.baseDefense}</p>
          </div>
          <div className="col-span-3" style={{ gridColumn: "span 3" }}>
            <p className="text-xs text-gray-500">STA</p>
            <p className="font-bold">{pokemon.baseStamina}</p>
          </div>
        </div>
      )}
    </Link>
  );
}
