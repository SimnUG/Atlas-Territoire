'use strict';
/* Road book 2, étape 6 : « Mes maquettes », plusieurs maquettes gardées et leur fichier de sauvegarde. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const B=require('../public/maquette-3d/bibliotheque'),P=require('../public/maquette-3d/projet'),R=require('../public/maquette-3d/terrain-reel');

/* Stockage du navigateur imité en mémoire. place : nombre de caractères au plus, comme un vrai navigateur. */
const memoire=(place=Infinity)=>{
 const m=new Map();
 return{m,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},
  setItem(k,v){v=String(v);let n=k.length+v.length;for(const [a,b] of m)if(a!==k)n+=a.length+b.length;if(n>place)throw Error('QuotaExceededError');m.set(k,v)}};
};
/* Une horloge qui avance d'une minute à chaque lecture. */
const horloge=()=>{let t=Date.UTC(2026,11,22,9);return()=>new Date(t+=60000)};
const NAPOLEON={texte:'10 Place Napoléon 85000 La Roche-sur-Yon',commune:'La Roche-sur-Yon',code_insee:'85191',code_postal:'85000',type:'housenumber',longitude:-1.4258,latitude:46.6701};
const A='85191000AM0001',C='85191000AM0002',D='85191000AM0003';
const carre=(i,j=0)=>{const x=-1.4258+i*.00026,y=46.6701+j*.00018;return{type:'Polygon',coordinates:[[[x,y],[x+.00026,y],[x+.00026,y+.00018],[x,y+.00018],[x,y]]]}};
const terrain=(ids,voisines=[])=>R.preparer({code_insee:'85191',commune:'La Roche-sur-Yon',parcelles:ids.map((id,i)=>({id,surface_m2:400,geometry:carre(i)})),voisines:voisines.map((id,i)=>({id,surface_m2:400,geometry:carre(i,1)})),cadastre:{date:'2026-09-01'},emprise:[0,0,1,1]});
const ouvrir=(s,maintenant=horloge())=>P.creer({stockage:()=>s,maintenant});
const noms=p=>p.biblio.toutes().map(B.nom);

