'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
let index;
function bassin(code) {
 if (!index) {
  const fichier = path.join(__dirname, 'data', 'bassin-acquereurs-44-85.json.gz');
  index = JSON.parse(zlib.gunzipSync(fs.readFileSync(fichier)).toString('utf8'));
 }
 const commune = index.communes[code];
 if (!commune) return null;
 return {
  code_insee: code, version: index.version,
  origines: Object.entries(commune).map(([origine, effectifs]) => ({
   code: origine, nom: index.noms[origine] || origine,
   effectifs, revenus: index.revenus[origine] || []
  }))
 };
}
module.exports = {bassin};
