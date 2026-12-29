'use strict';
/* Le parking à l'écran : les fichiers de la page, les réglages et les niveaux proposés. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const page=fs.readFileSync('public/maquette-3d.html','utf8'),lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8');
const FICHIERS=['parking.js','sous-sols.js','plan-parking-dessin.js','plan-parking.js'];

test('Les fichiers du parking : dans la page, vérifiés au démarrage, protégés par le mot de passe',()=>{
 const l=[...page.matchAll(/<script src="\/maquette-3d\/([^"]+)"/g)].map(m=>m[1]),verifies=fs.readFileSync('scripts/check-syntax.js','utf8'),auth=require('../site-auth'),avant=(a,b)=>assert.ok(l.indexOf(a)>=0&&l.indexOf(a)<l.indexOf(b),a+' avant '+b);
 avant('parking.js','plans.js');avant('sous-sols.js','scene.js');avant('plan-parking-dessin.js','plan-panneau.js');avant('plan-gestes.js','plan-parking.js');avant('plan-parking.js','page.js');
 const env={...process.env};process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 try{for(const f of FICHIERS){
  let code=200;auth.allow({url:'/maquette-3d/'+f,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,f);
  assert.ok(verifies.includes('public/maquette-3d/'+f),f);assert.doesNotMatch(lire(f),/fetch\(|XMLHttpRequest|https?:\/\//,f+' : aucun appel au réseau');
 }}finally{for(const k of ['ATLAS_PUBLIC_ACCESS','ATLAS_PRIVE_MOT_DE_PASSE'])if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}
});
test('Sous-sols en 3D : une ligne de 0 à 3, une hauteur, et une case décochée au départ',()=>{
 const p=lire('panneau.js');for(const i of ['sm','sp'])assert.ok(p.includes(`id="${i}"`),i);assert.match(p,/champ\('p_hs'/);assert.match(p,/o\.z0>0\?''/,'aucun sous-sol sous un volume posé en hauteur');
 assert.match(page,/<input type="checkbox" id="c_sous">Sous-sols/);
});
test('En sous-sol, ni logement, ni fenêtre, ni balcon ; à un étage, aucun outil de parking',()=>{
 const css=lire('menus.css');for(const o of ['logement','fenetre','balcon','grille'])assert.ok(css.includes(`.outils2d[data-niveau=sous] [data-o=${o}]`),o);
 assert.ok(css.includes('.outils2d[data-niveau=etage] .park'));
});
