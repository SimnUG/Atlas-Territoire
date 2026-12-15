'use strict';
// Parcours sur serveur de test local, sans appels aux portails ni au site public.
// Playwright est une dépendance facultative réservée à cette recette.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const app=require('../dashboard-assets');
const {createServer}=require('node:http');
const {once}=require('node:events');
const queries=[],errors=[],exportsMade=[];
const ready=fs.existsSync('data/cache-dvf/indicateurs.json');
const dvf=require('../prix-dvf');
const rent=require('../rental-data');
const cities={'85160':'Nesmy','85191':'La Roche-sur-Yon','44109':'Nantes','44184':'Saint-Nazaire'};
const demo={commune:{denominator:1000,year:2023,rows:[{value:570,share:57},{value:340,share:34},{value:90,share:9}]}};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  const p=url.pathname;
  if(app.serve(req,res,url))return;
  if(p.startsWith('/vendor/leaflet/')){
   const file=path.basename(p);
   if(file==='leaflet.js'||file==='leaflet.css'){
    res.setHeader('content-type',file.endsWith('.js')?'application/javascript':'text/css');
    return res.end(fs.readFileSync(require.resolve('leaflet/dist/'+file)));
   }
  }
  if(!p.startsWith('/api/')){res.writeHead(404);res.end();return}
  queries.push(p+url.search);
  const code=url.searchParams.get('code_insee'),commune=cities[code];
  if(req.method==='POST'){
   const generator={'/api/synthese-pdf':'synthese-pdf','/api/synthese-word':'synthese-word','/api/note-synthese':'note-synthese-pdf'}[p];
   if(!generator)throw Error('Export inattendu');
   const chunks=[];for await(const data of req)chunks.push(data);
   const payload=JSON.parse(Buffer.concat(chunks).toString());
   const binary=await require('../'+generator).generate(payload,[]);
   const doc=generator==='synthese-word';
   assert.equal(binary.subarray(0,doc?2:4).toString(),doc?'PK':'%PDF');
   assert(binary.length>1000);
   if(generator!=='note-synthese-pdf')assert(JSON.stringify(payload).includes('570'),'La valeur tardive manque dans '+generator);
   exportsMade.push([generator,binary.length]);
   res.setHeader('content-type',doc?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/pdf');
   return res.end(binary);
  }
  let value={statut:'indisponible'};
  if(p==='/api/analyse')value={localisation:{code_insee:code,commune,adresse:url.searchParams.get('adresse'),latitude:46.5,longitude:-1.4}};
  if(p==='/api/profil-administratif')value={commune:{code,nom:commune},epci:{code:'248500589',nom:'Territoire de test'}};
  if(p==='/api/indicateurs')value={categories:{},indicateurs:[],vue:url.searchParams.get('vue')};
  if(ready&&code==='85160'){
   if(p==='/api/loyers')value=await rent.rent({code,historique:true});
   if(p==='/api/loyers-epci')value=await require('../loyers-epci').compare(code,true);
   if(p==='/api/loyers-rendement')value=await require('../loyers-rendement').rendement(code);
   if(p==='/api/prix-dvf'&&url.searchParams.get('vue')==='statistiques')value=await dvf.commune(code,url.searchParams);
   if(p==='/api/prix-dvf-epci')value=await dvf.epci(code);
  }
  if(p==='/api/familles-insee'){
   await new Promise(resolve=>setTimeout(resolve,650));
   value={statut:'disponible',code_insee:code,sections:{menages:demo,familles:demo,enfants:demo}};
  }
  if(p==='/api/focus-commune')value=require('../focus-commune').get(code);
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));
 }catch(e){errors.push(e.stack);console.error(e);res.writeHead(500);res.end()}
});
async function check(){
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true});
 try{
  const page=await browser.newPage({acceptDownloads:true});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
  page.on('dialog',async d=>{console.log('Dialogue',d.message());if(d.type()==='alert')errors.push(d.message());await d.accept()});
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,220))});
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  const tab=async id=>{
   await page.locator('#nav [data-id="'+id+'"]').click();
   await page.waitForFunction(k=>window.AtlasAssets?.ready(k),id);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  };
  for(const [code,commune] of Object.entries(cities)){
   const address=code==='85160'?'13 rue du Stade à Nesmy':commune;
   const path=base+'/dashboard.html?'+new URLSearchParams({adresse:address,code_insee:code});
   let savedId;
   const metrics={ouverture:[],historique:[]};
   for(const name of Object.keys(metrics)){
    for(let i=0;i<10;i++){
     if(name==='historique')assert(savedId);
     const requests=queries.length;
     await page.goto(path+(name==='historique'?'&historique='+encodeURIComponent(savedId):''));
     await page.waitForFunction(()=>performance.getEntriesByName('atlas-premiers-indicateurs').length>0);
     await page.locator('.kpi-value').first().waitFor();
     assert.notEqual(await page.locator('.kpi-value').first().innerText(),'—');
     await page.waitForFunction(()=>window.AtlasHistorique.active);
     savedId=await page.evaluate(()=>window.AtlasHistorique.active);
     if(name==='historique')assert(!queries.slice(requests).some(q=>q.startsWith('/api/analyse?')));
     const timing=await page.evaluate(()=>performance.getEntriesByName('atlas-premiers-indicateurs')[0].startTime);
     metrics[name].push(Math.round(timing));
    }
    const sorted=metrics[name].sort((a,b)=>a-b);
    console.log('REPÈRES',commune,name,'ms, p90',sorted[8],'max',sorted[9]);
   }
   assert(!queries.find(x=>/loyers|prix-dvf|contexte-foncier|etude-complements/.test(x)));
  }
  await page.goto(base+'/dashboard.html?code_insee=85160&adresse=13%20rue%20du%20Stade%20%C3%A0%20Nesmy');
  await page.waitForFunction(()=>document.querySelector('#atlasBootMessage').innerText.includes('Nesmy'));
  console.log('APPELS INITIAUX',queries.filter(x=>x.includes('85160')).slice(0,4).map(x=>x.split('?')[0]));
  await tab('focus-commune');
  await page.waitForFunction(()=>document.getElementById('body').querySelectorAll('svg').length>=1);
  if(ready){
   const initial=Date.now();
   await tab('prix');
   await page.waitForFunction(()=>state.prixData?.prepare_le&&state.prixEpci?.prepare_le);
   await page.locator('#dv-synthese').waitFor();
   console.log('PRIX comparés à Nesmy en ms',Date.now()-initial);
   assert(!queries.find(x=>x.includes('detail=ventes')));
  }
  const clicked=Date.now();
  await tab('loyers');
  await page.waitForFunction(()=>document.querySelector('.rp-root'));
  if(ready){
   await page.waitForFunction(()=>state.rentHistoryLoaded&&state.rentEpci?.statut==='disponible'&&state.rentYield?.statut==='disponible');
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   console.log('LOYERS comparés à Nesmy en ms',Date.now()-clicked);
  }else await page.waitForTimeout(300);
  const loyers=queries.filter(x=>x.startsWith('/api/loyers'));
  console.log('LOYERS',loyers);
  assert.equal(loyers.length,3);assert.equal(loyers.filter(x=>x.includes('historique=1')).length,2);
  await tab('synthese');
  await page.getByRole('button',{name:'Déplier Familles et ménages'}).click();
  await page.locator('.sy-child-row input').first().check();
  for(const selector of ['.sy-export-button:not(.sy-export-pdf)','.sy-export-pdf','.sy-auto-note-button']){
   const download=page.waitForEvent('download');
   await page.locator(selector).click();
   await (await download).delete();
  }
  console.log('EXPORTS',exportsMade);
  assert.equal(exportsMade.length,3);
  const ids=await page.locator('#nav [data-id]').evaluateAll(els=>els.map(el=>el.dataset.id));
  for(const id of ids){await tab(id);assert((await page.locator('#body').innerText()).trim().length>0,'Onglet vide '+id)}
  console.log('ONGLETS',ids.length);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.closeAllConnections();server.close()});
