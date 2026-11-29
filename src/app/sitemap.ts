import { MetadataRoute } from "next";
import { getAllPokemon } from "@/lib/data/loaders.sitemap";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://go-companion.app";
  const pokemon = getAllPokemon();

  const pokemonUrls = pokemon.map((p) => ({
    url: `${baseUrl}/pokedex/${p.id}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/pokedex`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/db/pvp`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/db/pvp/great`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/db/pvp/ultra`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/db/pvp/master`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/type-chart`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/iv-calculator`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    ...pokemonUrls,
  ];
}