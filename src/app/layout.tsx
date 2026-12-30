import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { GOOGLE_SITE_VERIFICATION, IS_STAGING, SITE_URL } from "@/lib/base-path";

const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  title: {
    default: "GO Companion — Pokémon GO Helper",
    template: "%s | GO Companion",
  },
  description: "Your complete Pokémon GO companion. Pokédex, Move Pool & Plus Moves, live Raid Bosses, Eggs, Events, PvP rankings, IV calculator, and Type Chart.",
  keywords: [
    "Pokémon GO",
    "Pokédex",
    "Move Pool",
    "Plus Moves",
    "IV calculator",
    "type chart",
    "raid bosses",
    "PvP rankings",
    "Max Battles",
    "Dynamax",
    "Gigantamax",
    "best attackers",
  ],
  authors: [{ name: "GO Companion" }],
  creator: "GO Companion",
  publisher: "GO Companion",
  alternates: {
    canonical: "./",
  },
  robots: IS_STAGING
    ? {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      }
    : {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-video-preview": -1,
          "max-image-preview": "large",
          "max-snippet": -1,
        },
      },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: "GO Companion",
    title: "GO Companion — Pokémon GO Helper",
    description: "Free, ad-free Pokémon GO companion: Pokédex, Move Pool & Plus Moves, live Raid Bosses, Eggs, Events, PvP rankings, IV calculator, and Type Chart.",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "GO Companion — Pokémon GO Helper",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GO Companion — Pokémon GO Helper",
    description: "Free Pokémon GO companion: Pokédex, Move Pool & Plus Moves, live Raids, Events, PvP rankings, and IV calculator.",
    images: [OG_IMAGE_URL],
  },
  ...(GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://raw.githubusercontent.com" />
        <link rel="dns-prefetch" href="https://raw.githubusercontent.com" />
      </head>
      <body className="min-h-full flex flex-col bg-slate-950 text-white font-sans">
        <Nav />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/10 py-8 px-4">
          <div className="mx-auto max-w-7xl text-center text-sm text-gray-500">
            <p>
              GO Companion is a fan-made project. Pokémon and Pokémon GO are trademarks of Nintendo, The Pokémon Company, and Niantic.
            </p>
            <p className="mt-2">
              Data sourced from <a href="https://github.com/PokeMiners/game_masters" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeMiners GameMaster</a>, <a href="https://pokeapi.co" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeAPI</a>, <a href="https://pokemon.gameinfo.io" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">GameInfo</a>, <a href="https://leekduck.com" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">LeekDuck</a>, and <a href="https://pvpoke.com" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PvPoke</a>.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}