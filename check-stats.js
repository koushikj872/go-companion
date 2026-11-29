const d = require('./src/data/processed/pokemon.json');

// Find the Pokemon we want to check
const names = ["MEWTWO", "GENGAR", "SLAKING", "REGIGIGAS", "TYRANITAR", "RAYQUAZA"];
for(const n of names){
  const p = d.find(x => x.name.toUpperCase() === n);
  if(p){
    console.log(`${p.name}:`);
    console.log(`  Base ATK: ${p.baseAttack}, DEF: ${p.baseDefense}, STA: ${p.baseStamina}`);
    console.log(`  Max CP Lvl 50: ${p.maxCP}`);
  }
}