'use strict';
// Sonde du panorama dans un vrai navigateur, sans clé ni donnée de connexion.
// Les images et les réponses cartographiques restent chez leur fournisseur.
const {chromium}=require('playwright-core');
const http=require('node:http');
(async()=>{
 const adr=new URL('https://data.geopf.fr/geocodage/search');
 adr.search=new URLSearchParams({q:'181 rue du docteur Charcot Les Sables d’Olonne',limit:1});
 const hit=(await (await fetch(adr,{signal:AbortSignal.timeout(8000)})).json()).features?.[0];
 const [lon,lat]=hit?.geometry?.coordinates||[-1.558,47.214];
 const bbox=[lon-.001,lat-.001,lon+.001,lat+.001].join(',');
 const road=new URL('https://data.geopf.fr/wfs/ows');
 road.search=new URLSearchParams({SERVICE:'WFS',VERSION:'2.0.0',REQUEST:'GetFeature',TYPENAMES:'BDTOPO_V3:troncon_de_route',BBOX:bbox+',urn:ogc:def:crs:OGC:1.3:CRS84',SRSNAME:'urn:ogc:def:crs:OGC:1.3:CRS84',OUTPUTFORMAT:'application/json',COUNT:'40'});
 for(const [name,url] of [['IGN',road],['Panoramax','https://api.panoramax.xyz/api/search?bbox='+bbox+'&limit=5']]){
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(9000)}),d=await r.json(),f=d.features?.[0];
   console.log('FAÇADE source',name,r.status,d.features?.length,Object.keys(f?.properties||{}).join(',').slice(0,1200),Object.keys(f?.assets||{}),f?.geometry?.type,f?.properties?.nature,JSON.stringify(f?.properties?.['pers:interior_orientation'])?.slice(0,200));
  }catch(e){console.log('FAÇADE source',name,e.message.slice(0,100))}
 }
 const embed=new URL('https://maps.google.com/maps');
 const pos=lat+','+lon;
 embed.search=new URLSearchParams({layer:'c',cbll:pos,cbp:'12,190,0,0,0',hl:'fr',output:'svembed'});
 const server=http.createServer((_,res)=>{res.setHeader('content-type','text/html');res.end('<iframe width="450" height="300" src="'+embed.href.replaceAll('&','&amp;')+'"></iframe>')});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();const urls=new Map();
  page.on('response',r=>{const u=new URL(r.url());if(u.hostname==='127.0.0.1')return;const label=u.hostname+u.pathname.split('/').slice(0,3).join('/');urls.set(label,[r.status(),(urls.get(label)?.[1]||0)+1])});
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(6000);
  for(const frame of page.frames().slice(1,4)){
   console.log('FAÇADE panorama',new URL(frame.url()).hostname,await frame.locator('body').innerText({timeout:2000}).then(x=>x.replace(/\s+/g,' ').slice(0,220)).catch(()=>''),await frame.locator('canvas').count());
  }
  console.log('FAÇADE chargements',JSON.stringify([...urls].slice(0,45)).slice(0,2200));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error('FAÇADE essai',e.message);process.exitCode=1});
