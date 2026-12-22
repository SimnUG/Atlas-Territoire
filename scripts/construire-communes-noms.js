'use strict';
/* Reconstruit data/communes-noms.json.gz.
 * Usage : npm pack @etalab/decoupage-administratif, extraire l'archive, puis
 *         node scripts/construire-communes-noms.js package/data/communes.json 6.1.0
 */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const [,,source,version]=process.argv;
if(!source||!version)throw Error('Usage : node scripts/construire-communes-noms.js communes.json version');
const lignes=JSON.parse(fs.readFileSync(source,'utf8')),communes={};
// Les communes actuelles priment ; les anciennes complètent les codes plus anciens.
for(const actuelle of [false,true])
 for(const c of lignes)if((c.type==='commune-actuelle')===actuelle&&c.code&&c.nom)communes[c.code]=c.nom;
if(Object.keys(communes).length<34000)throw Error('Liste de communes incomplète');
const trie=Object.fromEntries(Object.entries(communes).sort(([a],[b])=>a<b?-1:1));
const cible=path.join(__dirname,'..','data','communes-noms.json.gz');
fs.writeFileSync(cible,zlib.gzipSync(JSON.stringify({
 source:'INSEE — Code officiel géographique, via @etalab/decoupage-administratif '+version,communes:trie}),{level:9}));
console.log(Object.keys(trie).length+' communes, '+fs.statSync(cible).size+' octets');
