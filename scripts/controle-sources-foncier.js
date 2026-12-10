'use strict';
const dpe=require('../recherche-parcelles-dpe');
const geo=require('../dvf-communes-officielles');
(async()=>{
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
