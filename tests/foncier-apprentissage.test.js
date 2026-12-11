'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const m=require('../public/foncier-apprentissage');
const {ouvrir}=require('../foncier-retours-store');
const a='85081000AK0116',b='85081000AK0117',c='85081000AK0118';
const cle=i=>'a-'+i.toString(16).padStart(64,'0');
let horloge=Date.now()-60000;
const event=(s,type)=>({id:randomUUID(),date:++horloge,recherche:s,type});
function vue(s,annonce,lots,complete=true,bien='maison'){
 return {...event(s,'vue'),cle:annonce,bien,commune:'85081',complete,lots};
}
const choix=(s,lot)=>({...event(s,'choix'),lot});
const fiche=(id,score,concordance=1,ecart_m2=0)=>({id,score,couverture:50,ecart_m2,preuves:[{famille:'terrain',concordance}]});
const lots=[[a,1,[0,null,null,null,null]],[b,2,[100,null,null,null,null]]];

test('Identité stable de l’annonce et saisies libres distinctes des annonces',async()=>{
 const p={code_insee:'85081',type_bien:'maison',surface_terrain:800};
 const lebon='https://www.leboncoin.fr/ad/ventes_immobilieres/3325297418';
 assert.equal(await m.identite(lebon,'',p),await m.identite(lebon+'?utm_source=mail#galerie','',p));
 assert.equal(m.sourceAnnonce('https://example.fr/?annonce=123&utm_source=x'),'example.fr?annonce=123');
 assert.notEqual(await m.identite('https://example.fr/?id=123','',p),await m.identite('https://example.fr/?id=124','',p));
 assert.match(await m.identite('','',p),/^p-/);assert.match(await m.identite('','Un descriptif de bien suffisamment long pour identifier cette annonce.',p),/^a-/);
});
test('Une recherche complète sans clic compte une fois, même vide. Un aperçu partiel et un choix orphelin sont exclus des échecs.',()=>{
 const s=randomUUID(),vide=randomUUID(),partiel=randomUUID(),v=vue(s,cle(1),lots);
 const bilan=m.bilan([v,v,vue(vide,cle(2),[]),vue(partiel,cle(3),lots,false),choix(randomUUID(),a)]);
 assert.equal(bilan.sans,2);assert.equal(bilan.partiels,1);assert.equal(bilan.confirmes,0);
 assert.deepEqual(m.politique(bilan,cle(1),'maison').vus,[a,b]);
 assert.deepEqual(m.politique(bilan,cle(3),'maison').vus,[]);
 const base=[fiche(a,60.9),fiche(c,60.5),fiche(b,54)];
 assert.deepEqual(m.classer(base,'pertinence',m.politique(bilan,cle(1),'maison')).map(x=>x.id),[c,a,b]);
 assert.deepEqual(m.classer(base,'pertinence',m.politique(bilan,cle(9),'maison')),base);
});
test('Le dernier choix explicite prime, indépendamment de la livraison. Une nouvelle recherche seule conserve la validation.',()=>{
 const s=randomUUID(),suiv=randomUUID(),v=vue(s,cle(1),lots),okA=choix(s,a),okB=choix(s,b);
 const journal=[okB,vue(suiv,cle(1),lots),okA,v,okB];
 let bilan=m.bilan(journal);
 assert.equal(bilan.confirmes,1);assert.equal(bilan.sans,1);assert.equal(m.politique(bilan,cle(1),'maison').confirme,b);
 bilan=m.bilan([choix(suiv,null),...journal]);assert.equal(m.politique(bilan,cle(1),'maison').confirme,null);
});
test('Le classement agit avant la pagination et préserve le tri de surface et le cache de base.',()=>{
 const base=Array.from({length:24},(_,i)=>fiche('85081000AK'+String(100+i).padStart(4,'0'),66-i,1,i));
 const id=base[22].id,policy={confirme:id,poids:[],vus:[]},ordre=m.classer(base,'pertinence',policy);
 assert.equal(ordre.slice(0,10)[0].id,id);assert.equal(new Set(ordre.map(x=>x.id)).size,24);assert.equal(base[22].deja_confirme,undefined);
 for(const mode of ['surface','voisines'])assert.equal(m.classer(base,mode,policy)[0].id,base[0].id);
 assert.equal(m.classer(base,'pertinence',{confirme:'x',vus:'bogus'}),base);
});
test('Cinq annonces différentes changent l’ordre d’une sixième du même type. Rejouer une annonce et les critères absents ne créent pas de signal.',()=>{
 const journal=[];
 for(let i=0;i<8;i++){const s=randomUUID();journal.push(vue(s,cle(1),lots),choix(s,b))}
 const base=[fiche(a,60.4,0),fiche(b,60,1)];
 const policy=(type='maison')=>m.politique(m.bilan(journal),cle(20),type);
 assert.ok(policy().poids.every(x=>x===0));
 for(let k=2;k<=5;k++){const s=randomUUID();journal.push(vue(s,cle(k),lots),choix(s,b))}
 assert.ok(policy().poids[0]>0);assert.ok(policy().poids.slice(1).every(x=>x===0));assert.ok(policy('terrain').poids.every(x=>x===0));
 assert.equal(m.classer(base,'pertinence',policy())[0].id,b);assert.deepEqual(m.indices({preuves:[]}),[null,null,null,null,null]);
});
test('Journal validé, paginé et idempotent après redémarrage. Un nouveau stockage reprend l’échange depuis zéro.',()=>{
 const dossier=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-retours-')),fichier=path.join(dossier,'retours.db');
 let store=ouvrir(fichier);
 try{
  const ev=Array.from({length:14},(_,i)=>vue(randomUUID(),cle(i),lots));
  const req=(evenements,base=null,apres=0)=>store.echanger({base,apres,evenements});
  const first=req(ev.slice(0,12));assert.equal(first.evenements.length,12);
  assert.throws(()=>req([ev[12],{...ev[13],lots:[[a,1,['x']]]}]),/invalide/);
  const rest=req([ev[12],ev[12],{...ev[13],texte:'champ à exclure'}],first.base,first.apres);
  assert.equal(rest.evenements.length,2);assert.equal(rest.evenements[1].texte,undefined);
  assert.deepEqual(req([ev[12]],rest.base,rest.apres).evenements,[]);
  store.fermer();store=ouvrir(fichier);
  const page=req([],null,1000);assert.equal(page.base,first.base);assert.equal(page.suite,true);
  assert.equal(req([],page.base,page.apres).evenements.length,2);
  store.fermer();store=ouvrir(':memory:');
  const neuf=req(ev.slice(0,2),first.base,rest.apres);assert.notEqual(neuf.base,first.base);assert.equal(neuf.evenements.length,2);
 }finally{store.fermer();fs.rmSync(dossier,{recursive:true,force:true})}
});
