'use strict';
const assert=require('node:assert/strict');
const engine=require('../recherche-parcelles-online');
const {fromUrl}=require('../recherche-parcelles-annonce');
// Contrôle de lecture indépendant de l'exécution des profils de référence.
const urls=[
 'https://www.leboncoin.fr/ad/ventes_immobilieres/3325297418',
 ...['21099122','21156522','21054219'].map(id=>'https://www.ouestfrance-immo.com/immobilier/vente/maison/dompierre-sur-yon-85-85081/'+id+'.htm'),
 'https://www.orpi.com/annonce-vente-appartement-t1-nantes-44200-d8e55cd7-6da1-41ea-80e9-400ead869c5c/'
];
// Références fournies uniquement pour mesurer le rang, jamais passées au moteur.
// Ce sont les résultats Cityscoring, pas une vérité terrain certifiée.
const cases=[
 {nom:'A',code_insee:'44109',type_bien:'maison',surface_terrain:523,surface_habitable:110,energie:417,ges:132,attendu:'44109000LM0356'},
 {nom:'B',code_insee:'85081',type_bien:'maison',surface_terrain:845,surface_habitable:143,energie:123,ges:4,annee:1978,attendu:'85081000AK0116'},
 {nom:'C',code_insee:'85081',type_bien:'maison',surface_terrain:520,surface_habitable:86,energie:252,ges:8,annee:1989,attendu:'85081000AH0109'},
 {nom:'D',code_insee:'85081',type_bien:'maison',surface_terrain:476,surface_habitable:87,energie:258,ges:10,attendu:'85081000AI0046'},
 {nom:'E',code_insee:'44109',type_bien:'appartement',surface_habitable:17,energie:278,ges:10,etage:3,lots:144,attendu:'44109000TX0185'}
];
(async()=>{
 const observations=[];
 for(const [i,test] of cases.entries()){
  const {nom,attendu,...input}=test;
  try{
   const [r,a]=await Promise.all([engine.search({...input,limit:10}),fromUrl(urls[i])]);
   console.log('LECTURE',nom,JSON.stringify([a.statut,a.champs.type_bien,a.champs.surface_habitable,a.champs.surface_terrain,a.champs.energie,a.champs.ges,a.champs.pieces,a.champs.etage,a.champs.lots,a.champs.commune===undefined?null:!!a.champs.commune,a.photos?.length]));
   const rank=r.candidats.findIndex(c=>c.id===attendu);
   observations.push({cas:nom,top1:rank===0,top5:rank>=0&&rank<5,top10:rank>=0,
    rang:rank>=0?rank+1:null,score:r.candidats[0]?.score,ecart:r.candidats[0]?.ecart_m2,lots:r.candidats[0]?.lots,sources:r.sources,diagnostics:r.diagnostics_lus,liaisons:r.liaisons,
    candidats:r.total,temps_ms:r.duree_ms,parcelles_indexees:r.cadastre_importe,
    heap_mo:Math.round(process.memoryUsage().heapUsed/1048576),rss_mo:Math.round(process.memoryUsage().rss/1048576)});
  }catch(e){observations.push({cas:nom,erreur:e.message})}
 }
 const valid=observations.filter(o=>!o.erreur);
 const repeat=await engine.search({code_insee:'44109',type_bien:'appartement',surface_habitable:17,energie:278,ges:10,etage:3,lots:144,limit:10});
 console.log('RECETTE_CACHE '+JSON.stringify({ms:repeat.duree_ms,diagnostics:repeat.diagnostics_lus,liaisons:repeat.liaisons}));
 console.log('RECETTE_HYBRIDE '+JSON.stringify(observations));
 assert.ok(valid.length>=3,'Au moins trois recherches réelles doivent être exécutées');
 assert.ok(valid.some(o=>o.liaisons>0),'Aucune liaison DPE obtenue dans le moteur');
 for(const mode of ['surface','voisines']){
  const {nom,attendu,...input}=cases[2];
  const r=await engine.search({...input,mode});
  const attenduTri=mode==='surface'?'85081000AH0110':'85081000AE0300';
  console.log('TRI',mode,JSON.stringify({premier:r.candidats[0]?.id,rang:r.candidats.findIndex(c=>c.parcelles.includes(attenduTri))+1,n:r.total,ms:r.duree_ms,ecart:r.candidats[0]?.ecart_m2}));
  assert.ok(r.total>0);assert.equal(r.candidats[0].ecart_m2,0);
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
