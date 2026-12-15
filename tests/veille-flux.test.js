'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {creer}=require('../foncier-veille-flux');
const {urlFiche}=require('../public/foncier-leboncoin');
const adresse='https://flux.exemple.fr/veille.json';
const date='2026-12-15T07:00:00Z',debut=Date.parse(date);
const maison={type_bien:'maison',commune:'Nesmy',code_postal:'85310',surface_terrain:400,classe_dpe:'D'};
const bien=(i,patch={})=>({url:urlFiche(9000000+i),champs:{...maison,...patch},date_publication:'2026-12-15'});
const document=(annonces,horodatage=date)=>Response.json({date:horodatage,complet:true,annonces});

test('Flux privé inactif par défaut, pas de lecture d’une liste, du portail ou d’un autre domaine',async()=>{
 let appels=0;
 const fetcher=async()=>{appels++};
 for(const source of ['', 'http://flux.exemple.fr/liste','https://m.leboncoin.fr/recherche','https://identifiant@flux.exemple.fr/test']){
  const flux=creer({adresse:source,fetcher});
  assert.equal(await flux.bilan(),null);
  assert.equal(await flux.rechercher(bien(1).url),null);
 }
 const flux=creer({adresse,fetcher});
 assert.equal(await flux.rechercher('https://www.leboncoin.fr/recherche'),null);
 assert.equal(await flux.rechercher('https://www.exemple.fr/ad/ventes_immobilieres/9000001'),null);
 assert.equal(appels,0);
});

test('Le flux partage un seul appel, filtre le périmètre et renvoie seulement les critères du bon numéro',async()=>{
 let appels=0,requete;
 const flux=creer({adresse,jeton:'jeton-fictif',maintenant:()=>debut,fetcher:async(u,opts)=>{
  appels++;requete={u,opts};
  return document([
   bien(1,{vendeur:'non publiable',photos:['interdit'],adresse:'secret'}),
   {...bien(2,{commune:'Nantes',code_postal:'44100',type_bien:'terrain',classe_dpe:null}),date_publication:'2026-12-14'},
   bien(3,{neuf:true}),bien(4,{classe_dpe:'C'}),bien(5,{type_bien:'appartement'}),
   bien(6,{surface_terrain:399}),bien(7,{code_postal:'56000'}),
   {url:bien(8).url,retiree:true,date_retrait:'2026-12-15'}
  ]);
 }});
 const [bilan,fiche,retiree]=await Promise.all([flux.bilan(),flux.rechercher(bien(1).url.replace('www.','m.')+'?utm_source=trace'),flux.rechercher(bien(8).url)]);
 assert.deepEqual(bilan,{date:'2026-12-15',actives:2,nouvelles:1,retirees:1,perime:false});
 assert.equal(requete.opts.headers.Authorization,'Bearer jeton-fictif');
 assert.equal(requete.u.href,adresse);assert.equal(requete.opts.redirect,'error');
 assert.equal(fiche.source,'Flux autorisé');assert.equal(fiche.apprentissage,false);
 assert.equal(fiche.statut,'lecture_partielle');assert.deepEqual(fiche.champs,maison);
 assert.equal(retiree.retiree,true);assert.equal(retiree.statut,'acces_refuse');
 assert.doesNotMatch(JSON.stringify({fiche,retiree,bilan}),/jeton|secret|non publiable|interdit|9000001/);
 for(const i of [3,4,5,6,7,9])assert.equal(await flux.rechercher(bien(i).url),null);
 assert.equal(appels,1);
});

test('Changement de date à Paris, retrait explicite uniquement, ancien bilan isolé en cas de panne',async()=>{
 let instant=debut,appels=0;
 const flux=creer({adresse,maintenant:()=>instant,fetcher:async()=>{
  ++appels;
  if(appels===1)return document([bien(1)]);
  if(appels===2)return document([bien(2)],'2026-12-15T23:01:00Z');
  throw Error('jeton-fictif');
 }});
 assert.ok(await flux.rechercher(bien(1).url));
 instant=Date.parse('2026-12-15T23:02:00Z');
 assert.equal(await flux.rechercher(bien(1).url),null);
 assert.deepEqual(await flux.bilan(),{date:'2026-12-16',actives:1,nouvelles:0,retirees:0,perime:false});
 instant+=86400000;
 assert.equal(await flux.rechercher(bien(2).url),null);
 assert.deepEqual(await flux.bilan(),{date:'2026-12-16',actives:1,nouvelles:0,retirees:0,perime:true});
 assert.equal(appels,3);
});

test('Un échec de flux ne produit aucun chiffre de marché fictif ni retrait',async()=>{
 for(const r of [new Response(null,{status:403}),Response.json({date,annonces:[]}),document([bien(3),bien(3)]),document([],'2026-12-19T07:00:00Z')]){
  const flux=creer({adresse,maintenant:()=>debut,fetcher:async()=>r});
  assert.deepEqual(await flux.bilan(),{date:null,actives:null,nouvelles:null,retirees:null,perime:true});
  assert.equal(await flux.rechercher(bien(3).url),null);
 }
});
