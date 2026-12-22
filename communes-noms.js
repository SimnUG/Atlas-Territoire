'use strict';
/* Noms des communes françaises par code INSEE.
 * Source : INSEE, Code officiel géographique, repris par Etalab dans
 * @etalab/decoupage-administratif. Fichier produit par
 * scripts/construire-communes-noms.js ; aucun appel réseau à l'exécution.
 */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const FICHIER=path.join(__dirname,'data','communes-noms.json.gz');
let table=null;
function charger(){
 if(table)return table;
 try{table=new Map(Object.entries(JSON.parse(zlib.gunzipSync(fs.readFileSync(FICHIER)).toString('utf8')).communes))}
 catch(e){
  // Un nom absent ne doit jamais empêcher l'affichage des chiffres.
  console.warn('[Atlas] Noms de communes indisponibles :',e.message);table=new Map();
 }
 return table;
}
const nom=code=>charger().get(String(code||'').toUpperCase())||null;
function pour(codes){
 const out={};
 for(const code of codes){const label=nom(code);if(label)out[code]=label}
 return out;
}
module.exports={nom,pour};
