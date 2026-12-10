'use strict';
const base='https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines';
const building='https://api.bdnb.io/v1/bdnb/donnees/batiment_groupe_complet/';
const E='conso_5_usages_par_m2_ep',G='emission_ges_5_usages_par_m2',A='surface_habitable_logement';
const fields=[E,G,A,'numero_dpe','code_insee_ban','identifiant_ban','type_batiment','adresse_ban','surface_habitable_immeuble','etiquette_dpe','etiquette_ges','date_etablissement_dpe','annee_construction','numero_etage_appartement','score_ban','cout_total_5_usages','type_energie_principale_chauffage','coordonnee_cartographique_x_ban','coordonnee_cartographique_y_ban'];
const bFields='batiment_groupe_id,code_commune_insee,libelle_adr_principale_ban,l_parcelle_id,annee_construction,s_geom_groupe,nb_niveau,nb_log,hauteur_mean,numero_immat_principal,geom_groupe,contient_fictive_geom_groupe,cle_interop_adr_principale_ban';
const num=x=>x==null||x===''||!Number.isFinite(+x)?null:+x;
const validId=id=>/^(44|85)[0-9]{3}[A-Z0-9]{9}$/.test(id);
const banOK=s=>typeof s==='string'&&/^[0-9a-z_-]{6,55}$/i.test(s);
const cache=new Map();
async function json(url,fetcher=fetch,ms=6500){
 const key=String(url),prev=cache.get(key);
 if(prev?.time>Date.now()&&fetcher===fetch)return prev.value;
 const r=await fetcher(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(ms)});
 if(!r.ok)throw Error(new URL(url).hostname+' HTTP '+r.status);
 const value=await r.json();
 if(fetcher===fetch&&JSON.stringify(value).length<250000){
  cache.set(key,{value,time:Date.now()+900000});while(cache.size>54)cache.delete(cache.keys().next().value);
 }
 return value;
}
// Lambert-93, ellipsoïde GRS80. Les GeoJSON BDNB sont livrés en EPSG:2154.
function wgs(x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 if(Math.abs(x)<180&&Math.abs(y)<90)return [x,y];
 if(x<0||x>1400000||y<6000000||y>7300000)return null;
 const n=.725607765053267,c=11754255.426096,e=.081819191042816;
 const dy=12655612.049876-y,dx=x-700000,L=Math.log(c/Math.hypot(dx,dy))/n;
 let phi=2*Math.atan(Math.exp(L))-Math.PI/2;
 for(let i=0;i<6;i++){
  const t=e*Math.sin(phi);
  phi=2*Math.atan(Math.exp(L)*Math.pow((1+t)/(1-t),e/2))-Math.PI/2;
 }
 return [3+Math.atan2(dx,dy)*180/Math.PI/n,phi*180/Math.PI];
}
function geometry(r){
 const g=r.geom_groupe;
 if(!g||r.contient_fictive_geom_groupe||!['Polygon','MultiPolygon'].includes(g.type))return null;
 let count=0;
 function convert(node){
  if(!Array.isArray(node)||++count>2600)throw Error();
  if(typeof node[0]==='number'){
   const coord=wgs(node[0],node[1]);if(!coord)throw Error();return coord;
  }
  return node.map(convert);
 }
 try{return {type:g.type,coordinates:convert(g.coordinates)}}catch{return null}
}
function normalize(r,code){
 if(r.code_insee_ban!==code||!r.numero_dpe)return null;
 const t=r.type_batiment?.toLowerCase();
 return {id:r.numero_dpe,source:'ADEME',ban:banOK(r.identifiant_ban)?r.identifiant_ban:null,adresse:r.adresse_ban||null,
  type_bien:['maison','appartement'].includes(t)?t:null,
  position:wgs(num(r.coordonnee_cartographique_x_ban),num(r.coordonnee_cartographique_y_ban)),
  energie:num(r[E]),ges:num(r[G]),surface_m2:num(r[A])??(t==='maison'?num(r.surface_habitable_immeuble):null),
  classe_dpe:r.etiquette_dpe,classe_ges:r.etiquette_ges,date:r.date_etablissement_dpe,
  annee:num(r.annee_construction),etage:num(r.numero_etage_appartement),score_ban:num(r.score_ban),
  cout:num(r.cout_total_5_usages),chauffage:r.type_energie_principale_chauffage};
}
function queries(code,p){
 if(!/^(44|85)\d{3}$/.test(code))throw Error('Commune hors périmètre');
 const urls=new Set();
 const filter=(key,v,t)=>v==null?{}:t?{[key+'_gte']:Math.max(0,Number((v-t).toFixed(2))),[key+'_lte']:Number((+v+t).toFixed(2))}:{[key+'_eq']:v};
 function add(args){
  if(!Object.keys(args).length)return;
  const u=new URL(base);u.searchParams.set('code_insee_ban_eq',code);u.searchParams.set('size','150');
  u.searchParams.set('select',fields.join(','));
  for(const [k,v] of Object.entries(args))u.searchParams.set(k,v);
  urls.add(u.href);
 }
 const pair={...filter(E,p.energie),...filter(G,p.ges)};
 const range={...filter(E,p.energie,3),...filter(G,p.ges,1)};
 const area=filter(A,p.surface_habitable,Math.max(2,(p.surface_habitable||0)*.05));
 const labels={...filter('etiquette_dpe',p.classe_dpe),...filter('etiquette_ges',p.classe_ges)};
 const type={type_batiment_eq:p.type_bien};
 if(p.numero_dpe)add(filter('numero_dpe',p.numero_dpe));
 if(p.date_dpe)add(filter('date_etablissement_dpe',p.date_dpe));
 if(Object.keys(pair).length){
  add(pair);add({...range,...area,...type});
  if(p.energie!=null&&p.ges!=null)add(range);
 }
 if(Object.keys(area).length){
  add({...area,...type,...labels});
  if(p.annee||p.etage!=null||Object.keys(labels).length)add({...area,...type,...filter('annee_construction',p.annee),...filter('numero_etage_appartement',p.etage)});
 }
 if(Object.keys(labels).length&&!Object.keys(area).length)add({...labels,...type,...filter('annee_construction',p.annee)});
 if(!urls.size&&p.annee)add({...type,...filter('annee_construction',p.annee)});
 return [...urls].map(u=>new URL(u));
}
async function search(code,profile,{fetcher=fetch}={}){
 const byId=new Map(),warnings=new Set();
 let complete=true,rawCount=0;
 const jobs=await Promise.allSettled(queries(code,profile).map(url=>json(url,fetcher)));
 for(const job of jobs){
  if(job.status==='rejected'||!Array.isArray(job.value.results)){complete=false;warnings.add('Une requête ADEME n’a pas abouti.');continue}
  const {results,next,total}=job.value;
  if(next||total>results.length)complete=false;
  rawCount+=results.length;
  for(const r of results){const d=normalize(r,code);if(d)byId.set(d.id,d)}
 }
 return {diagnostics:[...byId.values()],complete,warnings:[...warnings],rawCount};
}
async function queryGroups(code,keys,kind,fetcher=fetch){
 const field=kind==='adresse'?'cle_interop_adr':'parcelle_id';
 const out=[],warnings=[];let complete=true;
 const batches=[];
 for(let i=0;i<keys.length;i+=7)batches.push(keys.slice(i,i+7));
 async function batch(part){
  const u=new URL(building+kind);
  u.searchParams.set(field,'in.('+part.join(',')+')');
  u.searchParams.set('limit','10');u.searchParams.set('select',field+','+bFields);
  try{
   const rows=await json(u,fetcher,4800);
   if(!Array.isArray(rows))throw Error();
   if(rows.length>=10)complete=false;
   for(const r of rows){
    if(r.code_commune_insee!==code||!part.includes(r[field])||!r.batiment_groupe_id)continue;
    const ids=(r.l_parcelle_id||[]).filter(s=>validId(s)&&s.startsWith(code));
    if(kind==='parcelle'&&!ids.includes(r.parcelle_id))ids.push(r.parcelle_id);
    const ref=kind==='adresse'?r.cle_interop_adr:r.cle_interop_adr_principale_ban;
    const shape=geometry(r);
    for(const id of kind==='adresse'?ids:[r.parcelle_id]){
     out.push({id,adresse:r.libelle_adr_principale_ban||null,ban:ref,batiment_id:r.batiment_groupe_id,
      annee:num(r.annee_construction),niveaux:num(r.nb_niveau),hauteur:num(r.hauteur_mean),logements:num(r.nb_log),
      emprise_m2:r.contient_fictive_geom_groupe?null:num(r.s_geom_groupe),batiment:shape,copro:r.numero_immat_principal||null,
      parcelles_batiment:ids,methode_lien:kind==='adresse'?'BAN-BDNB':'BDNB-parcelle',
      lien_ambigu:ids.length!==1||rows.filter(v=>v[field]===r[field]).length>1||rows.length===10});
    }
   }
  }catch{complete=false;warnings.push('Une requête BDNB n’a pas abouti.')}
 }
 for(let i=0;i<batches.length;i+=3)await Promise.all(batches.slice(i,i+3).map(batch));
 return {out,complete,warnings:[...new Set(warnings)]};
}
async function links(code,diagnostics,{fetcher=fetch,maxAddresses=28}={}){
 const keys=[...new Set(diagnostics.map(d=>d.ban).filter(banOK))];
 const addresses=keys.slice(0,maxAddresses);
 const {out,complete,warnings}=await queryGroups(code,addresses,'adresse',fetcher);
 const candidats=out.map(x=>({...x,diagnostics:diagnostics.filter(d=>d.ban===x.ban)}));
 return {candidats,complete:complete&&addresses.length===keys.length,warnings,adresses_traitees:addresses.length,adresses_total:keys.length};
}
async function byParcel(code,ids){
 return queryGroups(code,[...new Set(ids.filter(id=>validId(id)&&id.startsWith(code)))],'parcelle');
}
async function lots(rows){
 const ids=[...new Set(rows.map(r=>r.copro).filter(x=>/^[A-Z0-9-]{4,20}$/i.test(x)))].slice(0,25);
 if(!ids.length)return 0;
 const u=new URL('https://tabular-api.data.gouv.fr/api/resources/cc062fa7-4a80-449c-ab73-d2856b455ec9/data/');
 u.searchParams.set('numero_d_immatriculation__in',ids.join(','));u.searchParams.set('page_size',String(ids.length));
 const data=await json(u,fetch,4200);
 let count=0;
 for(const r of data.data||[]){
  const col=Object.keys(r).find(x=>/^nombre_(?:total_)?de_lots(?:_total|_tous_types_confondus)?$/.test(x));
  for(const b of rows)if(b.copro&&r.numero_d_immatriculation===b.copro&&num(r[col])>0){b.lots=num(r[col]);count++}
 }
 return count;
}
// Recherche inverse, sans présumer que le diagnostic le plus récent est celui du bien.
async function diagnosticsAt(code,groups){
 const ids=[...new Set(groups.map(x=>x.ban).filter(banOK))];
 if(!ids.length)return 0;
 const u=new URL(base);
 u.searchParams.set('code_insee_ban_eq',code);u.searchParams.set('size','300');
 u.searchParams.set('select',fields.join(','));
 u.searchParams.set('qs','identifiant_ban:('+ids.map(k=>'"'+k+'"').join(' OR ')+')');
 const data=await json(u,fetch,5200);
 let count=0;
 for(const raw of data.results||[]){
  const d=normalize(raw,code);
  if(!d?.ban||!ids.includes(d.ban))continue;
  for(const g of groups)if(g.ban===d.ban){(g.diagnostics??=[]).push(d);count++}
 }
 return count;
}
module.exports={diagnosticsAt,queries,search,normalize,links,byParcel,lots,wgs,json};
