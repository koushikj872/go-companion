const d = require('./scripts/out/raid-sim-dialgadex-all-pokemon.json');
// Check Mega Delphox and Shadow Delphox vs all bosses
const delphox = d.results.filter(r => r.id === 'delphox' || r.id === 'delphox-shadow' || r.id === 'delphox-mega');
console.log('=== DialgaDex-style output (Level 50, No Weather) ===');
delphox.forEach(r => {
  console.log(r.bossKey.padEnd(12) + ' | ' + r.form.padEnd(20) + ' | charged: ' + (r.chargedMove||'none').padEnd(22) + ' | DPS: ' + r.dps.toFixed(2) + ' | TDO: ' + r.tdo.toFixed(1));
});
console.log('\nReference (Image 4 - DittoBase):');
console.log('Mega Delphox: Fire Spin + Mystical Fire+ +  DPS=38.98  TDO=1009.0');
console.log('Shadow Delphox: Fire Spin + Blast Burn*  DPS=29.69  TDO=522.7');
console.log('\nNote: Difference comes from Weather (Sunny=?), Boss choice, and exact damage formula.');
console.log('To match DittoBase (38.98 DPS), try setting Weather=Sunny in the script.');
