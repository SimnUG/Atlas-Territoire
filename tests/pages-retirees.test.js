'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {retiree}=require('../pages-retirees'),lire=u=>retiree(new URL(u,'http://localhost'));
const PUBLIC=path.join(__dirname,'..','public');
test('Radar foncier : ses pages mènent à l’accueil, ses services ne répondent plus',()=>{
 for(const u of ['/recherche-parcelles.html','/recherche-parcelles.html?x=1','/parcelle-radar.html','/recherche%2Dparcelles.html','/a%2F..%2Fparcelle-radar.html'])assert.deepEqual(lire(u),{vers:'/'},u);
 for(const u of ['/api/recherche-fonciere?code_insee=85081','/api/recherche-fonciere/retours','/api/radar-annonce?url=x','/api/foncier-veille','/api/parcelle-cadastre?code_insee=85081'])assert.deepEqual(lire(u),{ferme:true},u);
});
test('Étude graphique : un ancien lien ouvre l’étude de marché de la même adresse',()=>{
 for(const page of ['etude-graphique','choix-etude'])
  assert.equal(lire('/'+page+'.html?adresse=1+rue+de+l%27%C3%89glise&code_insee=85081&ban_id=b1&historique=h2&autre=z').vers,'/dashboard.html?adresse=1+rue+de+l%27%C3%89glise&code_insee=85081&ban_id=b1&historique=h2');
 for(const u of ['/etude-graphique.html','/choix-etude.html?adresse=Paris&code_insee=75056','/etude-graphique.html?code_insee=85081'])assert.deepEqual(lire(u),{vers:'/recherche-adresse.html'},u);
});
test('Le reste du site garde ses pages et ses services',()=>{
 for(const u of ['/','/index.html','/recherche-adresse.html','/chargement.html','/dashboard.html?adresse=a&code_insee=85081','/contacts.html','/maquette-3d.html','/maquette-3d/terrain.html',
  '/api/recherche?adresse=Nesmy','/api/analyse?adresse=Nesmy','/api/commune-contour?code_insee=85081','/api/contexte-foncier','/api/maquette-3d/parcelles','/api/maquette-3d/terrain','/%E0%A4%A'])assert.equal(lire(u),null,u);
});
test('Aucune page encore ouverte ne mène à une partie retirée',()=>{
 const retires=/href="\/(?:recherche-parcelles|parcelle-radar|etude-graphique|choix-etude)\.html|['"`]\/(?:recherche-parcelles|parcelle-radar|etude-graphique|choix-etude)\.html/;
 const propres=new Set(['etude-graphique.html','choix-etude.html','recherche-parcelles.html','recherche-parcelles-pilote.js','parcelle-radar.html','parcelle-radar.js']);
 const voir=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?voir(path.join(dir,f.name)):/\.(html|js)$/.test(f.name)&&!propres.has(f.name)?[path.join(dir,f.name)]:[]);
 for(const f of voir(PUBLIC))assert.doesNotMatch(fs.readFileSync(f,'utf8'),retires,f);
});
test('Le serveur écarte les parties retirées avant toute autre route',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');
 assert.ok(s.indexOf('privateAccess.allow(req,res)')<s.indexOf('retiree(url)'));assert.ok(s.indexOf('retiree(url)')<s.indexOf("'/api/recherche-fonciere'"));
});
