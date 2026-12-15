'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {identite}=require('../public/foncier-apprentissage');
const {interiorPoint}=require('../public/cadastre-zone');
const {cle,ouvrir,index}=require('../foncier-index-annonces');
const {fromUrl}=require('../recherche-parcelles-annonce');
const direct='https://www.seloger.com/annonce/achat/la-roche-sur-yon-85000/26746B85REYS';
const list='https://www.seloger.com/recherche/achat/maison/la-roche-sur-yon-85000';
const detail={statut:'lecture_partielle',champs:{commune:'La Roche-sur-Yon',classe_dpe:'D',surface_terrain:1328,garage:false},photos:['https://images.example.fr/maison.jpg']};

test('SeLoger conserve une seule identité de validation par référence, indépendamment de la recherche',async()=>{
 const params='?serp_view=list&search=distributionTypes%3DBuy%26estateTypes%3DHouse#ln=classified_search_results';
 const legacy='https://seloger.com/annonces/achat/maison/26746b85reys.htm/';
 const id=async link=>identite(link,'',{});
 for(const link of [direct+params,legacy]){
  assert.equal(await id(direct),await id(link));
  assert.equal(cle(direct),cle(link));
 }
 assert.notEqual(await id(direct),await id(direct.replace('REYS','YYYY')));
 assert.notEqual(await id(list+'?prix=200000'),await id(list+'?prix=350000'));
});

test('La liste complète la fiche sans effacer le DPE ni prolonger sa durée de vie',()=>{
 const db=ouvrir(':memory:'),now=Date.now();
 try{
  const row={url:direct,titre:'Maison',fiche:{champs:{classe_dpe:null,garage:true,pieces:4},photos:[]}};
  db.ecrire(cle(direct),detail,now-3600000);
  db.ecrire(cle(list),{statut:'selection_annonce',annonces:[row]},now);
  const result=db.lire(cle(direct));
  assert.deepEqual(result,db.lire(cle(list)).annonces[0].fiche);
  assert.equal(result.champs.classe_dpe,'D');
  assert.equal(result.champs.garage,false);
  assert.equal(result.champs.pieces,4);
  assert.deepEqual(result.photos,detail.photos);
  assert.equal(Date.parse(result.date_index),now-3600000);
  db.ecrire(cle(direct),null,now+1);
  db.ecrire(cle(list),{statut:'selection_annonce',annonces:[row]},now+2);
  assert.equal(db.lire(cle(direct)),null);
  assert.equal(db.lire(cle(list)).annonces.length,0);
 }finally{db.fermer()}
});

test('Une fiche récente est disponible pendant la vérification et invalidée après un retrait',async()=>{
 index().ecrire(cle(direct),detail);
 let resolve,calls=0;
 const pending=new Promise(done=>{resolve=done});
 const options={cacheRecent:true,fetcher:()=>{calls++;return pending}};
 const first=await fromUrl(direct,options),second=await fromUrl(direct+'?serp_view=list',options);
 assert.equal(first.champs.classe_dpe,'D');
 assert.deepEqual(first,second);
 assert.equal(calls,1);
 resolve(new Response(null,{status:410}));
 await new Promise(done=>setImmediate(done));
 assert.equal(index().lire(cle(direct)),null);
});

test('Le zonage importé est demandé dans la parcelle, hors enclaves et espaces concaves',()=>{
 const outer=[[0,0],[10,0],[10,10],[0,10],[0,0]],hole=[[1,1],[9,1],[9,9],[1,9],[1,1]];
 const ring=[[0,0],[10,0],[10,1],[1,1],[1,10],[0,10],[0,0]];
 const p=interiorPoint({type:'Polygon',coordinates:[outer,hole]});
 assert.ok(p.lng>0&&p.lng<10&&p.lat>0&&p.lat<10);
 assert.ok(p.lng<1||p.lng>9||p.lat<1||p.lat>9);
 const q=interiorPoint({type:'MultiPolygon',coordinates:[[ring]]});
 assert.ok(q.lng>0&&q.lng<10&&q.lat>0&&q.lat<10&&(q.lng<1||q.lat<1));
 assert.equal(interiorPoint({type:'Polygon',coordinates:[]}),null);
});

test('Une erreur GPU est réessayée au prochain clic et ne reste pas en cache six heures',async t=>{
 const cadastre=require('../cadastre-parcelle-ign'),id='85160000AC0568';
 let attempts=0;
 t.mock.method(global,'fetch',async url=>{
  if(url.pathname.endsWith('/parcelle'))return Response.json({type:'FeatureCollection',features:[
   {type:'Feature',geometry:{type:'Polygon',coordinates:[]},properties:{id:'technique',id_parcelle:id}}]});
  if(++attempts===1)return new Response(null,{status:503});
  return Response.json({type:'FeatureCollection',features:[{properties:{libelle:'UA'}}]});
 });
 const request=()=>cadastre.get('85160',-1.42,46.6);
 assert.equal((await request()).gpu.statut,'indisponible');
 const next=await request();
 assert.equal(next.parcelle.id,id);
 assert.equal(next.zonages[0].libelle,'UA');
 await request();
 assert.equal(attempts,2);
});

test('Les sauvegardes datées actualisent les fiches sans effacer les champs absents',()=>{
 const env={window:{}};
 vm.runInNewContext(fs.readFileSync('public/contacts-backup.js','utf8'),env);
 const {merge,validate}=env.window.AtlasContactsBackup;
 const c={id:'a',nom:'Martin',commune:'Nesmy',departement:'85',email:'exemple@example.fr',photo:'data:image/jpeg;base64,QQ==',updatedAt:2};
 for(const updatedAt of [undefined,1,2,Date.now()+86400000]){
  const result=merge([c],validate([{...c,nom:'Autre',updatedAt}]));
  assert.equal(result.ignored,1);
  assert.equal(result.contacts[0].nom,'Martin');
 }
 const incoming=validate([{...c,email:'',photo:'',nom:'Martin B.',updatedAt:3}]);
 const result=merge([c],incoming);
 assert.equal(result.updated,1);
 assert.equal(result.contacts[0].nom,'Martin B.');
 assert.equal(result.contacts[0].photo,c.photo);
 assert.equal(result.contacts[0].email,c.email);
 assert.equal(result.contacts[0].updatedAt,3);
 assert.equal(c.nom,'Martin');
 assert.equal(merge(result.contacts,incoming).updated,0);
});
