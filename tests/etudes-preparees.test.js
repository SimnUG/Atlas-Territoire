'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {Readable}=require('node:stream');
const {lireJeu,repondre,brancher}=require('../scripts/prepare-etudes');
const etudes=require('../etudes-preparees');
const CSV='\uFEFF"GEO";"GEO_OBJECT";"AGE";"SEX";"RP_MEASURE";"OBS_STATUS";"TIME_PERIOD";"OBS_VALUE"\n'+
 '"44109";"COM";"_T";"_T";"POP";"A";"2023";"327734.5"\n"44109";"COM";"_T";"_T";"POP";"A";"2017";"309346"\n'+
 '"75056";"COM";"_T";"_T";"POP";"A";"2023";"2100000"\n"FM";"FRANCE";"_T";"_T";"POP";"A";"2023";"66000000"\n';
const lire=(annees)=>lireJeu(Readable.from([CSV]),c=>/^COM-44/.test(c)||c.startsWith('FRANCE'),annees);

test('fichier complet : mêmes observations que l’API, territoires et années utiles seulement',async()=>{
 const jeu=await lire();
 assert.deepEqual([...jeu.zones.keys()],['COM-44109','FRANCE-FM']);
 const jeux=new Map([['DS_X',jeu]]);
 const r=repondre(jeux,'https://api.insee.fr/melodi/data/DS_X?GEO=COM-44109&TIME_PERIOD=2023&maxResult=10');
 assert.deepEqual(r,{observations:[{dimensions:{AGE:'_T',SEX:'_T',RP_MEASURE:'POP',TIME_PERIOD:'2023',GEO:'2026-COM-44109'},
  attributes:{OBS_STATUS:'A'},measures:{OBS_VALUE_NIVEAU:{value:327734.5}}}]});
 assert.equal(repondre(jeux,'https://api.insee.fr/melodi/data/DS_X?GEO=COM-44109&maxResult=1').paging.next,'suite');
 assert.equal(repondre(jeux,'https://api.insee.fr/melodi/data/DS_Y?GEO=COM-44109'),null);
 assert.equal((await lire(['2023'])).zones.get('COM-44109').length,1);
 await assert.rejects(lireJeu(Readable.from(['"A";"B"\n']),()=>true),/Colonnes inattendues/);
});
test('une source qui ne répond pas est signalée : sa réponse ne sera pas gardée',async()=>{
 const pannes=[],fin=brancher(new Map(),new Map([['44109',{nom:'Nantes'}]]),pannes);
 try{
  await assert.rejects(fetch('https://api.insee.fr/melodi/data/DS_X?GEO=COM-44109'));
  assert.deepEqual(pannes,['DS_X']);
  assert.equal((await (await fetch('https://geo.api.gouv.fr/communes/44109?fields=nom')).json()).nom,'Nantes');
 }finally{fin()}
});
test('lecture : réponse exacte ou rien',()=>{
 const p=s=>new URLSearchParams(s);
 assert.equal(etudes.lire('/api/prix-dvf',p('code_insee=44109')),null);
 assert.equal(etudes.lire('/api/population-insee',p('code_insee=75056')),null);
 const e=etudes.etude('44109');
 if(!e)return;
 assert.equal(etudes.lire('/api/population-insee',p('code_insee=44109&code_epci='+e.code_epci)).code_insee,'44109');
 assert.equal(etudes.lire('/api/population-insee',p('code_insee=44109&code_epci=248500589')),null);
 assert.equal(etudes.lire('/api/salaires-insee',p('code_insee=44109&code_departement=85')),null);
});
test('envoi groupé : Focus, Prix, Loyers, Élections et Parc social de la bonne commune',async()=>{
 const pack=await etudes.pack('85191');
 for(const u of ['/api/focus-commune?code_insee=85191','/api/prix-dvf-epci?code_insee=85191','/api/parc-social-rpls?code_insee=85191',
  '/api/elections-officielles?code_insee=85191','/api/loyers?historique=1&code_insee=85191','/api/prix-dvf?vue=statistiques&code_insee=85191'])
  assert.ok(pack.reponses[u],u);
 assert.ok(!Object.keys(pack.reponses).some(u=>/bureaux|migrations-detail/.test(u)),'les gros tableaux partent ensuite');
 const suite=await etudes.pack('85191',2);
 assert.deepEqual(Object.keys(suite.reponses).sort(),['/api/elections-bureaux?code_insee=85191','/api/migrations-detail-insee?code_insee=85191','/api/parc-social-rpls-points?code_insee=85191']);
 await assert.rejects(etudes.pack('75056'));
});
test('chaque fichier préparé porte sa date, ses millésimes et sa commune',()=>{
 if(!fs.existsSync(etudes.DOSSIER))return;
 const noms=fs.readdirSync(etudes.DOSSIER);
 assert.ok(noms.length>=440,noms.length+' communes');
 for(const n of noms){
  const e=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(etudes.DOSSIER,n))));
  assert.equal(e.code_insee+'.json.gz',n);assert.match(e.prepare_le,/^20\d\d-\d\d-\d\d$/);
  assert.deepEqual(Object.keys(e.millesimes),Object.keys(e.reponses));
  assert.equal(e.reponses.administratif.commune.code,e.code_insee);
 }
});
