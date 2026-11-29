import https from "https";
import { writeFileSync, existsSync, readFileSync } from "fs";
import { join } from "path";

const OUTPUT_PATH = join(process.cwd(), "src", "data", "processed", "pogo-moves.json");

function fetchPokemonMoves() {
  return new Promise((resolve, reject) => {
    const url = "https://pogoapi.net/api/v1/current_pokemon_moves.json";
    console.log(`Fetching Pokemon moves from PoGoAPI: ${url}`);
    
    https.get(url, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          console.log(`Fetched ${Array.isArray(json) ? json.length : 0} Pokemon move entries from PoGoAPI`);
          writeFileSync(OUTPUT_PATH, JSON.stringify(json, null, 2));
          console.log(`Saved PoGoAPI moves to ${OUTPUT_PATH}`);
          resolve(json);
        } catch (e) {
          console.error("Failed to parse PoGoAPI response:", e.message);
          reject(e);
        }
      });
    }).on("error", (e) => {
      console.error("Failed to fetch from PoGoAPI:", e.message);
      reject(e);
    });
  });
}

function getPokemonMoveData(pokemonName, form = "NORMAL") {
  if (!existsSync(OUTPUT_PATH)) return null;
  const data = JSON.parse(readFileSync(OUTPUT_PATH, "utf-8"));
  const normalizedName = pokemonName.toLowerCase().replace(/ /g, "_");
  const normalizedForm = form.toLowerCase().replace(/ /g, "_");
  
  return data.find(p => 
    p.pokemon_name?.toLowerCase().replace(/ /g, "_") === normalizedName &&
    (!p.form || p.form.toLowerCase().replace(/ /g, "_") === normalizedForm ||
     p.form?.toLowerCase().replace(/ /g, "_") === normalizedForm)
  );
}

export { fetchPokemonMoves, getPokemonMoveData };

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  fetchPokemonMoves().catch(e => {
    console.error(e);
    process.exit(1);
  });
}
