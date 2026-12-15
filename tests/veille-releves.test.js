'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {creer}=require('../foncier-veille-releves');
const {index,cle}=require('../foncier-index-annonces');
const {fromUrl}=require('../recherche-parcelles-annonce');
const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const secret=privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
const chiffrer=data=>crypto.publicEncrypt({key:publicKey,oaepHash:'sha256'},Buffer.from(JSON.stringify(data))).toString('base64');
const debut=Date.parse('2026-12-15T12:00Z');

test('Deux volumes de marché chiffrés, une seule requête, aucune donnée individuelle, repli sur panne',async()=>{
 const jours={'2026-12-15':chiffrer(['2026-12-15',200,400,300,100]),
  '2026-12-14':chiffrer(['2026-12-14',190,402,310,95]),'2026-12-16':'invalide'};
 let n=0,t=debut;
 const lire=creer({cle:secret,maintenant:()=>t,fetcher:async()=>{
  if(++n>1)throw Error('panne');
  return Response.json({jours});
 }});
 const [a,b]=await Promise.all([lire(),lire()]);
 assert.equal(n,1);assert.deepEqual(a,b);assert.equal(a.dernier.maisons44,200);
 assert.equal(a.avant.terrains85,95);assert.equal(a.ancien,false);
 t+=2*86400000;
 const c=await lire();
 assert.equal(c.ancien,true);assert.equal(c.dernier.date,'2026-12-15');assert.equal(n,2);
});
test('Un document incohérent ne devient jamais un relevé valide',async()=>{
 const jours={'2026-12-15':chiffrer(['2026-12-14',1,2,3,4]),'2026-12-14':chiffrer(['2026-12-14',1,2,-1,4])};
 assert.equal(await creer({cle:secret,maintenant:()=>debut,fetcher:async()=>Response.json({jours})})(),null);
});
test('Coller une vente éligible déjà connue consulte la base serveur sans contacter le portail',async()=>{
 const url='https://www.leboncoin.fr/ad/ventes_immobilieres/9878934571';
 const data={statut:'lecture_partielle',champs:{commune:'Nesmy',type_bien:'maison',code_postal:'85310',surface_terrain:400,classe_dpe:'D'}};
 index().ecrire(cle(url),data,Date.now()-23*3600000);
 let appels=0;
 const options={cacheRecent:true,fetcher:async()=>{appels++;return new Response(null,{status:410})}};
 const result=await fromUrl(url.replace('www.','m.')+'?utm_source=lien',options);
 assert.equal(result.veille_serveur,true);
 assert.equal(result.champs.surface_terrain,400);
 assert.equal(appels,0);
 const retrait=await fromUrl(url.replace('4571','4572'),options);
 assert.equal(retrait.retiree,true);assert.equal(appels,1);
 const vieux=url.replace('4571','4573');
 index().ecrire(cle(vieux),data,Date.now()-25*3600000);
 const ancien=await fromUrl(vieux,{cacheRecent:true,fetcher:async()=>new Response(null,{status:403})});
 assert.equal(ancien.statut,'acces_refuse');assert.equal(ancien.retiree,undefined);
});