test('Plusieurs terrains : ouvrir le second garde le premier, avec son dessin',()=>{
 const s=memoire(),p=ouvrir(s);
 p.ouvrirTerrain(terrain([A,C]),{adresse:NAPOLEON});p.poser('barre');const un=p.etat.fiche.id,dessin=JSON.stringify(p.etat.S);
 p.ouvrirTerrain(terrain([D]));const deux=p.etat.fiche.id;
 assert.notEqual(un,deux);assert.equal(p.bats().length,0);assert.deepEqual(p.etat.hist,[],'« Annuler » ne mélange pas deux maquettes');
 p.poser('plot');p.poser('plot');
 assert.deepEqual(noms(p),['La Roche-sur-Yon, parcelle AM 3',NAPOLEON.texte],'la plus récente d’abord');
 const q=ouvrir(s);assert.equal(q.reprendre(un),true);assert.equal(JSON.stringify(q.etat.S),dessin);assert.equal(q.etat.fiche.adresse.texte,NAPOLEON.texte);assert.equal(q.site().parcelles.length,2);
 assert.equal(q.reprendre(deux),true);assert.equal(q.bats().length,2);
 // Sans précision, c'est la dernière ouverte qui revient.
 const r=ouvrir(s);r.reprendre(un);const t=ouvrir(s);t.reprendre();assert.equal(t.etat.fiche.id,un);
 assert.equal(t.reprendre('inconnue'),false);assert.equal(t.etat.fiche.id,un);
});
test('Terrain ouvert sans rien dessiner, puis corrigé : il change sur place, sans maquette vide en trop',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(terrain([A]),{adresse:NAPOLEON});
 const id=p.etat.fiche.id;assert.equal(B.vierge(p.biblio.lire(id)),true);
 p.ouvrirTerrain(terrain([A,C]),{adresse:NAPOLEON,surPlace:true});
 assert.equal(p.etat.fiche.id,id);assert.equal(p.biblio.toutes().length,1);assert.deepEqual(p.parcelles().sort(),[A,C]);
 p.poser('maison');assert.equal(B.vierge(p.biblio.lire(id)),false);
 p.annuler();p.biblio.renommer(id,'À revoir');assert.equal(B.vierge(p.biblio.lire(id)),false,'nommée : elle compte');
});
test('Périmètre : reconnu quel que soit l’ordre, et suivi quand une parcelle est ajoutée dans la maquette',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(terrain([C,A],[D]),{adresse:NAPOLEON});
 assert.equal(B.perimetre(B.parcelles(p.etat.S)),B.perimetre([A,C]));
 p.basculerParcelle(2);assert.equal(B.perimetre(p.parcelles()),B.perimetre([A,C,D]));
 p.situer({...NAPOLEON,texte:'12 Place Napoléon'});assert.equal(B.nom(p.biblio.lire(p.etat.fiche.id)),'12 Place Napoléon');
});
test('Variantes : copie indépendante, numéro suivant, terrains regroupés dans la liste',()=>{
 const s=memoire(),h=horloge(),p=ouvrir(s,h);p.ouvrirTerrain(terrain([A,C]),{adresse:NAPOLEON});p.poser('barre');
 const un=p.etat.fiche.id;assert.equal(p.variante(),true);const deux=p.etat.fiche.id;
 assert.notEqual(un,deux);assert.equal(p.etat.fiche.nom,NAPOLEON.texte+', variante 2');p.poser('plot');
 assert.equal(p.biblio.lire(un).S.objs.filter(o=>o.kind==='bat').length,1,'l’original ne bouge pas');assert.equal(p.biblio.lire(deux).S.objs.filter(o=>o.kind==='bat').length,2);
 const q=ouvrir(s,h);q.reprendre(deux);assert.equal(q.site().perdu,undefined,'les parcelles suivent la copie');
 q.variante();assert.equal(q.etat.fiche.nom,NAPOLEON.texte+', variante 3','pas « variante 2, variante 2 »');
 q.ouvrirTerrain(terrain([D]));q.reprendre(un);q.poser('maison');
 assert.deepEqual(noms(q),[NAPOLEON.texte,NAPOLEON.texte+', variante 3',NAPOLEON.texte+', variante 2','La Roche-sur-Yon, parcelle AM 3']);
});
test('Renommer et supprimer : une seule maquette est touchée',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(terrain([A]),{adresse:NAPOLEON});const un=p.etat.fiche.id,date=p.biblio.lire(un).modifie;p.ouvrirTerrain(terrain([D]));const deux=p.etat.fiche.id;
 p.biblio.renommer(un,'  Faisabilité mairie  ');assert.equal(B.nom(p.biblio.lire(un)),'Faisabilité mairie');assert.equal(p.biblio.lire(un).modifie,date);
 p.biblio.renommer(un,'');assert.equal(B.nom(p.biblio.lire(un)),NAPOLEON.texte,'un nom vide rend l’adresse');
 p.biblio.supprimer(un);assert.equal(p.biblio.lire(un),null);assert.equal(p.biblio.terrain(un),null);assert.ok(p.biblio.lire(deux));assert.equal(p.biblio.toutes().length,1);
});
test('Deux onglets : la même maquette suit l’autre onglet, une maquette supprimée est signalée',()=>{
 const s=memoire(),h=horloge(),p=ouvrir(s,h);p.ouvrirTerrain(terrain([A]));p.poser('plot');
 const q=ouvrir(s,h);q.reprendre(p.etat.fiche.id);q.poser('maison');q.biblio.renommer(q.etat.fiche.id,'Projet B');
 assert.equal(p.synchroniser(),true);assert.equal(p.bats().length,2);assert.equal(p.etat.fiche.nom,'Projet B');p.annuler();assert.equal(p.bats().length,1);
 p.poser('barre');assert.equal(p.biblio.lire(p.etat.fiche.id).nom,'Projet B','le nouveau nom n’est pas écrasé');
 q.biblio.supprimer(p.etat.fiche.id);assert.equal(p.synchroniser(),false);assert.equal(p.bats().length,2,'le dessin reste à l’écran');
});
test('Ancienne maquette unique : reprise avec son terrain et son adresse, sans inventer de date',()=>{
 const s=memoire(),t={...terrain([A,C]),adresse:NAPOLEON},m=ouvrir(memoire());m.ouvrirTerrain(terrain([A,C]));m.poser('barre');
 s.setItem('atlas-maquette-3d-v1',JSON.stringify({S:m.etat.S,nid:m.etat.nid}));s.setItem('atlas-maquette-3d-terrain-v1',JSON.stringify(t));
 const p=ouvrir(s);assert.equal(p.reprendre(),true);
 assert.deepEqual(p.etat.S,m.etat.S);assert.equal(p.etat.nid,m.etat.nid);assert.equal(p.site().perdu,undefined);assert.equal(p.etat.fiche.adresse.texte,NAPOLEON.texte);assert.deepEqual(p.etat.fiche.centre,t.centre);
 assert.equal(p.etat.fiche.modifie,null);assert.equal(s.getItem('atlas-maquette-3d-v1'),null);
 const q=ouvrir(s);assert.equal(q.biblio.toutes().length,1,'reprise une seule fois');
 // Navigateur plein : l'ancienne maquette reste à sa place, rien n'est perdu.
 const plein=memoire(JSON.stringify(m.etat.S).length+200);plein.setItem('atlas-maquette-3d-v1',JSON.stringify({S:m.etat.S,nid:m.etat.nid}));
 ouvrir(plein);assert.ok(plein.getItem('atlas-maquette-3d-v1'));
});
test('Navigateur plein : les parcelles voisines les plus anciennes sont retirées, jamais un dessin',()=>{
 const s=memoire(22000),h=horloge(),p=ouvrir(s,h),voisines=Array.from({length:30},(_,i)=>'85191000AB'+String(i+1).padStart(4,'0')),ids=[];
 for(let i=0;i<8;i++){p.ouvrirTerrain(terrain(['85191000AM'+String(i+10).padStart(4,'0')],voisines));p.poser('plot');assert.equal(p.etat.refus,false,'maquette '+i);ids.push(p.etat.fiche.id)}
 assert.equal(p.biblio.toutes().length,8);for(const id of ids)assert.equal(p.biblio.lire(id).S.objs.filter(o=>o.kind==='bat').length,1);
 assert.equal(p.biblio.terrain(ids[0]),null);assert.ok(p.biblio.terrain(ids[7]),'la maquette en cours garde ses voisines');
 // Vraiment plus de place : c'est dit, et la maquette reste utilisable à l'écran.
 const r=ouvrir(memoire(300));r.ouvrirTerrain(terrain([A]));assert.equal(r.etat.refus,true);r.poser('plot');assert.equal(r.bats().length,1);assert.equal(r.variante(),false);
 const interdit=P.creer({stockage:()=>{throw Error('refusé')}});interdit.ouvrirTerrain(terrain([A]));assert.equal(interdit.etat.refus,true);assert.deepEqual(interdit.biblio.toutes(),[]);
});
test('Exemple : ouvert à part depuis un vrai terrain, et une seule fois dans la liste tant qu’il est intact',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(terrain([A]));const id=p.etat.fiche.id;
 p.exemple();const ex=p.etat.fiche.id;p.reprendre(id);p.exemple();assert.equal(p.etat.fiche.id,ex);assert.equal(p.biblio.toutes().length,2);
 p.poser('plot');p.reprendre(id);p.exemple();assert.notEqual(p.etat.fiche.id,ex,'un exemple modifié est gardé');assert.equal(p.bats().length,1);
});

