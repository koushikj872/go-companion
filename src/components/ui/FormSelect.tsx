"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface FormOption {
  id: string;
  name: string;
  form: string;
}

interface FormSelectProps {
  pokemonId: string;
  currentFormId: string;
  forms: FormOption[];
  baseUrl: string;
}

export function formatFormName(form: string, id?: string): string {
  const upper = (form || "").toUpperCase();
  const lowerId = (id || "").toLowerCase();

  if (lowerId.includes("gmax") || upper.includes("GIGANTAMAX") || upper.endsWith("_GMAX")) {
    if (upper.includes("LOW_KEY")) return "Gigantamax (Low Key)";
    if (upper.includes("AMPED")) return "Gigantamax (Amped)";
    if (upper.includes("SINGLE_STRIKE")) return "Gigantamax (Single Strike)";
    if (upper.includes("RAPID_STRIKE")) return "Gigantamax (Rapid Strike)";
    return "Gigantamax";
  }
  if (lowerId.endsWith("-dynamax") || upper.endsWith("_DYNAMAX")) {
    if (upper.includes("ALOLA")) return "Dynamax Alolan";
    if (upper.includes("GALAR")) return "Dynamax Galarian";
    if (upper.includes("HISUI")) return "Dynamax Hisuian";
    if (upper.includes("LOW_KEY")) return "Dynamax (Low Key)";
    if (upper.includes("AMPED")) return "Dynamax (Amped)";
    if (upper.includes("SINGLE_STRIKE")) return "Dynamax (Single Strike)";
    if (upper.includes("RAPID_STRIKE")) return "Dynamax (Rapid Strike)";
    return "Dynamax";
  }
  if (upper.includes("ETERNAMAX")) return "Eternamax";
  if (lowerId.endsWith("-shadow") || upper === "SHADOW" || upper.endsWith("_SHADOW")) {
    if (upper.includes("ALOLA")) return "Shadow Alolan";
    if (upper.includes("GALAR")) return "Shadow Galarian";
    if (upper.includes("HISUI")) return "Shadow Hisuian";
    if (upper.includes("ALTERED")) return "Shadow (Altered)";
    if (upper.includes("INCARNATE")) return "Shadow (Incarnate)";
    return "Shadow Form";
  }
  if (lowerId.includes("-mega_x") || upper.endsWith("_MEGA_X")) return "Mega X";
  if (lowerId.includes("-mega_y") || upper.endsWith("_MEGA_Y")) return "Mega Y";
  if (lowerId.includes("-mega_z") || upper.endsWith("_MEGA_Z")) return "Mega Z";
  if (lowerId.includes("-mega") || upper.endsWith("_MEGA")) return "Mega";
  if (lowerId.includes("-primal") || upper.includes("PRIMAL")) return "Primal";
  if (upper === "MEWTWO_A") return "Armored";
  if (lowerId.includes("-alola") || upper.includes("ALOLA")) return "Alolan Form";
  if (lowerId.includes("-galar") || upper.includes("GALAR")) {
    return upper.includes("ZEN") ? "Galarian Zen" : "Galarian Form";
  }
  if (lowerId.includes("-hisui") || upper.includes("HISUI")) return "Hisuian Form";
  if (lowerId.includes("-paldea") || upper.includes("PALDEA")) {
    if (upper.includes("COMBAT")) return "Paldean (Combat)";
    if (upper.includes("BLAZE")) return "Paldean (Blaze)";
    if (upper.includes("AQUA")) return "Paldean (Aqua)";
    return "Paldean Form";
  }
  if (upper.includes("ORIGIN")) return "Origin Forme";
  if (upper.includes("ALTERED")) return "Altered Forme";
  if (upper.includes("THERIAN")) return "Therian Forme";
  if (upper.includes("INCARNATE")) return "Incarnate Forme";
  if (upper.includes("ATTACK")) return "Attack Forme";
  if (upper.includes("DEFENSE")) return "Defense Forme";
  if (upper.includes("SPEED")) return "Speed Forme";
  if (upper.includes("SUNNY")) return "Sunny Form";
  if (upper.includes("RAINY")) return "Rainy Form";
  if (upper.includes("SNOWY")) return "Snowy Form";
  if (upper.includes("FROST")) return "Frost Rotom";
  if (upper.includes("HEAT")) return "Heat Rotom";
  if (upper.includes("WASH")) return "Wash Rotom";
  if (upper.includes("MOW")) return "Mow Rotom";
  if (upper.includes("FAN")) return "Fan Rotom";
  if (upper.includes("SKY")) return "Sky Forme";
  if (upper.includes("LAND")) return "Land Forme";
  if (upper.includes("ICE_RIDER")) return "Ice Rider";
  if (upper.includes("SHADOW_RIDER")) return "Shadow Rider";
  if (upper.includes("WHITE")) return "White Form";
  if (upper.includes("BLACK")) return "Black Form";
  if (upper.includes("DUSK_MANE")) return "Dusk Mane";
  if (upper.includes("DAWN_WINGS")) return "Dawn Wings";
  if (upper.includes("ULTRA")) return "Ultra";
  if (upper.includes("CROWNED_SWORD")) return "Crowned Sword";
  if (upper.includes("CROWNED_SHIELD")) return "Crowned Shield";
  if (upper.includes("RAPID_STRIKE")) return "Rapid Strike";
  if (upper.includes("SINGLE_STRIKE")) return "Single Strike";
  if (upper.includes("BLOODMOON")) return "Bloodmoon";
  if (upper.includes("COMPLETE")) return "Complete Forme";
  if (upper.includes("TEN_PERCENT") || upper.includes("10%")) return "10% Forme";
  if (upper.includes("FIFTY_PERCENT") || upper.includes("50%")) return "50% Forme";
  if (upper.includes("UNBOUND")) return "Unbound";
  if (upper.includes("CONFINED")) return "Confined";
  if (upper.includes("LOW_KEY")) return "Low Key";
  if (upper.includes("AMPED")) return "Amped";
  if (upper.endsWith("_NORMAL") || upper === "NORMAL") return "Base Form";

  const parts = upper.split("_");
  if (parts.length > 1 && parts[0].length > 2) {
    return parts.slice(1).map((p) => p.charAt(0) + p.slice(1).toLowerCase()).join(" ");
  }
  return upper.charAt(0) + upper.slice(1).toLowerCase();
}

