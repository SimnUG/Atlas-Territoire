'use strict';
// Parcours dans un processus de recette isolé. Le serveur testé conserve son
// contrôle HTTP Basic, avec une empreinte éphémère créée pour cette copie.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const password=crypto.randomBytes(24).toString('hex'),username='recette',salt=crypto.randomUUID();
const digest=require('../site-auth').digest(username,password,salt);
async function test(){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.RENDER)throw Error('Exécuter uniquement dans la copie CI isolée');
 const file='site-auth.js',auth=fs.readFileSync(file,'utf8');
 const changed=auth.replace(/const USER='[^']+';/,'const USER="'+username+'";').replace(/const PASSWORD_DIGEST='[^']+';/,'const PASSWORD_DIGEST="'+digest+'";').replace(/const SALT='[^']+';/,'const SALT="'+salt+'";');
 const url='http://127.0.0.1:37381';
 let child,browser,page,errors=[];
 try{
  fs.writeFileSync(file,changed);
  child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'37381'},stdio:['ignore','ignore','inherit']});
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  for(let i=0;i<30;i++){
   try{const r=await fetch(url);assert.equal(r.status,401);break}catch{await new Promise(r=>setTimeout(r,200))}
  }
  assert.equal((await fetch(url+'/api/recherche-fonciere')).status,401);
  fs.writeFileSync(file,auth);
  const context=await browser.newContext({httpCredentials:{username,password,origin:url},viewport:{width:1360,height:800}});
  page=await context.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>{errors.push(e.message);console.log('JS_ERROR',e.message.slice(0,200))});
  page.on('response',r=>{if(r.url().startsWith(url+'/api/')&&r.status()>=400)console.log('HTTP_CI',new URL(r.url()).pathname,r.status())});
  await page.goto(url+'/recherche-parcelles.html',{waitUntil:'domcontentloaded'});
  console.log('NAVIGATEUR nombre de communes',(await (await page.request.get(url+'/api/foncier-communes')).json()).items.length);
  assert.equal(await page.isVisible('#search'),false);
  const searches=[];
  page.on('request',req=>{
   if(req.method()==='POST'&&new URL(req.url()).pathname==='/api/recherche-fonciere')searches.push(req.postDataJSON());
  });
  const listing='https://www.ouestfrance-immo.com/immobilier/vente/maison/dompierre-sur-yon-85-85081/21099122.htm';
  await page.fill('#listing',listing);
  await page.click('#readLink');
  await page.waitForSelector('.card.active');
  assert.equal(searches.length,1);assert.equal(searches[0].code_insee,'85081');
  assert.equal(searches[0].surface_terrain,845);
  assert.equal(await page.isVisible('#clarify'),false);
  await page.waitForSelector('#facadeOpen:visible');
  const firstView=await page.getAttribute('#facadeOpen','href');
  assert.equal(await page.isVisible('#listingGallery'),true);
  assert.ok(await page.locator('#photos img').count()>0);
  await page.click('#next');
  await page.waitForFunction(old=>{const a=document.querySelector('#facadeOpen');return !a.hidden&&a.href!==old},firstView);
  assert.equal(await page.textContent('#facadeRef'),'Résultat 2');
  await page.click('#prev');
  await page.waitForFunction(url=>document.querySelector('#facadeOpen').getAttribute('href')===url,firstView);
  console.log('FAÇADE premier et deuxième résultats, photos de l’annonce et retour au premier OK');
  assert.ok(await page.locator('#map .pin').count()>0);
  console.log('NAVIGATEUR lien Ouest-France seul',JSON.stringify({commune:searches[0].code_insee,terrain:searches[0].surface_terrain,habitable:searches[0].surface_habitable,dpe:searches[0].energie??null,premiere:await page.locator('.card.active .idline').textContent(),fiches:await page.locator('.card').count()}));
  await page.click('#reset');
  await page.fill('#listing','https://www.leboncoin.fr/ad/ventes_immobilieres/3325297418');
  await page.click('#readLink');
  await page.waitForFunction(()=>!document.querySelector('#textBox').hidden||document.querySelector('.card.active')?.getClientRects().length||!document.querySelector('#clarify').hidden);
  console.log('NAVIGATEUR lien Leboncoin',await page.textContent('#extractStatus'));
  if(await page.isVisible('#textBox')){
   assert.match(await page.textContent('#extractStatus'),/Collez le texte/i);
   assert.equal(await page.isVisible('#clarify'),false);
   assert.equal(searches.length,1);
   await page.fill('#listingText','Maison 110 m² à Nantes (44100). Terrain de 523 m². DPE 417 kWh/m²/an GES 132 kgCO₂/m²/an.');
   await page.click('#readText');await page.waitForSelector('.card.active');
   assert.equal(searches.at(-1).code_insee,'44109');
   console.log('NAVIGATEUR Leboncoin depuis le texte',await page.locator('.card.active .idline').textContent());
  }
  await page.click('#reset');await page.click('[data-entry="text"]');
  assert.equal(await page.isVisible('#search'),false);
  await page.fill('#listingText','Maison 143 m² 5 pièces Dompierre-sur-Yon (85170). Terrain de 845 m², construction 1978, DPE 123 kWh/m²/an GES 4 kgCO₂/m²/an.');
  await page.click('#readText');
  await page.waitForSelector('.card.active');
  assert.equal(searches.at(-1).energie,123);assert.equal(searches.at(-1).ges,4);
  assert.equal(await page.locator('.card').count(),10);
  assert.ok(await page.locator('#map .pin').count()>0);
  assert.ok(await page.locator('#selectedName').textContent());
  console.log('NAVIGATEUR recherche, parcelles et carte OK');
  await page.click('#next');
  assert.equal(await page.locator('.card.active .position').textContent(),'2');
  await page.click('[data-display=proof]');assert.ok(await page.locator('#proof tr').count()>1);
  await page.click('[data-display=views]');await page.click('[data-google-mode=streetview]');
  assert.match(await page.getAttribute('#googleExternal','href'),/map_action=pano/);
  await page.click('[data-display=parcel]');
  await page.click('[data-status="À vérifier"]');await page.fill('#reason','Recette');await page.click('#decision button[value=save]');
  await page.waitForFunction(()=>document.querySelector('#chosenStatus').textContent.includes('Recette'),null,{timeout:3500});
  await page.click('#more');await page.waitForFunction(()=>document.querySelectorAll('.card').length===20);
  console.log('NAVIGATEUR comparaison, lien Street View, décision et pagination OK');
  const g=await page.getAttribute('#graphic','href'),market=await page.getAttribute('#market','href');
  assert.match(market,/dashboard\.html\?adresse=.+code_insee=85081/);
  const study=await page.context().newPage();
  study.on('pageerror',e=>{errors.push(e.message);console.log('GRAPHIC_ERROR',e.message.slice(0,100))});
  await study.goto(url+g,{waitUntil:'domcontentloaded'});
  await study.waitForSelector('#selectedParcels .parcel-entry',{timeout:15000});
  console.log('NAVIGATEUR transfert graphique et lien marché OK');
  await study.close();
  await page.click('#reset');await page.click('#recent');await page.click('#records button');
  await page.waitForSelector('.card.active');
  await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('Aperçu'));
  assert.match(await page.textContent('#summary'),/Aperçu/);
  await page.click('#edit');await page.selectOption('#mode','voisines');await page.click('#submit');
  await page.waitForSelector('.card.active');
  console.log('NAVIGATEUR historique et assemblages OK');
  await page.setViewportSize({width:390,height:844});await page.click('#edit');await page.selectOption('#type','appartement');
  assert.equal(await page.isVisible('#surface'),false);
  assert.equal(await page.isVisible('[data-field=etage]'),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  console.log('NAVIGATEUR mobile OK');
  await page.click('#reset');
  await page.click('[data-entry="text"]');
  await page.fill('#listingText','Maison 3 pièces, terrain de 1200 m².');
  await page.click('#readText');await page.waitForSelector('#answerTown:visible');
  assert.equal(await page.isVisible('#answerArea'),false);
  assert.equal(await page.isVisible('#search'),false);
  await page.fill('#answerTown','Dompierre-sur-Yon');await page.click('#clarify button');await page.waitForSelector('.card.active');
  console.log('NAVIGATEUR commune seule demandée en cas d’ambiguïté OK');
  await page.click('#reset');await page.click('[data-entry="manual"]');
  await page.fill('#town','85081');
  await page.fill('#surface','1200');
  await page.selectOption('#type','terrain');
  await page.click('#submit');
  await page.waitForSelector('.card.active');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  console.log('NAVIGATEUR terrain et résultats mobile OK');
  await require('./test-facade-sources')(page);
  assert.deepEqual(errors,[]);
 }catch(e){
  if(page)console.log('ÉTAT',await page.evaluate(()=>['extractStatus','status','summary','feedback'].map(id=>document.getElementById(id)?.textContent?.slice(0,180))).catch(()=>[]));
  throw e;
 }finally{fs.writeFileSync(file,auth);if(child)child.kill();await browser?.close()}
}
test().catch(e=>{console.error(e.stack);process.exitCode=1});
