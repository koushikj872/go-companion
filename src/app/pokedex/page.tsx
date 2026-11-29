import { Metadata } from "next";
import { PokedexBrowser } from "@/components/ui/PokedexBrowser";

export const metadata: Metadata = {
  title: "Pokédex",
  description:
    "Browse all Pokémon GO Pokémon with base stats, types, moves, Mega forms, Shadows, Dynamax & Gigantamax forms, and max CP.",
};

export default function PokedexPage() {
  return <PokedexBrowser />;
}