/* ---------- fichier ---------- */
test('Fichier : tout est retrouvé dans un autre navigateur, et deux fois le même fichier n’ajoute rien',()=>{
 const p=ouvrir(memoire());p.ouvrirTerrain(terrain([A,C],[D]),{adresse:NAPOLEON});p.poser('barre');p.regler('toit','attique');p.poser('maison');p.planter([3,4]);p.etat.S.mes.push({a:[0,0,0],b:[5,2,8.6]});p.valider();p.basculerParcelle(2);p.variante();p.poser('u');
 p.exemple();p.poser('plot');
 const texte=B.exporter(p.biblio.toutes()),q=ouvrir(memoire()),r=q.biblio.importer(texte);
 assert.deepEqual([r.ajoutees.length,r.deja,r.abimees,r.pleines],[3,0,0,0]);assert.deepEqual(noms(q),noms(p));
 for(const f of p.biblio.toutes()){const g=q.biblio.lire(f.id);assert.deepEqual(g.S.objs,f.S.objs);assert.deepEqual(g.S.mes,f.S.mes);assert.deepEqual(g.adresse,f.adresse);assert.deepEqual(g.centre,f.centre);assert.equal(g.modifie,f.modifie)}
 const encore=q.biblio.importer(texte);assert.deepEqual([encore.ajoutees.length,encore.deja],[0,3]);
 // Les parcelles voisines ne sont pas dans le fichier : elles sont relues au cadastre, au même endroit.
 q.reprendre(p.biblio.toutes().find(f=>f.S.site).id);assert.equal(q.site().perdu,true);q.remettreTerrain(terrain([A,C],[D]));assert.equal(q.etat.S.parc.length,3);
});
test('Fichier : une version plus ancienne s’ajoute à côté, sans remplacer celle du navigateur',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(terrain([A]),{adresse:NAPOLEON});p.poser('plot');const f=B.exporter([p.complete()]);p.poser('barre');
 const r=p.biblio.importer(f);assert.equal(r.ajoutees.length,1);assert.equal(p.biblio.lire(p.etat.fiche.id).S.objs.length,3);
 assert.ok(noms(p).includes(NAPOLEON.texte+', reprise du fichier'));assert.equal(p.biblio.importer(f).deja,1);
});
test('Fichier : étranger, abîmé ou piégé, il est refusé sans rien casser',()=>{
 const p=ouvrir(memoire());p.ouvrirTerrain(terrain([A]));p.poser('plot');const bon=JSON.parse(B.exporter([p.complete()]));
 for(const t of ['','{}','[]','null','bonjour','{"format":"autre","maquettes":[]}'])assert.throws(()=>p.biblio.importer(t),/pas une sauvegarde/);
 assert.throws(()=>p.biblio.importer(JSON.stringify({...bon,version:2})),/autre version/);
 const abimer=f=>{const d=structuredClone(bon);d.maquettes[0].id='autre00000';f(d.maquettes[0]);return p.biblio.importer(JSON.stringify(d))};
 for(const f of [m=>{delete m.S},m=>{m.S.objs[1].pts=[[0,0]]},m=>{m.S.objs[1].pts[0][0]='1'},m=>{m.S.objs[1].pts[0][0]=null},m=>{m.S.objs[1].kind='constructor'},m=>{m.S.objs[1].n=1e9},m=>{m.S.objs[1].toit='<b>'},m=>{m.S.site='85191:<script>'},m=>{m.S.objs[1].id=m.S.objs[0].id},m=>{m.S.objs[0].de=['x']},m=>{m.S.mes=[{a:1}]}])
  assert.equal(abimer(f).abimees,1,String(f));
 assert.equal(p.biblio.toutes().length,1);
 // Champs inconnus écartés, adresse incohérente oubliée, identifiant étrange remplacé.
 const r=abimer(m=>{m.id='../x';m.S.objs[1].piege='x';m.adresse={texte:'Ici',longitude:'a',latitude:1};m.nom='N'.repeat(500)}).ajoutees[0];
 assert.match(r.id,/^[a-z0-9]{8,24}$/);assert.equal(r.S.objs[1].piege,undefined);assert.equal(r.adresse,null);assert.equal(r.nom.length,120);
});
test('Fichier : nom lisible, daté, sans caractère gênant',()=>{
 const p=ouvrir(memoire());p.ouvrirTerrain(terrain([A]),{adresse:NAPOLEON});const jour=new Date(2026,11,2,12);
 assert.equal(B.fichier([p.complete()],jour),'maquette-10-place-napoleon-85000-la-roche-sur-yon-2026-12-02.json');assert.equal(B.fichier([p.complete(),p.complete()],jour),'mes-maquettes-2026-12-02.json');
});
test('Écran : la liste est sur la page protégée, et plus aucune question ne propose de remplacer une maquette',()=>{
 const page=fs.readFileSync('public/maquette-3d/terrain.html','utf8'),code=fs.readFileSync('public/maquette-3d/page.js','utf8');
 assert.match(page,/id="listeMaquettes"/);for(const m of page.matchAll(/<script src="\/maquette-3d\/([\w-]+\.js)"/g))assert.ok(fs.existsSync('public/maquette-3d/'+m[1]),m[1]);
 assert.doesNotMatch(page,/Garder l’ancienne/);assert.doesNotMatch(code,/confirm\(/);
 const auth=require('../site-auth');let vu=0;const avant=process.env.ATLAS_PUBLIC_ACCESS;process.env.ATLAS_PUBLIC_ACCESS='true';
 for(const url of ['/maquette-3d/mes-maquettes.js','/maquette-3d/bibliotheque.js'])if(!auth.allow({url,method:'GET',headers:{}},{writeHead(){},setHeader(){},end(){}}))vu++;
 if(avant===undefined)delete process.env.ATLAS_PUBLIC_ACCESS;else process.env.ATLAS_PUBLIC_ACCESS=avant;assert.equal(vu,2);
});
