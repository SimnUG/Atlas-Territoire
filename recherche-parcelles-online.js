'use strict';
const cad=require('./foncier-index');
const dpe=require('./recherche-parcelles-dpe');
const {assemblies,rank}=require('./recherche-parcelles-moteur');
const {mainBuilding}=require('./public/foncier-facade');
const {classer}=require('./public/foncier-apprentissage');
const cache=new Map();
const error=(msg,status=422)=>Object.assign(Error(msg),{status});
const has=x=>x!==undefined&&x!==null&&x!=='';
const point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)&&x[0]>-4&&x[0]<1&&x[1]>45&&x[1]<49;
const thresholds={'exact':0,'5m':5,'10m':10,'2%':.02,'5%':.05,'10%':.1};
function validate(input){
 const code=String(input.code_insee||''),type=input.type_bien||'maison';
 if(!/^(44|85)\d{3}$/.test(code)||!['maison','terrain','appartement'].includes(type))throw error('Sélectionnez une commune du 44 ou du 85 et le type de bien.');
 const p={type_bien:type};
 const ranges={surface_terrain:[1,2000000],surface_habitable:[5,5000],energie:[0,3000],ges:[0,1000],annee:[1400,2100],pieces:[1,100],chambres:[0,99],niveaux:[1,120],etage:[-5,120],lots:[1,50000],cout_min:[0,100000],cout_max:[0,100000],hauteur:[1,350],logements:[1,50000],emprise_m2:[1,200000],rayon:[20,20000]};
 for(const [k,[lo,hi]] of Object.entries(ranges))if(has(input[k])){
  const n=Number(String(input[k]).replace(',','.'));
  if(!Number.isFinite(n)||n<lo||n>hi)throw error('Valeur incorrecte pour « '+k.replaceAll('_',' ')+' » ('+lo+' à '+hi+').');
  p[k]=n;
 }
 for(const k of ['classe_dpe','classe_ges'])if(/^[A-G]$/.test(input[k]||''))p[k]=input[k];
 for(const k of ['garage','piscine','dependance','plain_pied','mitoyenne','sous_sol'])if(typeof input[k]==='boolean')p[k]=input[k];
 for(const k of ['chauffage','orientation','secteur'])if(typeof input[k]==='string'&&input[k].trim())p[k]=input[k].trim().slice(0,120);
 if(p.cout_max<p.cout_min)throw error('Le coût minimum dépasse le maximum.');
 if(input.numero_dpe){
  p.numero_dpe=String(input.numero_dpe).toUpperCase().replace(/\s/g,'');
  if(!/^[A-Z0-9]{10,16}$/.test(p.numero_dpe))throw error('Numéro de DPE invalide.');
 }
 if(input.date_dpe){
  if(!/^\d{4}-\d\d-\d\d$/.test(input.date_dpe))throw error('Date du diagnostic invalide.');
  p.date_dpe=input.date_dpe;
 }
 if(input.reference){
  let ref=String(input.reference).toUpperCase().replace(/[\s.-]/g,'');
  const short=ref.match(/^([A-Z]{1,2})(\d{1,4})$/);
  if(short)ref=code+'000'+short[1].padStart(2,'0')+short[2].padStart(4,'0');
  if(!ref.startsWith(code)||!/^[A-Z0-9]{14}$/.test(ref))throw error('Vérifiez la référence cadastrale et la commune.');
  p.reference=ref;
 }
 if(input.centre!=null){if(!point(input.centre))throw error('Point hors du secteur étudié.');p.centre=input.centre}
 if(input.zone!=null){if(!Array.isArray(input.zone)||input.zone.length<3||input.zone.length>120||!input.zone.every(point))throw error('Tracez une zone de 3 à 120 sommets.');p.zone=input.zone}
 if(p.rayon&&!p.centre)throw error('Positionnez le centre du rayon sur la carte.');
 if(type==='appartement')delete p.surface_terrain;
 if(type==='terrain')for(const k of ['surface_habitable','annee','energie','ges','classe_dpe','classe_ges','date_dpe','numero_dpe'])delete p[k];
 if(!p.reference&&!p.surface_terrain&&!p.surface_habitable&&!has(p.energie)&&!has(p.ges)&&!p.numero_dpe&&!p.centre&&!p.zone&&!p.date_dpe&&!p.annee&&!p.classe_dpe)throw error('Ajoutez une surface, un DPE, une référence ou une zone sur la carte.');
 const mode=input.mode||'pertinence';
 if(!['pertinence','surface','voisines'].includes(mode))throw error('Tri inconnu.');
 if(mode!=='pertinence'&&!p.surface_terrain)throw error('Ce tri nécessite une surface de terrain.');
 const tol=input.tolerance||'auto';
 if(tol!=='auto'&&!Object.hasOwn(thresholds,tol))throw error('Tolérance invalide.');
 const t=p.surface_terrain||0;
 const tolerance=tol==='auto'?Math.max(10,t*.1):thresholds[tol]*(tol.endsWith('%')?t:1);
 return {code,p,mode,tolerance,limit:Math.min(20,Math.max(1,parseInt(input.limit)||10)),offset:Math.min(200000,Math.max(0,parseInt(input.offset)||0))};
}
function distance([x,y],[a,b]){
 return Math.round(111195*Math.hypot((a-x)*Math.cos((y+b)*Math.PI/360),b-y));
}
function inside([x,y],ring){
 let yes=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
 }
 return yes;
}
function within(p,r){
 return (!p.centre||!p.rayon||distance(p.centre,[r.x,r.y])<=p.rayon)&&(!p.zone||inside([r.x,r.y],p.zone));
}
function areaQuery(p){
 const args=[],filters=[];
 if(p.zone){
  const xs=p.zone.map(q=>q[0]),ys=p.zone.map(q=>q[1]);
  filters.push('w<=? AND e>=? AND s<=? AND h>=?');args.push(Math.max(...xs),Math.min(...xs),Math.max(...ys),Math.min(...ys));
 }
 if(p.centre&&p.rayon){
  const [x,y]=p.centre,k=p.rayon/70000,l=p.rayon/110000;
  filters.push('w<=? AND e>=? AND s<=? AND h>=?');args.push(x+k,x-k,y+l,y-l);
 }
 return {args,sql:filters.length?' AND rowid IN (SELECT n FROM zone WHERE '+filters.join(' AND ')+')':''};
}
function priority(p,d){
 let v=0;
 if(p.numero_dpe===d.id)v+=100;
 for(const [a,b,t,w] of [[p.energie,d.energie,2,12],[p.ges,d.ges,1,9],[p.surface_habitable,d.surface_m2,2,11],[p.annee,d.annee,6,2],[p.etage,d.etage,2,1]]){
  if(has(a)&&has(b))v+=w/(1+Math.abs(a-b)/t);
 }
 if(p.date_dpe&&d.date===p.date_dpe)v+=10;
 if(p.type_bien===d.type_bien)v+=4;
 if(p.classe_dpe&&d.classe_dpe===p.classe_dpe)v+=6;
 if(p.classe_ges&&d.classe_ges===p.classe_ges)v+=3;
 if(p.centre&&d.position)v+=9/(1+distance(p.centre,d.position)/500);
 return v;
}
async function energy(code,p){
 if(p.type_bien==='terrain'||p.reference)return {docs:[],rows:[],warnings:[]};
 const data=await dpe.search(code,p),docs=data.diagnostics;
 docs.sort((a,b)=>priority(p,b)-priority(p,a)||String(b.date).localeCompare(String(a.date))||a.id.localeCompare(b.id));
 const links=await dpe.links(code,docs,{maxAddresses:28});
 const warnings=[...data.warnings,...links.warnings];
 if(!data.complete||!links.complete)warnings.push('DPE et bâtiments explorés en priorité sur les critères les plus proches. Couverture partielle.');
 return {docs,rows:links.candidats,warnings};
}
function fallback(db,p,docs,linked){
 // Le point BAN peut tomber sur la chaussée. On ne crée une piste de repli
 // que si le point est réellement à l'intérieur d'une parcelle de la commune.
 const used=new Set(linked.flatMap(g=>g.diagnostics.map(d=>d.id)));
 const test=db.prepare('SELECT id,geo FROM parcelle WHERE rowid IN (SELECT n FROM zone WHERE w<=? AND e>=? AND s<=? AND h>=?) LIMIT 12');
 for(const d of docs.slice(0,32)){
  if(used.has(d.id)||!point(d.position)||d.score_ban!=null&&d.score_ban<.6)continue;
  const [x,y]=d.position;
  for(const item of test.all(x,x,y,y)){
   const g=JSON.parse(item.geo);
   const sets=g.type==='Polygon'?[g.coordinates]:g.coordinates;
   if(sets.some(poly=>inside(d.position,poly[0])&&!poly.slice(1).some(ring=>inside(d.position,ring))))
    linked.push({id:item.id,adresse:d.adresse,ban:d.ban,methode_lien:'proximite',lien_ambigu:true,diagnostics:[d]});
  }
 }
}
function groups(db,q,seeds,warnings){
 const {mode,p,tolerance}=q;
 if(!p.surface_terrain||mode==='surface'||mode!=='voisines'&&!seeds.size)return [];
 const max=p.surface_terrain+tolerance;
 const area=areaQuery(p);
 const filter=r=>within(p,r);
 const parcels=db.prepare('SELECT id,m AS surface_m2,x,y FROM parcelle WHERE m>0 AND m<?'+area.sql).all(max,...area.args).filter(filter);
 if(parcels.length<2)return [];
 cad.neighbours(db);
 const edges=db.prepare('SELECT p.id a,q.id b,v.metres limite_m FROM voisin v JOIN parcelle p ON p.rowid=v.a JOIN parcelle q ON q.rowid=v.b WHERE p.m+q.m<=?').iterate(max);
 const r=assemblies(parcels,edges,p.surface_terrain,{seeds:mode==='voisines'?null:seeds,tolerance,maxStates:mode==='voisines'?400000:30000,maxResults:mode==='voisines'?3800:420});
 if(r.truncated)warnings.push('Nombreuses combinaisons possibles. Restreignez la zone pour approfondir les assemblages.');
 if(r.candidates.length)warnings.push('Une limite commune ne prouve ni une vente conjointe ni un même propriétaire.');
 return r.candidates;
}
async function compute(db,q,en,meta){
 const {p,code,mode,tolerance}=q,{docs,rows:links,warnings}=en;
 const one=db.prepare('SELECT id,m,x,y FROM parcelle WHERE id=?');
 const area=areaQuery(p),t=p.surface_terrain;
 let candidates=[];
 if(p.reference){
  const a=one.get(p.reference);if(a)candidates=[a];
 }else if(t){
  candidates=db.prepare('SELECT id,m,x,y FROM parcelle WHERE m BETWEEN ? AND ?'+area.sql+' ORDER BY ABS(m-?),id').all(t-tolerance,t+tolerance,...area.args,t);
 }else if(p.centre||p.zone){
  const near=area.sql?area:areaQuery({...p,rayon:500});
  candidates=db.prepare('SELECT id,m,x,y FROM parcelle WHERE m>0'+near.sql).all(...near.args);
 }
 candidates=candidates.filter(r=>within(p,r));
 if(p.centre)candidates.sort((a,b)=>(t?Math.abs(a.m-t)-Math.abs(b.m-t):0)||distance(p.centre,[a.x,a.y])-distance(p.centre,[b.x,b.y]));
 if(candidates.length>12000){warnings.push('12 000 pistes conservées. Précisez le secteur.');candidates.length=12000}
 fallback(db,p,docs,links);
 const byId=new Map(candidates.map(x=>[x.id,x]));
 const linked=new Map();
 const push=x=>{if(!linked.has(x.id))linked.set(x.id,[]);linked.get(x.id).push(x)};
 for(const x of links){
  const a=one.get(x.id);if(!a||!within(p,a))continue;
  if(mode==='surface'&&(!a.m||Math.abs(a.m-t)>tolerance))continue;
  byId.set(a.id,a);push(x);
 }
 const seeds=new Set(linked.keys());
 const check=candidates.filter(x=>!seeds.has(x.id)).slice(0,t&&p.surface_habitable&&p.energie==null?42:14).map(x=>x.id);
 const extra=dpe.byParcel(code,check);
 const sums=groups(db,q,seeds,warnings);
 const additional=await extra;
 warnings.push(...additional.warnings);
 if(p.surface_habitable&&t&&p.energie==null&&p.ges==null&&additional.out.length){
  try{
   const count=await dpe.diagnosticsAt(code,additional.out);
   if(count)for(const x of additional.out)if(x.diagnostics?.length){seeds.add(x.id);docs.push(...x.diagnostics)}
  }catch{warnings.push('Contrôle complémentaire des DPE par adresse indisponible.')}
 }
 for(const x of additional.out)push(x);
 if(!additional.complete)warnings.push('Caractéristiques de certains bâtiments indisponibles.');
 if(p.lots){
  const n=await dpe.lots([...links,...additional.out]).catch(()=>0);
  if(!n)warnings.push('Nombre total de lots non vérifié au registre des copropriétés.');
 }
 if(docs.length&&!seeds.size)warnings.push('Aucun DPE relié dans ce périmètre.');
 if(p.type_bien==='appartement')warnings.push('Le rapprochement porte sur un immeuble. Le lot reste à vérifier.');
 function *rows(){
  for(const a of [...byId.values(),...sums]){
   const ids=a.parcelles||[a.id];
   const options=ids.flatMap(id=>linked.get(id)||[]);
   // Pour la vue de rue uniquement, une dépendance ne doit pas masquer la maison.
   const facade=options.length?mainBuilding(options):null;
   const first=a.parcelles?one.get(ids[0]):a;
   const pos=[first.x,first.y];
   for(const g of options.length?options:[{}]){
    const distance_m=p.centre?distance(p.centre,pos):null;
    yield {...g,id:a.id,parcelles:ids,surface_m2:a.parcelles?a.surface_m2:a.m,centre:pos,distance_m,
     lien_ambigu:!!(g.lien_ambigu||a.assemblage),dans_zone:p.zone?true:null,
     parcelle_liee:g.id||null,assemblage:ids.length>1,cible_facade:g.diagnostics?.length&&g.batiment?null:facade};
   }
  }
 }
 const sorted=rank(p,rows(),mode);
 if(!p.surface_terrain&&!p.centre&&!p.zone&&!p.reference&&sorted.length&&!sorted[0].diagnostic_id)warnings.push('Aucun rapprochement énergétique vérifiable.');
 const sources=['Cadastre DGFiP / Etalab'];
 if(docs.length)sources.push('DPE ADEME');
 if(links.length||additional.out.length)sources.push('BAN');
 if(links.some(x=>x.batiment_id)||additional.out.length)sources.push('BDNB CSTB');
 if(sorted.some(x=>x.lots))sources.push('RNIC');
 return {sorted,warnings:[...new Set(warnings)],diagnostics_lus:new Set(docs.map(x=>x.id)).size,liaisons:seeds.size,sources,charge:meta.charge};
}
async function search(input){
 const start=Date.now(),q=validate(input);
 const {p,code,mode,tolerance,offset,limit}=q;
 const key=JSON.stringify([code,p,mode,tolerance]);
 const hit=cache.get(key);
 const cached=hit&&hit.until>Date.now();
 const [idx,en]=await Promise.all([cad.prepare(code),cached?null:energy(code,p)]);
 const {db,meta,stale}=idx;
 try{
  const v=cached?hit.value:await compute(db,q,en,meta);
  const {sorted,warnings,...rest}=v;
  if(!cached&&sorted.length){
   // Borne aussi la somme des classements retenus, pas seulement leur nombre.
   cache.set(key,{value:v,until:Date.now()+10*60000});
   let n=0;
   for(const [k,entry] of [...cache].reverse()){
    n+=entry.value.sorted.length;
    if(n>16500||cache.size>16&&k===cache.keys().next().value||entry.until<Date.now())cache.delete(k);
   }
  }
  const classe=classer(sorted,mode,input.retour_classement);
  const page=classe.slice(offset,offset+limit).map((r,i)=>{
   const d=r.diagnostics[0],components=r.parcelles.map(id=>cad.shape(db,id)).filter(Boolean);
   const address=d?.adresse||r.adresse||null;
   const single=!r.assemblage&&r.parcelles_batiment?.length===1;
   const ces=single&&r.emprise_m2>0&&r.surface_m2>0?Math.round(r.emprise_m2/r.surface_m2*1000)/10:null;
   return {...r,adresse:address,ban:d?.ban||r.ban||null,annee:r.annee??d?.annee??null,ces:ces!=null&&ces<=100?ces:null,
    code_insee:code,rang:offset+i+1,composants:components};
  });
  return {statut:'disponible',code_insee:code,cadastre_importe:+meta.count,millesime:meta.version||meta.charge,
   candidats:page,total:sorted.length,offset_suivant:offset+page.length<sorted.length?offset+page.length:null,
   duree_ms:Date.now()-start,cache:!!cached,exhaustif:false,...rest,
   avertissements:stale?[...warnings,'Actualisation impossible. Dernier cadastre en cache.']:warnings,
   avertissement:'Résultats indicatifs. Le score mesure la concordance et la couverture des critères.'};
 }finally{db.close()}
}
async function shapes(input){
 const code=String(input.code_insee),ids=input.ids;
 if(!/^(44|85)\d{3}$/.test(code)||!Array.isArray(ids)||ids.length<1||ids.length>4||!ids.every(id=>typeof id==='string'&&id.startsWith(code)&&/^[A-Z0-9]{14}$/.test(id)))throw error('Parcelles invalides.');
 const {db}=await cad.prepare(code);
 try{return {parcelles:[...new Set(ids)].map(id=>cad.shape(db,id)).filter(Boolean)}}finally{db.close()}
}
module.exports={search,shapes,validate,distance,inside,priority};
