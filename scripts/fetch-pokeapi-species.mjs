const https = require('https');
const fs = require('fs');

https.get('https://pokeapi.co/api/v2/pokemon-species?limit=1100', (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      const names = json.results.map(s => s.name).join('\n');
      fs.writeFileSync('pokeapi-species.txt', names);
      console.log('Done, wrote', json.results.length, 'species');
    } catch (e) {
      console.error('Error:', e.message);
    }
  });
}).on('error', (e) => console.error('Fetch error:', e.message));