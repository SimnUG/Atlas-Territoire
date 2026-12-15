'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {creer,eligible}=require('../public/veille-fonciere');
const lien='https://www.leboncoin.fr/ad/ventes_immobilieres/123456789';
const mobile='https://m.leboncoin.fr/ventes_immobilieres/123456789.htm?partage=1';
const maison=(autres={})=>({statut:'lecture_partielle',source:'Fluximmo',
 champs:{type_bien:'maison',commune:'Nesmy',code_postal:'85310',surface_terrain:400,classe_dpe:'D',...autres}});
const jour=86400000;
function memoire(){
 const lignes=new Map();
 let t=Date.parse('2026-12-15T08:00:00Z'),fermetures=0;
 function requete(result){
  const r={result};
  queueMicrotask(()=>r.onsuccess());
  return r;
 }
 const store={
  get:id=>requete(structuredClone(lignes.get(id))),
  put:r=>lignes.set(r.id,structuredClone(r)),
  delete:id=>lignes.delete(id),
  openCursor(){
   const req={},iter=lignes.values();
   function suite(){
    const {value}=iter.next();
    req.result=value?{value,delete:()=>lignes.delete(value.id),continue:suite}:null;
    queueMicrotask(()=>req.onsuccess());
   }
   suite();return req;
  }
 };
 const indexedDB={open:()=>requete({close:()=>fermetures++,transaction:()=>{
  const tx={objectStore:()=>store};
  setImmediate(()=>tx.oncomplete());
  return tx;
 }})};
 return {db:creer({indexedDB,maintenant:()=>t}),lignes,avancer:ms=>{t+=ms},fermetures:()=>fermetures,date:()=>new Date(t).toISOString()};
}

test('Veille foncière, le seuil de 400 m² est inclus, les biens neufs et les classes A à C sont exclus',()=>{
 for(const c of [{},{classe_dpe:'f'},{classe_dpe:null},{type_bien:'terrain',classe_dpe:null},{code_postal:'44100',commune:'Nantes'}])
  assert.equal(eligible(maison(c)),true);
 for(const c of [{surface_terrain:399.99},{surface_terrain:null},{surface_terrain:Infinity},{code_postal:'56000'},
  {code_postal:''},{code_insee:'44109'},{type_bien:'appartement'},{type_bien:'parking'},{neuf:true},
  {projet_construction:true},{classe_dpe:'A'},{classe_dpe:'b'},{classe_dpe:' C '}]){
  assert.equal(eligible(maison(c)),false);
 }
 for(const titre of ['Maison neuve à Nesmy','Vente en VEFA','Maison + terrain 650 m²','Maison à construire','Programme neuf','Maison DPE B'])
  assert.equal(eligible({...maison({classe_dpe:null}),titre}),false);
 assert.equal(eligible({...maison(),titre:'Maison ancienne, toiture neuve'}),true);
 assert.equal(eligible({...maison({code_postal:null}),localite_lien:{code_insee:'85160'}}),true);
});

test('Veille foncière, même identifiant sur mobile, stockage réduit aux critères et à la source',async()=>{
 const {db,lignes,fermetures}=memoire();
 const fiche={...maison({garage:false,secteur:'Exemple personnel',vendeur:'Exemple personnel',centre:[0,0]}),
  titre:'Exemple personnel',texte:'Exemple personnel',photos:['Exemple personnel'],localite_lien:{code_insee:'85160'}};
 assert.equal(await db.noter(lien,fiche),true);
 assert.equal(lignes.size,1);
 assert.doesNotMatch(JSON.stringify([...lignes.values()]),/Exemple personnel|centre|vendeur|photos|https:/);
 const local=await db.lire(mobile);
 assert.equal(local.locale_veille,true);assert.equal(local.apprentissage,false);
 assert.equal(local.statut,'lecture_partielle');assert.equal(local.source,'Fluximmo');
 assert.equal(local.champs.garage,false);assert.equal(local.localite_lien.code_insee,'85160');
 assert.equal(await db.noter(lien,local),false);
 assert.equal(await db.lire(lien+'0'),null);
 assert.equal(await db.noter(lien,{...fiche,url:lien+'0'}),false);
 assert.equal(await db.noter('https://www.leboncoin.fr/recherche?category=9',fiche),false);
 assert.equal(await db.noter(lien.replace('.fr/','.fr.example.org/'),fiche),false);
 assert.deepEqual(await db.bilan(),{actives:1,a_verifier:0});
 assert.equal(fermetures(),4);
});

test('Veille foncière, aucune prolongation sur erreur, expiration à 24 h et purge après sept jours',async()=>{
 const {db,lignes,avancer,date}=memoire();
 const deb=date();
 await db.noter(lien,maison());
 avancer(jour-1);
 await db.noter(lien,{statut:'acces_refuse',champs:{}});
 await db.noter(lien,maison({surface_terrain:null}));
 assert.equal((await db.lire(lien)).date_index,deb);
 avancer(1);
 assert.equal(await db.lire(lien),null);
 assert.deepEqual(await db.bilan(),{actives:0,a_verifier:1});
 assert.equal(await db.noter(lien,{...maison(),date_index:deb,date:date()}),false);
 avancer(6*jour);
 assert.deepEqual(await db.bilan(),{actives:0,a_verifier:0});
 assert.equal(lignes.size,0);
});

test('Veille foncière, retrait et changement de critères bloquent les réponses antérieures',async()=>{
 const {db,lignes,avancer,date}=memoire();
 const ancien={...maison(),date:date()};
 await db.noter(lien,ancien);avancer(1000);
 await db.noter(lien,{retiree:true});
 assert.equal(await db.noter(lien,ancien),false);
 assert.equal(await db.lire(lien),null);assert.equal([...lignes.values()][0].champs,undefined);
 avancer(1000);await db.noter(lien,maison({surface_terrain:950}));
 assert.equal((await db.lire(mobile)).champs.surface_terrain,950);
 avancer(1000);await db.noter(mobile,maison({classe_dpe:'C'}));
 assert.equal(await db.lire(lien),null);
 assert.deepEqual(await db.bilan(),{actives:0,a_verifier:0});
});

test('Veille foncière, stockage local inaccessible ou bloqué sans interruption de la lecture réseau',async()=>{
 for(const open of [()=>{throw Error('Indisponible')},()=>({})]){
  const db=creer({indexedDB:{open},delai:5});
  assert.equal(await db.lire(lien),null);
  assert.equal(await db.noter(lien,maison()),false);
  assert.deepEqual(await db.bilan(),{actives:0,a_verifier:0,indisponible:true});
 }
});
