'use strict';
const assert=require('node:assert/strict');
const engine=require('../recherche-parcelles-online');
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
 for(const test of cases){
  const {nom,attendu,...input}=test;
  try{
   const r=await engine.search({...input,limit:10});
   const rank=r.candidats.findIndex(c=>c.id===attendu);
   observations.push({cas:nom,top1:rank===0,top5:rank>=0&&rank<5,top10:rank>=0,
    rang:rank>=0?rank+1:null,diagnostics:r.diagnostics_lus,liaisons:r.liaisons,
    candidats:r.total,temps_ms:r.duree_ms,parcelles_indexees:r.cadastre_importe,
    avertissements:r.avertissements,heap_mo:Math.round(process.memoryUsage().heapUsed/1048576),rss_mo:Math.round(process.memoryUsage().rss/1048576)});
  }catch(e){observations.push({cas:nom,erreur:e.message})}
 }
 const valid=observations.filter(o=>!o.erreur);
 const repeat=await engine.search({code_insee:'44109',type_bien:'appartement',surface_habitable:17,energie:278,ges:10,etage:3,lots:144,limit:10});
 console.log('RECETTE_CACHE '+JSON.stringify({ms:repeat.duree_ms,diagnostics:repeat.diagnostics_lus,liaisons:repeat.liaisons}));
 console.log('RECETTE_HYBRIDE '+JSON.stringify(observations));
 assert.ok(valid.length>=3,'Au moins trois recherches réelles doivent être exécutées');
 assert.ok(valid.some(o=>o.liaisons>0),'Aucune liaison DPE obtenue dans le moteur');
 const index=await engine.index('85081');
 const edges=engine.adjacency(index);
 const r=await engine.search({code_insee:'85081',type_bien:'terrain',surface_terrain:800,mode:'voisines',limit:10});
 assert.ok(edges.length>100);assert.ok(r.total>0);
 console.log('RECETTE_VOISINES '+JSON.stringify({parcelles:index.map.size,relations:edges.length,total:r.total,ms:r.duree_ms,rss_mo:Math.round(process.memoryUsage().rss/1048576)}));
})().catch(e=>{console.error(e.message);process.exitCode=1});
