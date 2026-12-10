'use strict';
const dpe=require('../recherche-parcelles-dpe');
const geo=require('../dvf-communes-officielles');
(async()=>{
 for(const url of ['https://www.iadfrance.fr/annonce/maison-vente-7-pieces-dompierre-sur-yon-153m2/r1903735','https://www.ouestfrance-immo.com/immobilier/vente/maison/saint-nazaire-44-44184/20761175.htm']){
 try{
  const html=await (await fetch(url,{signal:AbortSignal.timeout(10000)})).text();
  const labels=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>{try{const d=JSON.parse(m[1]);return [d['@type'],Object.keys(d).slice(0,30),d.name?.length]}catch{return null}});
  const body=(html.split(/<body[^>]*>/i)[1]||'').replace(/<(script|svg|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  console.log('FICHE',JSON.stringify(labels).slice(0,600),html.length,html.indexOf('<main'),html.indexOf('<article'),html.indexOf('<h1'));
  console.log('UNITES',JSON.stringify(body.match(/.{0,18}(?:m²|kWh|GES|kgCO|DPE|de terrain|performance énergétique).{0,14}/ig)?.slice(0,19)).slice(0,900));
  console.log('ENTETES',JSON.stringify([...html.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)].map(m=>m[1].replace(/<[^>]*>/g,'').trim().slice(0,45)).slice(0,15)));
 }catch(e){console.log(e.message)}
 }
 const r=await dpe.search('44109',{type_bien:'appartement',energie:278,ges:10,surface_habitable:17,etage:3});
 const hits=r.diagnostics.filter(d=>d.energie===278&&d.ges===10&&Math.abs(d.surface_m2-17)<2);
 const a=await dpe.links('44109',hits);
 console.log('LIENS',r.diagnostics.length,hits.length,a.candidats.length,a.warnings);
 console.log('CARACTERISTIQUES',JSON.stringify(a.candidats.map(x=>[x.diagnostics[0].surface_m2,x.emprise_m2,!!x.copro,!!x.batiment,x.lien_ambigu])));
 const b=await dpe.byParcel('44109',a.candidats.map(x=>x.id));
 console.log('FICHES',b.out.length,b.warnings);
 try{
 const u='https://tabular-api.data.gouv.fr/api/resources/cc062fa7-4a80-449c-ab73-d2856b455ec9/data/?page_size=1';
 const data=await dpe.json(u);
 console.log('CHAMPS',Object.keys(data.data[0]).filter(k=>/lot|immatricul/.test(k)).join(','));
 console.log('RNIC',await dpe.lots(a.candidats));
 }catch(e){console.log('RNIC',e.message)}
 for(const code of ['85081','44109']){
  for(const u of geo.paths(2025,code)){
   const r=await fetch(u,{signal:AbortSignal.timeout(15000)});
   if(!r.ok){console.log('DVF',code,r.status);continue}
   const items=geo.parseCSV(await r.text());
   console.log('DVF',code,items.length,items.filter(r=>r.type_local==='Maison'&&r.surface_terrain>50).length);break;
  }
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
