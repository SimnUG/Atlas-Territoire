'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {cle}=require('../foncier-index-annonces');
const {idFiche,urlFiche}=require('../public/foncier-leboncoin');
const {fromUrl}=require('../recherche-parcelles-annonce');
const {creerLecture,convertir}=require('../foncier-fluximmo');
const html=s=>new Response(s,{headers:{'Content-Type':'text/html'}});
const interdit=async()=>new Response(null,{status:403});
const fiche=(id,change={})=>({
 source:{url:urlFiche(id)},type:'CLASS_HOUSE',offer:{type:'OFFER_BUY'},isOnline:true,
 location:{city:'Nesmy',postalCode:'85310',inseeCode:'85160'},title:'Maison 5 pièces 110 m²',
 currentPrice:{value:250000},land:{surface:923},description:'Quartier du Centre. Garage, sous-sol et 3 chambres.',
 habitation:{roomCount:5,bedroomCount:3,surface:{livingSpace:110},propertyCondition:{constructionYear:1967},
  climate:{epcEnergy:'ENERGY_CLASSIFICATION_G',epcClimate:'GREENHOUSE_CLASSIFICATION_D',epcEnergyScore:420,epcClimateScore:35}},
 medias:{images:[{url:'https://img.leboncoin.fr/a.jpg'},{url:'http://127.0.0.1/'}]},
 contactInCharge:{email:'test@example.invalid'},seller:{name:'exemple privé'},...change
});
const blocked={statut:'acces_refuse',motif:'lecture_bloquee',champs:{}};
const reponse=data=>Response.json({data});
const id='9922001133',url=urlFiche(id);

