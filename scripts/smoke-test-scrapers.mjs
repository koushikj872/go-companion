/**
 * Smoke tests for LeekDuck HTML parsers, baked live JSON snapshots, Move Pool integrity,
 * and processed Pokémon/Move invariants. Exits non-zero if any contract breaks so CI catches
 * silent upstream scraper regressions loudly.
 */

import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  parseLeekDuckRaidHtml,
  parseLeekDuckEggsHtml,
  parseLeekDuckRocketHtml,
  normalizeLegacyRocketJson,
  selectActiveRaidRotation,
} from "../src/lib/data/leekduck-parser.mjs";

const ROOT = process.cwd();
const readJson = (relPath) => {
  const full = join(ROOT, relPath);
  assert.ok(existsSync(full), `Missing required file: ${relPath}`);
  return JSON.parse(readFileSync(full, "utf8"));
};

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${name}:`, err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}

// 1. Parser unit smoke tests (deterministic HTML fixtures)
test("parseLeekDuckRocketHtml parses trainer, quote, slot encounter, weaknesses, shiny", () => {
  const fixture = `
    <div class="rocket-profile">
      <div class="employee-info">
        <span class="photo"><img src="https://cdn.leekduck.com/assets/img/rocket/boss-giovanni.png" /></span>
        <div class="name">Giovanni</div>
        <div class="title">Team GO Rocket Boss</div>
        <span class="quote"><span class="quote-text">&ldquo;I will not tolerate your interference.&rdquo;</span></span>
      </div>
      <div class="lineup-info">
        <div class="slot encounter">
          <span class="number">3</span>
          <span class="shadow-pokemon" data-pokemon="Zekrom" data-type1="dragon" data-type2="Electric" data-double-weaknesses="Ice" data-single-weaknesses="Ground,Dragon,Fairy">
            <svg class="shiny-icon"></svg>
            <img class="pokemon-image" src="https://cdn.leekduck.com/assets/img/pokemon_icons_crop/pm644.icon.png" />
          </span>
        </div>
      </div>
    </div>`;
  const parsed = parseLeekDuckRocketHtml(fixture);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, "Giovanni");
  assert.equal(parsed[0].role, "boss");
  assert.equal(parsed[0].quote, '"I will not tolerate your interference."');
  assert.equal(parsed[0].slots[0].isEncounter, true);
  assert.equal(parsed[0].slots[0].pokemon[0].name, "Zekrom");
  assert.equal(parsed[0].slots[0].pokemon[0].pokedexNumber, 644);
  assert.equal(parsed[0].slots[0].pokemon[0].shiny, true);
  assert.deepEqual(parsed[0].slots[0].pokemon[0].doubleWeaknesses, ["ice"]);
});

test("normalizeLegacyRocketJson converts object map to normalized profiles", () => {
  const res = normalizeLegacyRocketJson({
    Cliff: [
      {
        slot: 1,
        is_encounter: true,
        pokemons: [{ name: "Cubone", shiny_available: true, asset_url: "https://cdn.leekduck.com/pm104.icon.png" }],
      },
    ],
  });
  assert.equal(res.length, 1);
  assert.equal(res[0].role, "leader");
  assert.equal(res[0].slots[0].pokemon[0].pokedexNumber, 104);
});

test("parseLeekDuckRaidHtml & parseLeekDuckEggsHtml handle minimal valid cards", () => {
  const raidHtml = `<article><h2 class="header">5-Star Raids</h2><div class="tier"><li class="card"><p class="name">Landorus</p><div class="cp-range">CP 2150 - 2241</div></li></div></article>`;
  const raids = parseLeekDuckRaidHtml(raidHtml);
  assert.ok(typeof raids === "object");

  const eggHtml = `<article><h2>5 km Eggs</h2><ul class="egg-grid"><li class="pokemon-card"><span class="name">Eevee</span><div class="cp-range">CP 580 - 612</div></li></ul></article>`;
  const eggs = parseLeekDuckEggsHtml(eggHtml);
  assert.equal(eggs["5 km Eggs"]?.[0]?.name, "Eevee");
});

test("selectActiveRaidRotation prioritizes active Event rotation", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const sel = selectActiveRaidRotation(
    [
      { slug: "base", title: "Base", start_date: "2026-12-01T00:00:00Z", end_date: "2027-01-31T00:00:00Z", local_time: false, tags: [] },
      { slug: "ev", title: "Event", start_date: "2026-12-30T00:00:00Z", end_date: "2027-01-05T00:00:00Z", local_time: false, tags: ["Event"] },
    ],
    now
  );
  assert.equal(sel?.entry?.slug, "ev");
});

// 2. Live snapshot & Move Pool integrity checks
test("events.json has active/upcoming entries", () => {
  const events = readJson("public/data/live/events.json");
  assert.ok(Array.isArray(events) && events.length >= 10, `Expected >=10 events, got ${events?.length}`);
});

test("raid_bosses.json has live bosses", () => {
  const raids = readJson("public/data/live/raid_bosses.json");
  const count = Object.entries(raids)
    .filter(([k, v]) => !k.startsWith("_") && Array.isArray(v))
    .reduce((sum, [, arr]) => sum + arr.length, 0);
  assert.ok(count >= 5, `Expected >=5 raid bosses, got ${count}`);
});

test("egg_pool.json has populated egg pools", () => {
  const eggs = readJson("public/data/live/egg_pool.json");
  const total = Object.values(eggs)
    .filter(Array.isArray)
    .reduce((sum, arr) => sum + arr.length, 0);
  assert.ok(total >= 15, `Expected >=15 egg entries, got ${total}`);
});

test("rocket_lineups.json has Giovanni, Cliff, Arlo, Sierra, and Grunts", () => {
  const rocket = readJson("public/data/live/rocket_lineups.json");
  assert.ok(Array.isArray(rocket.profiles) && rocket.profiles.length >= 15);
  const names = new Set(rocket.profiles.map((p) => p.name));
  for (const required of ["Giovanni", "Cliff", "Arlo", "Sierra"]) {
    assert.ok(names.has(required), `Missing required Rocket trainer: ${required}`);
  }
});

test("move_pool.json has populated Plus Move recipients and grouped Multi Attack", () => {
  const mp = readJson("public/data/live/move_pool.json");
  assert.ok(Array.isArray(mp.entries) && mp.entries.length >= 40);
  const plusMoves = mp.entries.filter((e) => e.isPlusMove);
  assert.ok(plusMoves.length >= 20, `Expected >=20 Plus Moves, got ${plusMoves.length}`);
  const emptyPlus = plusMoves.filter(
    (e) => (e.confirmedRecipients?.length || 0) === 0 && (e.possibleRecipients?.length || 0) === 0
  );
  assert.equal(emptyPlus.length, 0, `Plus Moves with empty recipients: ${emptyPlus.map((e) => e.moveName).join(", ")}`);
  const multiAttacks = mp.entries.filter((e) => /multi attack/i.test(e.moveName));
  assert.ok(multiAttacks.length <= 1, `Expected Multi Attack grouped to 1 entry, got ${multiAttacks.length}`);
});

// 3. Processed data & release status invariants
test("pokemon.json and moves.json integrity (no duplicate IDs, future Mega dates honored)", () => {
  const pokemon = readJson("public/data/processed/pokemon.json");
  const moves = readJson("public/data/processed/moves.json");
  assert.ok(pokemon.length >= 1900, `Expected >=1900 pokemon, got ${pokemon.length}`);
  assert.ok(moves.length >= 400, `Expected >=400 moves, got ${moves.length}`);

  const pIds = new Set(pokemon.map((p) => p.id));
  assert.equal(pIds.size, pokemon.length, "Duplicate Pokemon IDs detected!");

  const mIds = new Set(moves.map((m) => m.id));
  assert.equal(mIds.size, moves.length, "Duplicate Move IDs detected!");

  const unrel = readJson("src/data/gameinfo-unreleased.json");
  const todayIso = new Date().toISOString().slice(0, 10);
  for (const [megaId, dateStr] of Object.entries(unrel.megaReleaseDates || {})) {
    if (dateStr > todayIso) {
      const m = pokemon.find((p) => p.id === megaId);
      assert.equal(m?.releaseStatus, "unreleased", `Future Mega ${megaId} (${dateStr}) should be unreleased`);
    }
  }
});

console.log(`\nSmoke tests finished: ${passed} passed.`);
