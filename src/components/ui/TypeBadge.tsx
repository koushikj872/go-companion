import { PokemonType, TYPE_COLORS, TYPE_HEX } from "@/lib/types/game";
import { cn } from "@/lib/utils";

interface TypeBadgeProps {
  type: PokemonType;
  size?: "xs" | "sm" | "md" | "lg";
  variant?: "solid" | "outline" | "pill";
  showIcon?: boolean;
}

const sizeClasses = {
  xs: "px-1 py-0.5 text-[10px]",
  sm: "px-1.5 py-0.5 text-xs",
  md: "px-2 py-1 text-sm",
  lg: "px-3 py-1.5 text-base",
};

const variantClasses = {
  solid: "font-semibold",
  outline: "border-2 bg-transparent font-medium",
  pill: "rounded-full font-medium",
};

export function TypeBadge({ type, size = "md", variant = "solid", showIcon = false }: TypeBadgeProps) {
  const colors = TYPE_COLORS[type];
  const hex = TYPE_HEX[type];

  const baseClasses = "inline-flex items-center gap-1 rounded capitalize";
  const sz = sizeClasses[size];
  const vr = variantClasses[variant];

  const style = variant === "solid"
    ? { backgroundColor: hex, color: "#fff" }
    : variant === "outline"
      ? { borderColor: hex, color: hex }
      : { backgroundColor: hex + "20", color: hex };

  return (
    <span
      className={cn(baseClasses, sz, vr)}
      style={style as React.CSSProperties}
    >
      {showIcon && <span aria-hidden>{getTypeIcon(type)}</span>}
      {type}
    </span>
  );
}

export function VariableTypeBadge({
  size = "xs",
  label = "Variable",
  title = "Hidden Power can roll any of 16 types on catch/evolution (never Normal or Fairy)",
}: {
  size?: "xs" | "sm" | "md" | "lg";
  label?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold border border-cyan-400/40 bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-indigo-500/20 text-cyan-100 whitespace-nowrap",
        sizeClasses[size]
      )}
    >
      {label}
    </span>
  );
}

function getTypeIcon(type: PokemonType): string {
  const icons: Record<PokemonType, string> = {
    normal: "⬜",
    fire: "🔥",
    water: "💧",
    electric: "⚡",
    grass: "🌿",
    ice: "❄️",
    fighting: "👊",
    poison: "☠️",
    ground: "🌍",
    flying: "🕊️",
    psychic: "🔮",
    bug: "🐛",
    rock: "🪨",
    ghost: "👻",
    dragon: "🐉",
    dark: "🌑",
    steel: "⚙️",
    fairy: "✨",
  };
  return icons[type] ?? "";
}