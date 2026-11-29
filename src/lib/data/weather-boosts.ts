import { PokemonType, WeatherCondition } from "@/lib/types/game";

export interface WeatherBoost {
  weather: WeatherCondition;
  boostedTypes: PokemonType[];
  catchMultiplier: number;
  cpMultiplier: number;
  description: string;
}

export const WEATHER_BOOSTS: WeatherBoost[] = [
  {
    weather: "clear",
    boostedTypes: ["grass", "ground", "fire"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Sunny/clear weather boosts Grass, Ground, and Fire types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "rainy",
    boostedTypes: ["water", "electric", "bug"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Rainy weather boosts Water, Electric, and Bug types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "partly_cloudy",
    boostedTypes: ["normal", "rock"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Partly cloudy weather boosts Normal and Rock types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "cloudy",
    boostedTypes: ["fairy", "fighting", "poison"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Cloudy weather boosts Fairy, Fighting, and Poison types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "windy",
    boostedTypes: ["flying", "dragon", "psychic"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Windy weather boosts Flying, Dragon, and Psychic types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "snow",
    boostedTypes: ["ice", "steel"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Snowy weather boosts Ice and Steel types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
  {
    weather: "fog",
    boostedTypes: ["ghost", "dark"],
    catchMultiplier: 1.25,
    cpMultiplier: 1.2,
    description: "Foggy weather boosts Ghost and Dark types. Their moves deal 20% more damage and they appear at higher CP with a catch bonus.",
  },
];

export function getWeatherBoostForType(type: PokemonType): WeatherBoost | undefined {
  return WEATHER_BOOSTS.find((wb) => wb.boostedTypes.includes(type));
}

export function getBoostedTypesForWeather(weather: WeatherCondition): PokemonType[] {
  const wb = WEATHER_BOOSTS.find((w) => w.weather === weather);
  return wb?.boostedTypes ?? [];
}

export function isWeatherBoosted(type: PokemonType, weather: WeatherCondition): boolean {
  return getBoostedTypesForWeather(weather).includes(type);
}