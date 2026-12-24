'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const lire=f=>fs.readFileSync(f,'utf8');
const PAGES=['recherche-adresse','chargement','contacts','dashboard','maquette-3d','maquette-3d/terrain'].map(p=>'public/'+p+'.html');
test('Identité : le nom est « Atlas » sur toutes les pages ouvertes',()=>{
 for(const p of [...PAGES,'public/index.html'])assert.doesNotMatch(lire(p),/ATLAS|Atlas(?:\s|&nbsp;|<span>)+Territoires/,p);
});
test('Identité : chaque page prend le thème et sait revenir à l’accueil',()=>{
 for(const p of PAGES){
  const h=lire(p);
  assert.match(h,/href="\/atlas-theme\.css"/,p);assert.match(h,/src="\/atlas-cadre\.js"/,p);
  assert.match(h,/<body class="p-/,p);assert.match(h,/class="atlas-logo[^"]*" href="\/"/,p);
 }
});
test('Identité : l’ancien rose et l’ancien bleu marine ne reviennent pas',()=>{
 const css=['mockup.css','maquette-3d/style.css','maquette-3d/menus.css','atlas-theme.css'].map(f=>lire('public/'+f)).join('');
 assert.doesNotMatch([...PAGES.map(lire),css].join(''),/#(?:d50a71|d80070|e00078|e40078|e00079|13182b|233b67)\b/i);
});
test('Accueil : la Maquette 3D n’est pas préparée d’avance, sinon le mot de passe surgirait sur l’accueil',()=>{
 const js=lire('public/atlas-ouverture.js'),h=lire('public/index.html');
 assert.match(js,/if\(connue\(\)\)preparer\('maquette'\)/);
 assert.equal((js.match(/preparer\('maquette'\)/g)||[]).length,1);
 assert.doesNotMatch(h,/<iframe[^>]*\ssrc=/);
});
test('Accueil : chaque position de la page est donnée, le navigateur n’en devine aucune (éclairs blancs)',()=>{
 assert.match(lire('public/atlas-ouverture.js'),/easing:'steps\(1,end\)'/);
});
test('Accès : Atlas peut s’afficher dans son propre accueil, jamais dans un autre site',()=>{
 const js=lire('site-auth.js');
 assert.match(js,/'X-Frame-Options':'SAMEORIGIN'/);assert.match(js,/ATLAS Territoires prive/); // ce nom garde les mots de passe déjà retenus
});