test('Même numéro pour les liens Leboncoin mobiles, partagés et historiques',async()=>{
 const liens=[url+'?utm_source=mail#photos',url.replace('www.','m.'),url.replace('www.',''),
  'https://leboncoin.fr/ventes_immobilieres/'+id+'.htm','https://m.leboncoin.fr/ventes_immobilieres/'+id+'.html/'];
 for(const lien of liens){
  assert.equal(cle(lien),cle(url));
  const result=await fromUrl(lien,{fetcher:async u=>{
   assert.equal(u.href,url);
   return html('<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{ad:{
    subject:'Terrain',list_id:id,category_id:9,location:{city:'Nesmy',zipcode:'85310'},
    attributes:[{key:'square',value:'901'}]}}}})+'</script>');
  }});
  assert.equal(result.champs.commune,'Nesmy');
  assert.equal(result.champs.surface_terrain,901);
  assert.equal(result.champs.surface_habitable,undefined);
 }
});
test('Une annonce non concordante ne peut pas fournir le titre, le résumé ou la parcelle',async()=>{
 const expected='9022001133',target=urlFiche(expected);
 const fake='<title>Maison 110 m² à Nantes (44100)</title><h1>Terrain 800 m²</h1>';
 const next=ad=>'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{ad}}})+'</script>';
 for(const suffix of [next({list_id:id,category_id:9}),next({list_id:expected,category_id:10}),
   '<meta property="og:url" content="'+url+'">','<link rel="canonical" href="'+url+'">']){
  const r=await fromUrl(target,{fetcher:async()=>html(fake+suffix)});
  assert.equal(r.statut,'acces_refuse');assert.deepEqual(r.champs,{});
 }
 let calls=0;
 const r=await fromUrl(target,{fetcher:async()=>{calls++;return new Response(null,{status:302,headers:{location:url}})}});
 assert.equal(r.statut,'acces_refuse');assert.equal(calls,1);
});
test('Cinq URL seules après un refus du portail, réponses du fournisseur simulées',async()=>{
 let appels=0;
 const lire=creerLecture({cle:'test',fetcher:async(endpoint,options)=>{
  appels++;
  assert.equal(endpoint.origin+endpoint.pathname,'https://api.flux.immo/v2/protected/adverts/url');
  assert.equal(options.headers['x-api-key'],'test');assert.equal(options.redirect,'error');
  const lien=endpoint.searchParams.get('url'),num=idFiche(lien);
  assert.equal(lien,urlFiche(num));assert.equal(endpoint.href.includes('trace'),false);
  return reponse(fiche(num,{land:{surface:800+Number(num.at(-1))}}));
 }});
 for(let i=1;i<=5;i++){
  const lien=urlFiche('910000111'+i)+'?trace=non#photo';
  const r=await lire(lien,await fromUrl(lien,{fetcher:interdit}));
  assert.equal(r.statut,'lecture_partielle');assert.equal(r.apprentissage,false);
  assert.equal(r.champs.surface_terrain,800+i);assert.equal(r.champs.surface_habitable,110);
  assert.equal(r.champs.commune,'Nesmy');assert.equal(r.localite_lien.code_insee,'85160');
  assert.equal(r.champs.classe_dpe,'G');assert.equal(r.champs.classe_ges,'D');
  assert.equal(r.champs.annee,1967);assert.equal(r.champs.ges,35);assert.equal(r.champs.energie,420);
  assert.deepEqual(r.photos,['https://img.leboncoin.fr/a.jpg']);
  assert.doesNotMatch(JSON.stringify(r),/example.invalid|exemple privé|description|x-api-key/);
 }
 assert.equal(appels,5);
});
test('Sans clé, en accès direct, sur retrait, liste, lien étranger ou URL invalide, aucun appel externe',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return reponse(fiche(id))};
 const sans=creerLecture({fetcher}),avec=creerLecture({cle:'test',fetcher});
 assert.equal(await sans(url,blocked),blocked);
 for(const x of ['https://www.leboncoin.fr/recherche?category=9',url.replace('.fr/','.fr.example.org/'),
   url.replace('www.','intrus@www.'),url.replace('www.','partenaire.'),url.replace('ventes_immobilieres','locations'),
   'https://www.ouestfrance-immo.com/immobilier/vente/maison/nesmy-85-85160/12345.htm']){
  assert.equal(await avec(x,blocked),blocked);
 }
 const direct={statut:'lecture_partielle',champs:{commune:'Nesmy',surface_terrain:956}};
 assert.equal(await avec(url,direct),direct);
 const diagnostic={statut:'lecture_partielle',champs:{commune:'Nesmy',energie:381,classe_dpe:'G'}};
 assert.equal(await avec(url,diagnostic),diagnostic);
 for(const status of [404,410]){
  const expire=await fromUrl(url,{fetcher:async()=>new Response(null,{status})});
  assert.equal(await avec(url,expire),expire);
 }
 assert.equal(calls,0);
});
test('Secteur, statut, type de vente et numéro de fiche contrôlés avant la recherche',()=>{
 for(const patch of [{source:{url:urlFiche('111222333')}},{source:{}},{isOnline:false},{offer:{type:'OFFER_RENT'}},
  {location:{city:'Paris',postalCode:'75015'}},{location:{city:'Nantes',postalCode:'44100',inseeCode:'85160'}},
  {type:'CLASS_PARKING'},{land:{},habitation:{},title:'Maison'}]){
  assert.equal(convertir(fiche(id,patch),id).statut,'acces_refuse');
 }
 const terrain=convertir(fiche(id,{type:'CLASS_LAND',title:'Terrain 923 m²'}),id);
 assert.equal(terrain.champs.surface_terrain,923);assert.equal(terrain.champs.surface_habitable,undefined);
 const apt=convertir(fiche(id,{type:'CLASS_FLAT',title:'Appartement 110 m²'}),id);
 assert.equal(apt.champs.surface_terrain,undefined);assert.equal(apt.champs.surface_habitable,110);
 const insee=convertir(fiche(id,{location:{inseeCode:'85160'},habitation:{surface:{total:87}}}),id);
 assert.equal(insee.localite_lien.code_insee,'85160');assert.equal(insee.champs.surface_habitable,87);
});
test('Un logement suggéré avant la fiche dans la page ne change ni le bien ni les photos',async()=>{
 const annonce='9922001138';
 const autre={'@type':'House',url,address:{addressLocality:'Nantes'},floorSize:{value:233},image:'https://img.leboncoin.fr/autre.jpg'};
 const ad={list_id:annonce,category_id:'9',subject:'Maison 110 m²',location:{city:'Nesmy'},images:{urls:['https://img.leboncoin.fr/fiche.jpg']}};
 const resultat=await fromUrl(urlFiche(annonce),{fetcher:async()=>html(
  '<script type="application/ld+json">'+JSON.stringify(autre)+'</script>'+
  '<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{ad}}})+'</script>')});
 assert.equal(resultat.champs.commune,'Nesmy');
 assert.equal(resultat.champs.surface_habitable,110);
 assert.deepEqual(resultat.photos,ad.images.urls);
});
test('Mêmes fiches simultanées regroupées et mémoire bornée dans le temps',async()=>{
 let calls=0,t=0;
 const lire=creerLecture({cle:'test',maintenant:()=>t,fetcher:async()=>{calls++;return reponse(fiche(id))}});
 const [a,b]=await Promise.all([lire(url,blocked),lire(url+'?x=3',blocked)]);
 assert.deepEqual(a,b);assert.equal(calls,1);
 const saved=await lire(url,blocked);
 assert.equal(saved.date_index,a.date);assert.equal(calls,1);
 t+=3600001;await lire(url,blocked);assert.equal(calls,2);
 await lire(url,{statut:'acces_refuse',champs:{}});await lire(url,blocked);assert.equal(calls,3);
});
test('Indexation différée, attente respectée, puis lecture sans nouvelle saisie',async()=>{
 let appels=0,t=0;
 const lire=creerLecture({cle:'test',maintenant:()=>t,fetcher:async()=>++appels===1?
  Response.json({data:{status:'pending',website_ref:'leboncoin.fr_'+id,retry_after_s:120}},{status:202}):reponse(fiche(id))});
 assert.equal((await lire(url,blocked)).retry_after_s,120);
 t=90000;assert.equal((await lire(url,blocked)).retry_after_s,30);assert.equal(appels,1);
 t=120000;assert.equal((await lire(url,blocked)).champs.surface_terrain,923);assert.equal(appels,2);
});
test('Les erreurs de quota et les réponses illisibles ne créent pas de parcelles ou de fuite de clé',async()=>{
 for(const status of [200,401,402,403,404,422,429,500,0]){
  let count=0;
  const lire=creerLecture({cle:'secret-exemple',fetcher:async()=>{
   count++;if(!status)throw Error('secret-exemple');return new Response('secret-exemple',{status});
  }});
  const result=await lire(url,blocked);
  assert.equal(result.statut,'acces_refuse');assert.deepEqual(result.champs,{});
  assert.ok(!JSON.stringify(result).includes('secret-exemple'));
  await lire(url,blocked);assert.equal(count,1);
 }
});
