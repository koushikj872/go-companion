import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: {
    default: "GO Companion — Pokémon GO Helper",
    template: "%s | GO Companion",
  },
  description: "Your complete Pokémon GO companion. Pokédex, IV calculator, type chart, raid counters, PvP rankings, and Max Battle team builder.",
  keywords: [
    "Pokémon GO",
    "Pokédex",
    "IV calculator",
    "type chart",
    "raid counters",
    "PvP",
    "Max Battles",
    "Dynamax",
    "Gigantamax",
    "weather boost",
    "best attackers",
  ],
  authors: [{ name: "GO Companion" }],
  creator: "GO Companion",
  publisher: "GO Companion",
  robots: {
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
    url: "https://go-companion.app",
    siteName: "GO Companion",
    title: "GO Companion — Pokémon GO Helper",
    description: "Your complete Pokémon GO companion. Pokédex, IV calculator, type chart, raid counters, PvP rankings, and Max Battle team builder.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "GO Companion — Pokémon GO Helper",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GO Companion — Pokémon GO Helper",
    description: "Your complete Pokémon GO companion. Pokédex, IV calculator, type chart, raid counters, PvP rankings.",
    images: ["/og-image.png"],
    creator: "@go_companion",
  },
  verification: {
    google: "google-site-verification-code",
  },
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
              Data sourced from <a href="https://github.com/PokeMiners/game_masters" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PokeMiners GameMaster</a> and <a href="https://pokeapi.co" target="_blank" rel="noopener" className="text-yellow-400 hover:underline">PokeAPI</a>.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}