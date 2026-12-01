'use strict';
/* Secours officiel pour les recherches par nom de commune (sans voie ni numéro).
 * Source : API Géo / découpage administratif français.
 */
const BASE='https://geo.api.gouv.fr/communes';
const scope=require('./scope-44-85');
const valid=code=>/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(String(code||''));
const plain=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-’']/g,' ').replace(/\s+/g,' ').trim();
function toLocation(city){
 const code=String(city?.code||'').toUpperCase();
 if(!valid(code)||!city?.nom)return null;
 const coords=city.centre?.coordinates;
 return {adresse:String(city.nom),commune:String(city.nom),code_insee:code,
  code_postal:city.codesPostaux?.[0]||null,ban_id:null,type:'municipality',score:1,
  longitude:Array.isArray(coords)&&Number.isFinite(coords[0])?coords[0]:null,
  latitude:Array.isArray(coords)&&Number.isFinite(coords[1])?coords[1]:null};
}
async function search(q,limit=5){
 q=String(q||'').trim();
 if(q.length<2||q.length>120)return [];
 const direct=valid(q),max=Math.max(1,Math.min(8,Number(limit)||5));
 if(direct&&!scope.supported(q))return [];
 const urls=[];
 if(direct){
  urls.push(new URL(BASE+'/'+encodeURIComponent(q.toUpperCase())));
 }else{
  // Restriction directement à la source officielle : deux départements
  // plutôt que huit suggestions nationales pouvant cacher le 44 et le 85.
  for(const dep of scope.DEPARTEMENTS){
   const u=new URL(BASE);u.searchParams.set('nom',q);
   u.searchParams.set('codeDepartement',dep);urls.push(u);
  }
 }
 for(const u of urls){
  u.searchParams.set('fields','nom,code,codesPostaux,centre');
  u.searchParams.set('format','json');
  u.searchParams.set('geometry','centre');
 }
 const results=await Promise.allSettled(urls.map(async u=>{
  const resp=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10500)});
  if(!resp.ok)throw Error('API Géo : HTTP '+resp.status);
  const payload=await resp.json();
  return (Array.isArray(payload)?payload:[payload]).filter(Boolean)
   .map(toLocation).filter(x=>x&&scope.supported(x.code_insee));
 }));
 const usable=results.flatMap(x=>x.status==='fulfilled'?x.value:[]);
 if(!usable.length&&results.every(x=>x.status==='rejected'))
  throw Error('API Géo indisponible pour les départements 44 et 85');
 const merged=[...new Map(usable.map(x=>[x.code_insee,x])).values()];
 if(!direct)merged.sort((a,b)=>Number(plain(b.commune)===plain(q))-Number(plain(a.commune)===plain(q))||
  a.commune.localeCompare(b.commune,'fr'));
 return merged.filter(x=>!direct||x.code_insee===q.toUpperCase()).slice(0,max);
}
module.exports={search,toLocation,valid};
