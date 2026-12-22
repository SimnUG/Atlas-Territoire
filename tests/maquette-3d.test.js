'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const auth=require('../site-auth');

/* ---------- accès ---------- */
// Réponse factice : on relève seulement le code renvoyé par le contrôle d'accès.
function demander(url,{mdp}={}){
 const headers=mdp?{authorization:'Basic '+Buffer.from('atlas-prive:'+mdp).toString('base64')}:{};
 let code=200;
 const ouvert=auth.allow({url,method:'GET',headers},{writeHead:c=>{code=c},setHeader(){},end(){}});
 return ouvert?200:code;
}
function environnement(t,valeurs){
 for(const [k,v] of Object.entries(valeurs)){
  const avant=process.env[k];process.env[k]=v;
  t.after(()=>{if(avant===undefined)delete process.env[k];else process.env[k]=avant});
 }
}
test('Maquette 3D : mot de passe toujours demandé, même quand Atlas est public',t=>{
 const mdp='secret-de-test-assez-long';
 environnement(t,{ATLAS_PUBLIC_ACCESS:'true',ATLAS_PRIVE_MOT_DE_PASSE:mdp});
 for(const url of ['/maquette-3d.html','/maquette-3d.html?code_insee=85081','/maquette-3d/projet.js','/maquette-3d/style.css','/maquette-3d','/api/maquette-3d/terrain',
  // Écritures détournées de la même adresse.
  '/maquette%2D3d.html','/%6Daquette-3d/projet.js','/./maquette-3d.html','/x/../maquette-3d.html','/x%2F..%2Fmaquette-3d.html','/..%2Fpublic%2Fmaquette-3d.html','/.%2Fmaquette-3d%2Fprojet.js']){
  assert.equal(demander(url),401,url);
  assert.equal(demander(url,{mdp}),200,url+' avec le mot de passe');
  assert.equal(demander(url,{mdp:'mauvais-mot-de-passe'}),401,url+' avec un mauvais mot de passe');
 }
 for(const url of ['/','/etude-graphique.html','/api/parcelle-cadastre?code_insee=85081','/vendor/leaflet/leaflet.js','/%E0%A4%A'])
  assert.equal(demander(url),200,url+' reste public');
});
test('Maquette 3D : code et bibliothèque 3D servis par Atlas, en version 0.128.0',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8');
 const scripts=[...page.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(scripts[0],'/vendor/three/three.min.js');
 for(const s of scripts.slice(1)){assert.match(s,/^\/maquette-3d\/[\w-]+\.js$/);assert.ok(fs.existsSync('public'+s),s)}
 assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).dependencies.three,'0.128.0');
 assert.equal(require('three/package.json').version,'0.128.0');
});
