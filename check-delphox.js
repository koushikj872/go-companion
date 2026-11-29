const d = require('./scripts/out/raid-sim-all-pokemon.json');
const delphox = d.results.filter(r => r.id === 'delphox' || r.id === 'delphox-shadow' || r.id === 'delphox-mega');
console.log('=== Our current output for Delphox family ===');
delphox.forEach(r => {
  console.log(r.bossKey + ' | ' + r.form + ' (' + r.types.join('/') + ') | charged: ' + r.chargedMove + ' | DPS: ' + r.dps.toFixed(2) + ' | TDO: ' + r.tdo.toFixed(1) + ' | TTW: ' + r.timeToDie.toFixed(1) + 's | ' + (r.isShadow ? '[SHADOW]' : '') + (r.isMega ? '[MEGA]' : ''));
});
