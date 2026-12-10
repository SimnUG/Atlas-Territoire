'use strict';
const assert=require('node:assert/strict');
const store=require('../recherche-parcelles-store');
(async()=>{
 try{
  // Surface choisie pour vérifier le comportement du moteur, sans référence
  // attendue ni utilisation d'une annonce comme vérité terrain.
  const input={code_insee:'85081',surface_m2:800,limit:10};
  const surface=await store.search({...input,mode:'surface'});
  const voisines=await store.search({...input,mode:'voisines'});
  assert.equal(surface.statut,'disponible');
  assert.ok(surface.cadastre_importe>100);
  assert.ok(surface.candidats.length>0);
  assert.ok(surface.candidats.every(c=>c.composants.length===1&&c.composants[0].geometry));
  assert.ok(voisines.total>=surface.total);
  assert.ok(voisines.exhaustif,'La recherche pilote ne doit pas atteindre un plafond interne');
  const more=surface.offset_suivant===null?null:await store.search({...input,mode:'surface',offset:surface.offset_suivant});
  if(more)assert.ok(more.candidats.every(c=>!surface.candidats.some(x=>x.id===c.id)));
  console.log('RECETTE_REELLE '+JSON.stringify({
    parcelles_importees:surface.cadastre_importe,
    recherche_individuelle:{nombre:surface.total,ms:surface.duree_ms},
    recherche_assemblages:{nombre:voisines.total,ms:voisines.duree_ms},
    pagination:more?true:null
  }));
 }finally{await store.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
