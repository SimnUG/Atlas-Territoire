'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {fromUrl,safeUrl}=require('../recherche-parcelles-annonce');
const {publicAddress}=require('../foncier-lien-public');
const html=content=>new Response(content,{headers:{'Content-Type':'text/html; charset=utf-8'}});
const json=content=>new Response(JSON.stringify(content),{headers:{'Content-Type':'application/json'}});
const bienici='https://www.bienici.com/annonce/vente/nantes/maison/5pieces/agence-42';
const shell=()=>html('<html><title>Bien’ici</title><body>Activez JavaScript.</body></html>');

test('Leboncoin lit les caractéristiques de la fiche sélectionnée',async()=>{
 const ad={list_id:12345678,subject:'Maison 5 pièces 110 m²',location:{city:'Nantes',zipcode:'44100'},
  attributes:[['square','110'],['land_plot_surface','523'],['rooms','5'],['energy_rate','g']].map(([key,value])=>({key,value}))};
 const response=await fromUrl('https://www.leboncoin.fr/ad/ventes_immobilieres/12345678',{fetcher:async()=>html('<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{ad}}})+'</script>')});
 assert.equal(response.champs.commune,'Nantes');assert.equal(response.champs.surface_terrain,523);assert.equal(response.champs.classe_dpe,'G');
});
test('Bien’ici lit sa fiche publique après le chargement de la page JavaScript',async()=>{
 const calls=[];
 const r=await fromUrl(bienici,{fetcher:async url=>{
  calls.push(url.href);
  if(calls.length===1)return shell();
  return json({id:'agence-42',status:{onTheMarket:true},propertyType:'house',city:'Nantes',postalCode:'44300',
   surfaceArea:99.89,landSurfaceArea:171,roomsQuantity:5,energyClassification:'d'});
 }});
 assert.deepEqual(calls,[bienici,'https://www.bienici.com/realEstateAd.json?id=agence-42']);
 assert.equal(r.champs.surface_terrain,171);assert.equal(r.champs.surface_habitable,99.89);
 assert.equal(r.champs.code_postal,'44300');assert.equal(r.champs.classe_dpe,'D');
});
test('Bien’ici ignore les annonces retirées et les fiches qui ne correspondent pas au lien',async()=>{
 for(const data of [{id:'autre-42'},{id:'agence-42',status:{closedByUser:true}}]){
  const r=await fromUrl(bienici,{fetcher:async url=>url.href===bienici?shell():json({...data,city:'Nantes',landSurfaceArea:800})});
  assert.equal(r.statut,'lecture_indisponible');assert.equal(r.champs.surface_terrain,undefined);
 }
});
test('Une demande de connexion ou de vérification conduit au texte, sans requête secondaire',async()=>{
 for(const reply of [()=>new Response(null,{status:403}),()=>html('<title>Access denied</title>')]){
  let count=0;
  const r=await fromUrl(bienici,{fetcher:async()=>{count++;return reply()}});
  assert.equal(count,1);assert.equal(r.statut,'lecture_indisponible');assert.deepEqual(r.champs,{});
  assert.equal(r.localite_lien.commune,'nantes');
 }
});
test('SeLoger utilise le quartier et le code postal affichés avec le bien',async()=>{
 const r=await fromUrl('https://www.seloger.com/annonce/achat/nantes-44000/ref-123',{fetcher:async()=>html('<title>Maison 5 pièces 100 m² à Nantes</title><h1>Maison de 100 m²</h1><div data-testid="cdp-location-address"><div><span>Vieux Doulon, Nantes (44300)</span></div></div><p>Terrain de 412 m².</p>')});
 assert.equal(r.champs.commune,'Nantes');assert.equal(r.champs.code_postal,'44300');
 assert.equal(r.champs.secteur,'Vieux Doulon');assert.equal(r.champs.surface_terrain,412);
});
test('Une agence indépendante et les liens de partage gardent la référence du bien',async()=>{
 const link='https://partage.agence-exemple.fr/bien/7';
 const target='https://agence-exemple.fr/fiche?id=37';
 const calls=[];
 const r=await fromUrl(link,{fetcher:async url=>{
  calls.push(url.href);
  if(calls.length===1)return new Response(null,{status:302,headers:{location:target+'&utm_source=partage#photos'}});
  const schema={'@graph':[{'@type':'Organization',address:{addressLocality:'Nantes'}},{'@type':'RealEstateListing',about:{'@type':'House',name:'Maison 120 m²',description:'Terrain de 720 m².',address:{addressLocality:'Nesmy',postalCode:'85310'},floorSize:{value:120}}}]};
  return html('<script type="application/ld+json">'+JSON.stringify(schema)+'</script>');
 }});
 assert.deepEqual(calls,[link,target]);assert.equal(r.champs.commune,'Nesmy');assert.equal(r.champs.surface_terrain,720);
 assert.equal(r.champs.surface_habitable,120);
});
test('Les listes et les biens vendus restent sans parcelle proposée',async()=>{
 for(const title of ['VENDU/LOUE | Maison 120 m², Nantes','Terrains à vendre Nort Sur Erdre : annonces immobilieres']){
  const r=await fromUrl('https://agence-exemple.fr/fiche/37',{fetcher:async()=>html('<title>'+title+'</title><h1>Maison 120 m²</h1><p>Terrain 350 m²</p>')});
  assert.equal(r.statut,'lecture_indisponible');assert.deepEqual(r.champs,{});
 }
});
test('Le lecteur accepte les domaines publics et vérifie les adresses de destination',()=>{
 assert.equal(safeUrl('https://agence-exemple.fr/?id=37&utm_campaign=test').search,'?id=37');
 assert.equal(publicAddress('1.1.1.1'),true);
 for(const local of ['127.0.0.1','::1','192.168.10.1','fe80::1','::ffff:127.0.0.1'])assert.equal(publicAddress(local),false);
});
test('La galerie Ouest-France sélectionne les photos du bien, même avec un logo de partage',async()=>{
 const listing='https://www.ouestfrance-immo.com/immobilier/vente/maison/nesmy-85-85160/12345.htm';
 const image='https://www.ouestfrance-immo.com/photo-vente-maison-nesmy/207/maison-nesmy-12345_1_100_rcrop_650-487_.jpg';
 const other=image.replace('12345_1','67890_1');
 const source='<meta property="og:image" content="https://www.ouestfrance-immo.com/img/og.ouestfrance-immo.jpg">'+
  '<link rel="preload" as="image" href="'+image+'"><h1>Maison 110 m² à Nesmy (85310)</h1><img src="'+other+'">';
 const result=await fromUrl(listing,{fetcher:async()=>html(source)});
 assert.deepEqual(result.photos,[image]);
});
test('SeLoger conserve les critères de chaque carte et ignore les suggestions',async()=>{
 const direct='https://www.seloger.com/annonce/achat/la-roche-sur-yon-85000/26746B85REYS';
 const list='https://www.seloger.com/recherche/achat/maison/la-roche-sur-yon-85000';
 const card='<div data-testid="serp-core-classified-card-testid"><a href="'+direct+'" title="Maison à vendre - La Roche-sur-Yon - 209 900 € - 4 pièces, 91,5 m², 1 328 m² de terrain" data-testid="card-mfe-covering-link-testid"></a><span data-testid="cardmfe-description-box-address">Ville d’Ornay, La Roche-sur-Yon (85000)</span></div>';
 const r=await fromUrl(list,{fetcher:async()=>html(card+card.replace('serp-core-classified','serp-core-suggestion').replace('26746B85REYS','26746B85ZZZZ'))});
 assert.equal(r.annonces.length,1);
 const fiche=await fromUrl(direct+'?serp_view=list#position',{fetcher:async()=>new Response(null,{status:403})});
 assert.equal(fiche.champs.surface_terrain,1328);assert.equal(fiche.champs.surface_habitable,91.5);assert.equal(fiche.champs.secteur,'Ville d’Ornay');
 const miss=await fromUrl(direct.replace('26746B85REYS','26746B85XXXX'),{fetcher:async()=>new Response(null,{status:403})});
 assert.equal(miss.statut,'acces_refuse');assert.doesNotMatch(miss.message,/texte|Leboncoin/i);
});
