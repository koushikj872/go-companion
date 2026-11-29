"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

interface SearchInputProps {
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}

export function SearchInput({ defaultValue = "", placeholder = "Search...", className = "" }: SearchInputProps) {
  return (
    <div className="relative">
      <input
        type="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={cn("w-64 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus-ring focus:border-yellow-400 pr-10", className)}
      />
      <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    </div>
  );
}

interface LanguageSelectorProps {
  className?: string;
}

export function LanguageSelector({ className = "" }: LanguageSelectorProps) {
  const languages = [
    { code: "en", label: "🇬🇧 English" },
    { code: "de", label: "🇩🇪 German" },
    { code: "es", label: "🇪🇸 Spanish" },
    { code: "pt", label: "🇵🇹 Portuguese" },
    { code: "fr", label: "🇫🇷 French" },
    { code: "nl", label: "🇳🇱 Dutch" },
  ];

  return (
    <div className={cn("relative group", className)}>
      <button className="px-3 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors flex items-center gap-1">
        🇬🇧 English
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div className="absolute right-0 top-full mt-2 w-40 bg-slate-900 border border-white/10 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
        <div className="py-2">
          {languages.map((lang) => (
            <Link key={lang.code} href={`/${lang.code}`} className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors">
              {lang.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

interface SearchInputProps {
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}

interface DropdownMenuProps {
  label: string;
  items: { label: string; href: string }[];
  className?: string;
}

export function DropdownMenu({ label, items, className = "" }: DropdownMenuProps) {
  return (
    <div className={cn("relative group", className)}>
      <button className="px-3 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors flex items-center gap-1">
        {label}
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div className="absolute top-full left-0 mt-2 w-56 bg-slate-900 border border-white/10 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
        <div className="py-2">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="block px-4 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors">
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ArticleCardProps {
  article: {
    image: string;
    category: string;
    title: string;
    href: string;
    author: string;
    time: string;
  };
}

export function ArticleCard({ article }: ArticleCardProps) {
  return (
    <Link href={article.href} className="card group h-full flex flex-col overflow-hidden">
      <div className="relative aspect-video overflow-hidden mb-4">
        <img
          src={article.image}
          alt={article.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <span className="absolute top-2 left-2 px-2 py-1 text-xs font-medium text-white bg-black/70 rounded">
          {article.category}
        </span>
      </div>
      <h3 className="font-semibold text-lg mb-2 group-hover:text-yellow-400 transition-colors line-clamp-2">
        {article.title}
      </h3>
      <div className="flex items-center gap-2 text-xs text-gray-500 mt-auto">
        <img
          src={`https://secure.gravatar.com/avatar/${article.author.toLowerCase().replace(/\s+/g, '')}?s=24&d=identicon`}
          alt={article.author}
          className="w-5 h-5 rounded-full"
        />
        <span className="font-medium">{article.author}</span>
        <span>·</span>
        <span>{article.time}</span>
      </div>
    </Link>
  );
}

interface TypeBadgeProps {
  type: string;
  size?: "xs" | "sm" | "md";
  variant?: "solid" | "pill";
}

export function TypeBadge({ type, size = "sm", variant = "solid" }: TypeBadgeProps) {
  const colors: Record<string, string> = {
    normal: "#A8A77A", fire: "#EE8130", water: "#6390F0", electric: "#F7D02C",
    grass: "#7AC74C", ice: "#96D9D6", fighting: "#C22E28", poison: "#A33EA1",
    ground: "#E2BF65", flying: "#A98FF3", psychic: "#F95587", bug: "#A6B91A",
    rock: "#B6A136", ghost: "#735797", dragon: "#6F35FC", dark: "#705746",
    steel: "#B7B7CE", fairy: "#D685AD",
  };
  const hex = colors[type.toLowerCase()] || "#64748b";
  const sizeClasses = { xs: "px-1.5 py-0.5 text-[10px]", sm: "px-2 py-0.5 text-xs", md: "px-2.5 py-1 text-sm" };
  const variantClasses = { solid: "text-white font-semibold", pill: "text-white font-medium" };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded ${variant === "pill" ? "rounded-full" : "rounded"} ${sizeClasses[size]} ${variantClasses[variant]}`}
      style={{ backgroundColor: variant === "solid" ? hex : hex + "20", color: variant === "solid" ? "#fff" : hex, borderColor: variant === "pill" ? hex : "transparent" }}
    >
      {type.charAt(0).toUpperCase() + type.slice(1)}
    </span>
  );
}