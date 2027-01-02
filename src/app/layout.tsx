import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { BASE_PATH, GOOGLE_SITE_VERIFICATION, IS_STAGING, SITE_URL } from "@/lib/base-path";

const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  manifest: `${BASE_PATH}/manifest.webmanifest`,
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
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "GO Companion",
      alternateName: ["GO Companion — Pokémon GO Helper", "go-companion"],
      url: `${SITE_URL}/`,
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/pokedex/?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "GO Companion",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
    },
  ];

  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://raw.githubusercontent.com" />
        <link rel="dns-prefetch" href="https://raw.githubusercontent.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-slate-950 text-white font-sans">
        <ServiceWorkerRegister />
        <Nav />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/10 bg-slate-900/60 py-10 px-4">
          <div className="mx-auto max-w-7xl space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm">
              <div>
                <h2 className="font-semibold text-white mb-2.5 flex items-center gap-1.5">
                  <span className="text-yellow-400">⚡</span>
                  <span>GO Companion</span>
                </h2>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Free, ad-free Pokémon GO database, Live Raid Counters, Move Pool tracker, Events, PvP rankings, and IV Calculator.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-gray-200 mb-2.5">Database</h3>
                <ul className="space-y-1.5 text-xs text-gray-400">
                  <li><Link href="/pokedex" className="hover:text-yellow-400">Pokédex</Link></li>
                  <li><Link href="/moves" className="hover:text-yellow-400">Moves Database</Link></li>
                  <li><Link href="/move-pool" className="hover:text-yellow-400">Move Pool &amp; Plus Moves</Link></li>
                  <li><Link href="/compare" className="hover:text-yellow-400">Pokémon Comparer</Link></li>
                  <li><Link href="/db" className="hover:text-yellow-400">Database Hub</Link></li>
                  <li><Link href="/type-chart" className="hover:text-yellow-400">Type Chart</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-gray-200 mb-2.5">Raids &amp; PvP</h3>
                <ul className="space-y-1.5 text-xs text-gray-400">
                  <li><Link href="/raid-counters" className="hover:text-yellow-400">Live Raid Counters</Link></li>
                  <li><Link href="/db/best/raid-attackers" className="hover:text-yellow-400">Best Attackers Tier List</Link></li>
                  <li><Link href="/db/best/attackers-per-type" className="hover:text-yellow-400">Best Attackers by Type</Link></li>
                  <li><Link href="/db/best/dynamax-attackers-per-type" className="hover:text-yellow-400">Max Battle Attackers</Link></li>
                  <li><Link href="/db/best/gym-defenders" className="hover:text-yellow-400">Gym Defenders</Link></li>
                  <li><Link href="/db/pvp" className="hover:text-yellow-400">PvP Rankings</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-gray-200 mb-2.5">Live &amp; Tools</h3>
                <ul className="space-y-1.5 text-xs text-gray-400">
                  <li><Link href="/events" className="hover:text-yellow-400">Events</Link></li>
                  <li><Link href="/news" className="hover:text-yellow-400">News</Link></li>
                  <li><Link href="/raid-bosses" className="hover:text-yellow-400">Raid Bosses</Link></li>
                  <li><Link href="/rocket" className="hover:text-yellow-400">Rocket Hub</Link></li>
                  <li><Link href="/eggs" className="hover:text-yellow-400">Eggs</Link></li>
                  <li><Link href="/iv-calculator" className="hover:text-yellow-400">IV &amp; PvP Rank Calc</Link></li>
                  <li><Link href="/tools" className="hover:text-yellow-400">Search Strings &amp; Checklists</Link></li>
                  <li><Link href="/credits" className="hover:text-yellow-400">Credits &amp; Data Sources</Link></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-white/10 pt-5 text-center text-xs text-gray-500">
              <p>
                GO Companion is a fan-made project. Pokémon and Pokémon GO are trademarks of Nintendo, The Pokémon Company, and Niantic.
              </p>
              <p className="mt-1.5">
                Data sourced from <a href="https://github.com/PokeMiners/game_masters" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeMiners GameMaster</a>, <a href="https://pokeapi.co" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PokeAPI</a>, <a href="https://pokemon.gameinfo.io" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">GameInfo</a>, <a href="https://bulbapedia.bulbagarden.net" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">Bulbapedia</a>, <a href="https://leekduck.com" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">LeekDuck</a>, and <a href="https://pvpoke.com" target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline">PvPoke</a>.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}