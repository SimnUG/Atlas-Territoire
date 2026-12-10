'use strict';
// Repli sans base payante : index cadastral communal en mémoire, reconstitué
// depuis l'archive officielle à froid. Aucun fichier client n'est persistant.
const zlib=require('node:zlib');
const {assemblies,rank,score}=require('./recherche-parcelles-moteur');
const dpe=require('./recherche-parcelles-dpe');
const MILL='2026-09-01';
const MAX_COMPRESSED=24*1024*1024,MAX_DECOMPRESSED=100*1024*1024,MAX_FEATURES=65000;
let active=null,building=null;
const energyCache=new Map();
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
function validate(input){
 const code=String(input.code_insee||'');
 const type=input.type_bien||'maison';
 if(!/^(44|85)\d{3}$/.test(code)||!['maison','appartement','terrain'].includes(type))throw Object.assign(Error('Commune 44/85 et type de bien requis.'),{status:422});
 const limits={surface_terrain:[20,200000],surface_habitable:[8,2500],energie:[0,1600],ges:[0,600],annee:[1800,2035],pieces:[1,50],niveaux:[0,60],etage:[0,60],chambres:[1,50],lots:[1,10000]};
 const p={type_bien:type};
 for(const [k,[lo,hi]] of Object.entries(limits)){
  if(input[k]===null||input[k]===undefined||input[k]==='')continue;
  const n=num(input[k]);if(n===null||n<lo||n>hi)throw Object.assign(Error('Valeur hors limites : '+k),{status:422});p[k]=n;
 }
 for(const k of ['classe_dpe','classe_ges'])if(/^[A-G]$/.test(String(input[k]||'')))p[k]=input[k];
 for(const k of ['garage','piscine'])if(typeof input[k]==='boolean')p[k]=input[k];
 if(type==='appartement')delete p.surface_terrain;
 if(type==='terrain'&&!p.surface_terrain||type!=='terrain'&&!p.surface_terrain&&!p.surface_habitable&&p.energie===undefined&&p.ges===undefined)
  throw Object.assign(Error('Indiquer au moins une surface ou une valeur énergétique exploitable.'),{status:422});
 const mode=input.mode||'pertinence';
 if(!['pertinence','surface','voisines'].includes(mode))throw Object.assign(Error('Tri invalide.'),{status:422});
 if(mode!=='pertinence'&&!p.surface_terrain)throw Object.assign(Error('Ce tri exige une surface de terrain.'),{status:422});
 return {code,p,mode,limit:Math.min(20,Math.max(1,Number.parseInt(input.limit)||10)),offset:Math.min(1000,Math.max(0,Number.parseInt(input.offset)||0))};
}
async function download(code,fetcher=fetch){
 const url='https://cadastre.data.gouv.fr/data/etalab-cadastre/'+MILL+'/geojson/communes/'+code.slice(0,2)+'/'+code+'/cadastre-'+code+'-parcelles.json.gz';
 const r=await fetcher(url,{signal:AbortSignal.timeout(45000),headers:{Accept:'application/gzip,application/json'}});
 if(!r.ok)throw Error('Cadastre HTTP '+r.status);
 const chunks=[];let size=0;
 for await(const chunk of r.body){size+=chunk.length;if(size>MAX_COMPRESSED)throw Error('Archive cadastrale trop volumineuse pour cette instance');chunks.push(Buffer.from(chunk))}
 const raw=Buffer.concat(chunks);
 const bytes=raw[0]===31&&raw[1]===139?zlib.gunzipSync(raw,{maxOutputLength:MAX_DECOMPRESSED}):raw;
 if(bytes.length>MAX_DECOMPRESSED)throw Error('Index cadastral trop volumineux');
 const data=JSON.parse(bytes.toString('utf8'));
 if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length||data.features.length>MAX_FEATURES)throw Error('Index cadastral incomplet ou trop volumineux');
 const map=new Map();
 for(const f of data.features){
  const p=f.properties||{},id=String(p.id||p.idu||f.id||'');
  if(!id.startsWith(code)||!/^[A-Z0-9]{14}$/.test(id)||!['Polygon','MultiPolygon'].includes(f.geometry?.type))throw Error('Référence cadastrale invalide');
  if(map.has(id))throw Error('Doublon cadastral');
  map.set(id,{id,surface_m2:num(p.contenance)>0?Number(p.contenance):null,geometry:f.geometry});
 }
 const sorted=[...map.values()].filter(p=>p.surface_m2!==null).sort((a,b)=>a.surface_m2-b.surface_m2||a.id.localeCompare(b.id));
 return {code,map,sorted,millesime:MILL,source:url,at:Date.now(),edges:null};
}
async function index(code){
 if(active?.code===code&&Date.now()-active.at<3600000)return active;
 if(building){if(building.code===code)return building.promise;throw Object.assign(Error('Une autre commune est en cours de chargement, réessayer.'),{status:503})}
 active=null;
 const promise=download(code);building={code,promise};
 try{active=await promise;return active}finally{building=null}
}
function lower(sorted,target){let a=0,b=sorted.length;while(a<b){const m=(a+b)>>1;if(sorted[m].surface_m2<target)a=m+1;else b=m}return a}
function surfaceCandidates(idx,target){
 if(!target)return [];
 const tolerance=Math.max(10,target*.1);
 const first=lower(idx.sorted,target-tolerance),out=[];
 for(let i=first;i<idx.sorted.length&&idx.sorted[i].surface_m2<=target+tolerance;i++)out.push(idx.sorted[i]);
 return out;
}
// Les segments sont regroupés par droite et intervalle, à la précision du
// GeoJSON (7 décimales). Cette méthode détecte aussi les arêtes subdivisées.
// Le résultat reste indicatif et ne remplace pas un bornage ni un ST_Touches
// sur le référentiel d'origine.
function gcd(a,b){while(b){const t=a%b;a=b;b=t}return Math.abs(a)}
function adjacency(idx){
 if(idx.edges)return idx.edges;
 const lines=new Map(),edges=new Map();
 for(const p of idx.map.values()){
  const polys=p.geometry.type==='Polygon'?[p.geometry.coordinates]:p.geometry.coordinates;
  for(const poly of polys)for(const ring of poly)for(let i=1;i<ring.length;i++){
   // Origine locale pour éviter les dépassements de précision.
   const ax=Math.round((ring[i-1][0]+2)*1e7),ay=Math.round((ring[i-1][1]-47)*1e7),
    bx=Math.round((ring[i][0]+2)*1e7),by=Math.round((ring[i][1]-47)*1e7);
   let dx=bx-ax,dy=by-ay;const g=gcd(Math.abs(dx),Math.abs(dy));if(!g)continue;
   dx/=g;dy/=g;if(dx<0||dx===0&&dy<0){dx=-dx;dy=-dy}
   const intercept=dx*ay-dy*ax;
   if(!Number.isSafeInteger(intercept))continue;
   const key=dx+':'+dy+':'+intercept;
   const useX=Math.abs(dx)>=Math.abs(dy),a=useX?ax:ay,b=useX?bx:by;
   const lo=Math.min(a,b),hi=Math.max(a,b);
   let line=lines.get(key);if(!line){line=[];lines.set(key,line)}
   line.push({lo,hi,id:p.id,dx,dy,useX});
  }
 }
 for(const segments of lines.values()){
  if(segments.length<2)continue;
  segments.sort((a,b)=>a.lo-b.lo||a.hi-b.hi);
  const stack=[];
  for(const s of segments){
   for(let i=stack.length-1;i>=0;i--)if(stack[i].hi<=s.lo)stack.splice(i,1);
   for(const t of stack){
    if(t.id===s.id)continue;
    const overlap=Math.min(t.hi,s.hi)-Math.max(t.lo,s.lo);if(overlap<=0)continue;
    const k=overlap/Math.abs(s.useX?s.dx:s.dy);
    const meters=Math.hypot(s.dx*k*0.0076,s.dy*k*0.0111);
    if(meters<=.05)continue;
    const [a,b]=[s.id,t.id].sort(),id=a+'+'+b;
    const old=edges.get(id);if(old)old.limite_m+=meters;else edges.set(id,{a,b,limite_m:meters});
   }
   stack.push(s);
  }
 }
 idx.edges=[...edges.values()];
 return idx.edges;
}
function merge(idx,base,linked,combined){
 const out=base.map(c=>({id:c.id,surface_m2:c.surface_m2,parcelles:[c.id]}));
 // Conserver séparément les liens vers des bâtiments différents.
 // Chaque hypothèse est notée séparément ; le classement déduplique ensuite.
 for(const l of linked){
  const p=idx.map.get(l.id);if(!p)continue;
  for(const d of l.diagnostics||[]){
   out.push({id:l.id,parcelles:[l.id],surface_m2:p.surface_m2,diagnostics:[d],
    type_bien:d.type_bien,annee:l.annee??d.annee,niveaux:l.niveaux,emprise_m2:l.emprise_m2,
    batiment_id:l.batiment_id,methode_lien:l.methode_lien,lien_ambigu:l.lien_ambigu});
  }
 }
 for(const a of combined){
  out.push(a);
  for(const l of linked.filter(x=>a.parcelles.includes(x.id))){
   for(const d of l.diagnostics||[])out.push({...a,diagnostics:[d],type_bien:d.type_bien,annee:l.annee??d.annee,niveaux:l.niveaux,
    emprise_m2:l.emprise_m2,batiment_id:l.batiment_id,methode_lien:l.methode_lien,lien_ambigu:true});
  }
 }
 return out;
}
// L'ordre de lecture des adresses BAN doit privilégier les valeurs
// numériques réellement proches avant les critères secondaires parfois absents.
function diagnosticPriority(p,d){
 let sum=0,weight=0;
 for(const [key,ref,tol,w] of [['energie','energie',2,5],['ges','ges',1,5],['surface_habitable','surface_m2',2,4]]){
  const a=num(p[key]),b=num(d[ref]);if(a===null)continue;
  weight+=w;sum+=w*(b===null?0:1/(1+Math.abs(a-b)/tol));
 }
 const quality=weight?sum/weight:0;
 const kind=d.type_bien===p.type_bien?1:d.type_bien?0:.5;
 return quality*100+kind*8;
}
async function search(input,{getIndex=index,getDiagnostics=dpe.search,getLinks=dpe.links}={}){
 const q=validate(input),started=Date.now(),warnings=[];
 const hasDpe=q.p.type_bien!=='terrain'&&(q.p.energie!==undefined||q.p.ges!==undefined||q.p.surface_habitable!==undefined);
 const loadEnergy=async()=>{
  const diagnostics=hasDpe?await getDiagnostics(q.code,q.p).catch(e=>({diagnostics:[],complete:false,warnings:[e.message]})):{diagnostics:[],complete:true,warnings:[]};
  const sorted=diagnostics.diagnostics.slice().sort((a,b)=>diagnosticPriority(q.p,b)-diagnosticPriority(q.p,a)||score(q.p,{diagnostics:[b],type_bien:b.type_bien,annee:b.annee}).score-score(q.p,{diagnostics:[a],type_bien:a.type_bien,annee:a.annee}).score||String(a.id).localeCompare(String(b.id)));
  const links=hasDpe&&sorted.length?await getLinks(q.code,sorted,{maxAddresses:q.p.type_bien==='appartement'?24:16}).catch(e=>({candidats:[],complete:false,warnings:[e.message]})):{candidats:[],complete:!hasDpe||diagnostics.complete,warnings:[]};
  return {diagnostics,links};
 };
 let energy;
 if(hasDpe&&getDiagnostics===dpe.search&&getLinks===dpe.links){
  const key=JSON.stringify([q.code,q.p]);
  const hit=energyCache.get(key);
  if(hit&&Date.now()-hit.at<5*60000)energy=hit.promise;
  else{
   energy=loadEnergy();
   energyCache.set(key,{at:Date.now(),promise:energy});
   energy.then(r=>{if(!r.links.candidats.length)energyCache.delete(key)},()=>energyCache.delete(key));
   while(energyCache.size>8)energyCache.delete(energyCache.keys().next().value);
  }
 }else energy=loadEnergy();
 const [idx,{diagnostics,links}]=await Promise.all([getIndex(q.code),energy]);
 const base=surfaceCandidates(idx,q.p.surface_terrain);
 warnings.push(...(diagnostics.warnings||[]),...(links.warnings||[]));
 if(hasDpe&&!diagnostics.complete)warnings.push('Recherche ADEME partielle.');
 if(hasDpe&&!links.complete)warnings.push('Rapprochement BDNB limité : des diagnostics restent à vérifier.');
 if(hasDpe&&!links.candidats.length)warnings.push('Aucun lien énergétique exploitable avec une parcelle.');
 let combined={candidates:[],truncated:false};
 if(q.mode==='voisines'&&q.p.surface_terrain){
  if(idx.map.size>18000)throw Object.assign(Error('Assemblages : commune trop volumineuse pour le calcul gratuit en mémoire. Utilisez le tri par surface ou pertinence.'),{status:422});
  combined=assemblies(idx.sorted,adjacency(idx),q.p.surface_terrain,{maxStates:120000});
  warnings.push('Voisinage calculé à la précision du GeoJSON : assemblages indicatifs.');
  if(combined.truncated)warnings.push('Limite de calcul des assemblages atteinte.');
 }
 const rows=rank(q.p,merge(idx,base,links.candidats,combined.candidates),q.mode);
 const page=rows.slice(q.offset,q.offset+q.limit).map((c,i)=>{
  const {diagnostics,...rest}=c;
  return {...rest,rang:q.offset+i+1,diagnostics:(diagnostics||[]).map(d=>({source:d.source,energie:d.energie,ges:d.ges,surface_m2:d.surface_m2,classe_dpe:d.classe_dpe,classe_ges:d.classe_ges,date:d.date})),
   composants:c.parcelles.map(id=>idx.map.get(id)).filter(Boolean)};
 });
 return {statut:'disponible',code_insee:q.code,cadastre_importe:idx.map.size,millesime:idx.millesime,
  candidats:page,total:rows.length,offset_suivant:q.offset+page.length<rows.length?q.offset+page.length:null,
  duree_ms:Date.now()-started,exhaustif:false, // le rapprochement des annonces ne peut pas être exhaustif
  diagnostics_lus:diagnostics.diagnostics.length,liaisons:links.candidats.length,
  avertissements:warnings,sources:['Cadastre Etalab/DGFiP','ADEME DPE (si recherché)','CSTB BDNB (si lié)'],
  avertissement:'Présélection indicative : le score n’est pas une probabilité ni une confirmation de l’adresse. Les assemblages ne prouvent pas une propriété commune.'};
}
module.exports={validate,download,index,surfaceCandidates,adjacency,search,merge,diagnosticPriority};