export function FormSelect({ pokemonId, currentFormId, forms, baseUrl }: FormSelectProps) {
  const router = useRouter();

  const optionMap = new Map<string, { id: string; label: string }>();
  for (const f of forms) {
    const label = formatFormName(f.form, f.id);
    optionMap.set(f.id, { id: f.id, label: label || f.name });
  }

  if (!optionMap.has(currentFormId)) {
    optionMap.set(currentFormId, {
      id: currentFormId,
      label: formatFormName(currentFormId, currentFormId) || currentFormId,
    });
  }

  const options = Array.from(optionMap.values());

  const handleSelectChange = (newId: string) => {
    if (!newId || newId === currentFormId) return;
    router.push(`${baseUrl}/${newId}`);
  };

  return (
    <div className="space-y-3" data-species={pokemonId}>
      <div className="flex items-center justify-between">
        <label htmlFor="form-select" className="text-sm font-semibold text-gray-200 flex items-center gap-1.5">
          <span>🔄</span>
          <span>Switch Form ({options.length})</span>
        </label>
        <span className="text-[11px] text-yellow-400 font-medium">Click a form or select below</span>
      </div>

      {/* Quick-switch pill links */}
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const isSelected = opt.id === currentFormId;
          return (
            <Link
              key={opt.id}
              href={`${baseUrl}/${opt.id}`}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all text-left border flex items-center gap-1.5 cursor-pointer",
                isSelected
                  ? "bg-yellow-400 text-slate-950 border-yellow-400 font-bold shadow-md ring-2 ring-yellow-400/30"
                  : "bg-white/5 hover:bg-white/15 text-gray-300 border-white/10 hover:border-white/20 hover:text-white"
              )}
            >
              <span>{isSelected ? "✓" : "•"}</span>
              <span>{opt.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Accessible native select dropdown */}
      <div className="relative">
        <select
          id="form-select"
          className="w-full bg-slate-900 border border-white/20 rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-yellow-400 appearance-none pr-9 cursor-pointer"
          value={currentFormId}
          onChange={(e) => handleSelectChange(e.target.value)}
        >
          {options.map((opt) => (
            <option key={opt.id} value={opt.id} className="bg-slate-900 text-white">
              {opt.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
          <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20">
            <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
          </svg>
        </div>
      </div>
    </div>
  );
}

export function FormBadge({ form, id }: { form: string; id?: string }) {
  const upper = (form || "").toUpperCase();
  const lowerId = (id || "").toLowerCase();

  if (upper === "NORMAL" || upper.endsWith("_NORMAL")) {
    if (!lowerId.includes("-mega") && !lowerId.includes("-alola") && !lowerId.includes("-galar") && !lowerId.includes("-hisui") && !lowerId.includes("-paldea")) {
      return null;
    }
  }

  let style = { bg: "bg-blue-500/20", text: "text-blue-300", border: "border-blue-500/30", label: formatFormName(form, id), icon: "✨" };

  if (lowerId.includes("gmax") || upper.includes("GIGANTAMAX") || upper.endsWith("_GMAX")) {
    style = { bg: "bg-pink-500/20", text: "text-pink-300", border: "border-pink-500/40", label: "Gigantamax", icon: "🌋" };
  } else if (lowerId.endsWith("-dynamax") || upper.endsWith("_DYNAMAX")) {
    style = { bg: "bg-rose-500/20", text: "text-rose-300", border: "border-rose-500/40", label: "Dynamax", icon: "⚡" };
  } else if (upper.includes("ETERNAMAX")) {
    style = { bg: "bg-fuchsia-500/20", text: "text-fuchsia-300", border: "border-fuchsia-500/40", label: "Eternamax", icon: "💫" };
  } else if (lowerId.endsWith("-shadow") || upper === "SHADOW" || upper.endsWith("_SHADOW")) {
    style = { bg: "bg-purple-500/20", text: "text-purple-300", border: "border-purple-500/30", label: "Shadow", icon: "👻" };
  } else if (lowerId.includes("-mega_x") || upper.endsWith("_MEGA_X")) {
    style = { bg: "bg-amber-500/20", text: "text-amber-300", border: "border-amber-500/30", label: "Mega X", icon: "🧬" };
  } else if (lowerId.includes("-mega_y") || upper.endsWith("_MEGA_Y")) {
    style = { bg: "bg-amber-500/20", text: "text-amber-300", border: "border-amber-500/30", label: "Mega Y", icon: "🧬" };
  } else if (lowerId.includes("-mega_z") || upper.endsWith("_MEGA_Z")) {
    style = { bg: "bg-amber-500/20", text: "text-amber-300", border: "border-amber-500/30", label: "Mega Z", icon: "🧬" };
  } else if (lowerId.includes("-mega") || upper.endsWith("_MEGA")) {
    style = { bg: "bg-amber-500/20", text: "text-amber-300", border: "border-amber-500/30", label: "Mega", icon: "🧬" };
  } else if (lowerId.includes("-primal") || upper.includes("PRIMAL")) {
    style = { bg: "bg-orange-600/20", text: "text-orange-300", border: "border-orange-600/30", label: "Primal", icon: "🌋" };
  } else if (lowerId.includes("-alola") || upper.includes("ALOLA")) {
    style = { bg: "bg-cyan-500/20", text: "text-cyan-300", border: "border-cyan-500/30", label: "Alolan", icon: "🌺" };
  } else if (lowerId.includes("-galar") || upper.includes("GALAR")) {
    style = { bg: "bg-fuchsia-500/20", text: "text-fuchsia-300", border: "border-fuchsia-500/30", label: "Galarian", icon: "⚔️" };
  } else if (lowerId.includes("-hisui") || upper.includes("HISUI")) {
    style = { bg: "bg-amber-600/20", text: "text-amber-300", border: "border-amber-600/30", label: "Hisuian", icon: "📜" };
  } else if (lowerId.includes("-paldea") || upper.includes("PALDEA")) {
    style = { bg: "bg-emerald-500/20", text: "text-emerald-300", border: "border-emerald-500/30", label: "Paldean", icon: "🏜️" };
  } else if (upper.includes("ORIGIN")) {
    style = { bg: "bg-indigo-500/20", text: "text-indigo-300", border: "border-indigo-500/30", label: "Origin", icon: "🌌" };
  } else {
    const label = formatFormName(form, id);
    if (!label || label === "Base Form" || label === "Normal Form") return null;
    style = { bg: "bg-sky-500/20", text: "text-sky-300", border: "border-sky-500/30", label, icon: "🏷️" };
  }

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${style.bg} ${style.text} ${style.border}`}>
      <span>{style.icon}</span>
      <span>{style.label}</span>
    </span>
  );
}
