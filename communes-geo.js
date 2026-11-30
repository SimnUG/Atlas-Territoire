'use strict';
/* Secours officiel pour les recherches par nom de commune (sans voie ni numéro).
 * Source : API Géo / découpage administratif français.
 */
const BASE='https://geo.api.gouv.fr/communes';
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
 const direct=valid(q),url=new URL(direct?BASE+'/'+encodeURIComponent(q.toUpperCase()):BASE);
 if(!direct)url.searchParams.set('nom',q);
 url.searchParams.set('fields','nom,code,codesPostaux,centre');
 url.searchParams.set('format','json');
 url.searchParams.set('geometry','centre');
 const resp=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(11000)});
 if(!resp.ok)throw Error('API Géo : HTTP '+resp.status);
 const payload=await resp.json();
 const list=(Array.isArray(payload)?payload:[payload]).filter(Boolean);
 const result=list.map(toLocation).filter(Boolean).filter(x=>!direct||x.code_insee===q.toUpperCase());
 if(!direct)result.sort((a,b)=>Number(plain(b.commune)===plain(q))-Number(plain(a.commune)===plain(q))
  ||a.commune.localeCompare(b.commune,'fr'));
 return result.slice(0,Math.max(1,Math.min(8,Number(limit)||5)));
}
module.exports={search,toLocation,valid};
