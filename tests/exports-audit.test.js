'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function gate(){
 let open;
 const promise=new Promise(resolve=>{open=resolve});
 return {promise,open};
}

function report(selected){
 const elements=[];
 function createElement(){
  const children=[];
  const el={
   children,dataset:{},style:{},classList:{add(){},contains(){return false}},
   get lastChild(){return children.at(-1)},
   append(...nodes){children.push(...nodes)},replaceChildren(...nodes){children.splice(0,children.length,...nodes)},
   setAttribute(){},remove(){},click(){},querySelector(){return null},querySelectorAll(){return []}
  };
  elements.push(el);
  return el;
 }
 const state={loc:{code_insee:'85160',adresse:'13 rue du Stade',commune:'Nesmy'}};
 const uploads=[],alerts=[];
 const window={
  alert:msg=>alerts.push(msg),AtlasSummaryEnsure(){},
  confirm:()=>true,AtlasLoadPdfAssets:async()=>{}
 };
 const context=vm.createContext({
  window,document:{body:createElement(),createElement},
  URL,structuredClone,console,queueMicrotask,
  localStorage:{getItem:()=>JSON.stringify({selected})},
  // L'aperçu n'est volontairement jamais rendu.
  setTimeout(){return 1},clearTimeout(){},
  fetch:async(url,init)=>{
   uploads.push({url,...JSON.parse(init.body)});
   return {ok:true,headers:{get:()=>null},blob:()=>new Blob(['test'])};
  }
 });
 for(const script of ['synthese-donnees','synthese-contenu','synthese-pdf-tableaux']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../public/'+script+'.js'),'utf8'),context);
 }
 const render=()=>{
  window.AtlasSynthesePage.render(createElement(),state);
  const buttons=elements.filter(el=>el.className?.includes('sy-export-button'));
  return {word:buttons.at(-2),pdf:buttons.at(-1)};
 };
 return {window,render,state,uploads,alerts};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('Word attend les requêtes des seules rubriques cochées, même en cas de nouveau rendu',async()=>{
 const {window,render,state,uploads,alerts}=report(['social.carte']);
 const profile=gate(),social=gate(),geo=gate();
 state.prixEpciRequest=gate().promise;
 window.AtlasSummaryEnsure=async(ids,options)=>{
  if(!options.wait)return;
  await profile.promise;
  state.socialRequest=social.promise.then(()=>{
   state.socialData={statut:'disponible'};
   state.socialGeoRequest=geo.promise.then(()=>{state.socialData.geo={points:14}});
  });
 };
 window.AtlasSyntheseContenu.extract=(_group,_item,data)=>({
  classList:{contains:()=>false},
  querySelector:()=>null,querySelectorAll:selector=>selector.startsWith('h1,')?
   [{textContent:'Points '+data.socialData.geo.points,closest:()=>false}]:[]
 });
 const done=render().word.onclick();
 const redrawn=render();
 assert.equal(redrawn.pdf.disabled,true);
 await redrawn.pdf.onclick();
 profile.open();await tick();
 assert.equal(uploads.length,0);
 social.open();await tick();
 assert.equal(uploads.length,0);
 geo.open();await done;
 assert.deepEqual(alerts,[]);
 assert.equal(uploads.length,1);
 assert.equal(uploads[0].url,'/api/synthese-word');
 assert.ok(uploads[0].groups[0].parts[0].paragraphs.includes('Points 14'));
 assert.equal(redrawn.pdf.disabled,false);
});

test('PDF attend les tableaux et les salaires, sans html2canvas pour des tableaux seuls',async()=>{
 const {window,render,state,uploads,alerts}=report(['salaires.moyen']);
 const assets=gate(),salary=gate();
 let capture;
 window.AtlasLoadPdfAssets=options=>{capture=options.capture;return assets.promise};
 state.salariesRequest=salary.promise.then(()=>{state.salariesData={statut:'disponible',
  sections:{moyen:{commune:{rows:[{value:2387}]}}}}});
 const done=render().pdf.onclick();
 assets.open();await tick();
 assert.equal(uploads.length,0);
 salary.open();await done;
 assert.deepEqual(alerts,[]);
 assert.equal(capture,false);
 assert.equal(uploads[0].url,'/api/synthese-pdf');
 const row=uploads[0].groups[0].parts[0].tables[0].rows[1];
 assert.equal(row[5].replace(/\D/g,''),'2387');
});

test('Les deux formats indiquent une panne INSEE même si la source renvoie des tableaux vides',async()=>{
 const {render,state,uploads,alerts}=report(['familles.menages']);
 state.familiesData={statut:'indisponible',sections:{menages:{commune:null,epci:null}}};
 const buttons=render();
 await buttons.word.onclick();
 await buttons.pdf.onclick();
 assert.deepEqual(alerts,[]);
 assert.equal(uploads.length,2);
 for(const upload of uploads){
  const part=upload.groups[0].parts[0];
  assert.equal(part.tables.length,0);
  assert.match(part.paragraphs[0],/indisponibles/);
 }
});

test('La synthèse annule un export si l’adresse change pendant la récupération',async()=>{
 const {render,state,uploads,alerts}=report(['emploi.activite']);
 const pending=gate();
 state.employmentRequest=pending.promise;
 const done=render().word.onclick();
 await tick();
 state.loc.adresse='Autre adresse';
 pending.open();await done;
 assert.equal(uploads.length,0);
 assert.match(alerts[0],/adresse a changé/);
});

test('L’inventaire attend la liste DVF complète et utilise un instantané de la sélection',async()=>{
 const {window,render,state,uploads,alerts}=report(['prix.transactions']);
 const sales=gate();
 state.prixData={statut:'disponible',ventes_geolocalisees_partielles:true,ventes:[{id:1}]};
 window.AtlasPrixPage={ensureSales:()=>sales.promise};
 window.AtlasSyntheseContenu.extract=(_group,_item,copy)=>{
  assert.equal(copy.prixData.ventes.length,2);
  assert.equal(copy.prixData.ventes_geolocalisees_partielles,false);
  assert.equal(copy.loc.commune,'Nesmy');
  return null;
 };
 const done=render().word.onclick();
 await tick();
 assert.equal(uploads.length,0);
 state.loc.commune='Autre commune';
 sales.open([{id:1},{id:2}]);await done;
 assert.deepEqual(alerts,[]);
 assert.equal(state.prixData.ventes.length,1);
 assert.equal(uploads[0].commune,'Nesmy');
});
