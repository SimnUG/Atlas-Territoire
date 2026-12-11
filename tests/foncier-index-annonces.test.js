'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {cle,ouvrir}=require('../foncier-index-annonces');
const liste=cle('https://www.leboncoin.fr/recherche?category=9&locations=A');
const url='https://www.leboncoin.fr/ad/ventes_immobilieres/987654321';
const rows=[{url,titre:'Maison',commune:'Nantes',prix:null,fiche:{statut:'lecture_partielle',champs:{commune:'Nantes',surface_terrain:890}}}];
test('Une liste connue alimente une fiche directe, même dans une autre session',()=>{
 const db=ouvrir(':memory:',{key:liste,rows,date:Date.now()-3600000});
 try{
  assert.equal(db.lire(cle(url)).champs.surface_terrain,890);
  assert.equal(db.lire(cle('https://leboncoin.fr/recherche?locations=A&category=9')).annonces.length,1);
  assert.equal(db.lire(cle('https://leboncoin.fr/recherche?locations=B&category=9')),null);
  db.ecrire(cle(url),null);
  assert.equal(db.lire(cle(url)),null);assert.equal(db.lire(liste).annonces.length,0);
 }finally{db.fermer()}
});
test('Une ancienne liste ne permet pas de proposer un terrain',()=>{
 const db=ouvrir(':memory:',{key:liste,rows,date:Date.now()-8*86400000});
 try{assert.equal(db.lire(liste),null);assert.equal(db.lire(cle(url)),null)}finally{db.fermer()}
});
