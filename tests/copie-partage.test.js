'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),auth=require('../site-auth');
function essai(url,env){
 const avant={};for(const k of ['ATLAS_PUBLIC_ACCESS','ATLAS_COPIE_OUVERTE']){avant[k]=process.env[k];if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}
 const res={code:200,setHeader(){},writeHead(c){this.code=c},end(){}};
 try{return{ok:auth.allow({url,headers:{}},res),code:res.code}}
 finally{for(const k in avant)if(avant[k]===undefined)delete process.env[k];else process.env[k]=avant[k]}
}
const COPIE={ATLAS_PUBLIC_ACCESS:'true',ATLAS_COPIE_OUVERTE:'true'};
test('la copie ouvre les quatre outils sans mot de passe',()=>{
 for(const u of ['/','/recherche-adresse.html','/contacts.html','/recherche-parcelles.html','/maquette-3d.html','/maquette-3d/terrain.html','/api/maquette-3d/terrain'])assert.equal(essai(u,COPIE).ok,true,u);
});
test('la copie garde fermés l’espace privé et les données de l’équipe',()=>{
 assert.equal(essai('/prive',COPIE).code,401);
 for(const u of ['/api/recherche-fonciere/retours','/api/foncier-veille'])assert.equal(essai(u,COPIE).code,403,u);
});
test('sans le réglage de la copie, la maquette 3D reste protégée',()=>{
 assert.equal(essai('/maquette-3d.html',{ATLAS_PUBLIC_ACCESS:'true'}).code,401);
 assert.equal(essai('/maquette-3d.html',{ATLAS_COPIE_OUVERTE:'true'}).code,401);
});
