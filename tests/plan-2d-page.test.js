'use strict';
/* Road book Plan 2D : la page, le bandeau et l'accès. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const auth=require('../site-auth');

const page=fs.readFileSync('public/maquette-3d.html','utf8'),terrain=fs.readFileSync('public/maquette-3d/terrain.html','utf8');
const scripts=h=>[...h.matchAll(/<script src="\/maquette-3d\/([^"]+)"/g)].map(m=>m[1]);
const PLAN=fs.readdirSync('public/maquette-3d').filter(f=>/^plan/.test(f));

test('Bandeau : « Plan 2D » remplace « Changer de terrain », « Projet vide » et « Exemple »',()=>{
 for(const id of ['changer','vide','exemple'])assert.doesNotMatch(page,new RegExp('id="'+id+'"'));
 assert.match(page,/<button class="plan2d" id="v2d"[^>]*>Plan 2D<\/button>/);
 // Corriger les parcelles d'un terrain ouvert reste possible en 3D.
 assert.match(page,/data-outil="parcelles"/);assert.match(page,/id="mes">Mes maquettes</);
});
test('Les fichiers du plan sont chargés, vérifiés et protégés par le mot de passe',()=>{
 const p=process.env.ATLAS_PUBLIC_ACCESS,m=process.env.ATLAS_PRIVE_MOT_DE_PASSE;process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 const verifies=fs.readFileSync('scripts/check-syntax.js','utf8');
 try{
  assert.ok(PLAN.length>=5);
  for(const f of PLAN){
   let code=200;auth.allow({url:'/maquette-3d/'+f,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,f);
   assert.ok(verifies.includes('public/maquette-3d/'+f),f+' vérifié avant le démarrage');
  }
 }finally{if(p===undefined)delete process.env.ATLAS_PUBLIC_ACCESS;else process.env.ATLAS_PUBLIC_ACCESS=p;if(m===undefined)delete process.env.ATLAS_PRIVE_MOT_DE_PASSE;else process.env.ATLAS_PRIVE_MOT_DE_PASSE=m}
 // Chaque fichier vient après ceux dont il a besoin.
 for(const h of [page,terrain]){const l=scripts(h);for(const [a,b] of [['geometrie.js','plan-calculs.js'],['calculs.js','plans.js'],['plan-calculs.js','plans.js'],['plans.js','bibliotheque.js'],['bibliotheque.js','projet.js'],['plans.js','projet.js']])assert.ok(l.includes(a)&&l.indexOf(a)<l.indexOf(b),a+' avant '+b)}
 // page.js démarre tout ; seul le bouton « Perspective » vient après, car il s'appuie sur la page démarrée.
 assert.deepEqual(scripts(page).slice(-2),['page.js','perspective-bouton.js']);
});
test('L’aménagement fictif de la maquette n’est jamais servi par Atlas',()=>{
 for(const f of fs.readdirSync('public/maquette-3d'))assert.doesNotMatch(fs.readFileSync('public/maquette-3d/'+f,'utf8'),/PlanExemple|plan-exemple/,f);
 assert.doesNotMatch(page+terrain,/exemple/i);
});
test('Aucun plan ne part sur le serveur',()=>{
 for(const f of PLAN)assert.doesNotMatch(fs.readFileSync('public/maquette-3d/'+f,'utf8'),/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/,f);
});
