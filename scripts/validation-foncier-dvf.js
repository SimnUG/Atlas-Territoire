'use strict';
// Échantillon de contrôle indépendant du classement. DVF n'alimente pas le score.
// Conserver les premières ventes de maisons sur une seule ligne par mutation.
// Les références, prix et adresses individuelles ne sont jamais journalisés.
const geo=require('../dvf-communes-officielles');
const {search}=require('../recherche-parcelles-online');
async function batch(code){
 let rows=[];
 for(const url of geo.paths(2025,code)){
  const r=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(r.ok){rows=geo.parseCSV(await r.text());break}
 }
 const counts=new Map();
 for(const row of rows)counts.set(row.id_mutation,(counts.get(row.id_mutation)||0)+1);
 const selected=new Map();
 for(const row of rows){
  if(counts.get(row.id_mutation)!==1||row.nature_mutation!=='Vente'||row.type_local!=='Maison'||!(row.surface_reelle_bati>10&&row.surface_terrain>20)||!/^[0-9A-Z]{14}$/.test(row.id_parcelle))continue;
  if(!selected.has(row.id_parcelle))selected.set(row.id_parcelle,{type_bien:'maison',code_insee:code,surface_terrain:+row.surface_terrain,surface_habitable:+row.surface_reelle_bati});
  if(selected.size===5)break;
 }
 const result=[];
 for(const [id,p] of selected){
  try{
   const r=await search(p);
   result.push({rank:r.candidats.find(x=>x.id===id)?.rang||null,ms:r.duree_ms,n:r.total});
  }catch(e){result.push({error:e.message})}
 }
 console.log('CONTROLE_DVF',code,JSON.stringify(result));
}
(async()=>{for(const code of ['85081','44109','44184','85191'])await batch(code)})().catch(e=>{console.error(e.message);process.exitCode=1});
