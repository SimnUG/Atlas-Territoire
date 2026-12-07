'use strict';
/* PARCELLE RADAR — lecture respectueuse de liens publics et de textes d'annonces.
 * Aucune donnée fictive; pas de contournement de protections Leboncoin.
 * Anti-SSRF : seule une URL canonique Leboncoin est autorisée; aucun redirect.
 */
const MAX_HTML=1_800_000;
const CACHE=new Map(),TTL=15*60*1000;
const FIELD_NAMES=['commune','code_postal','type_bien','surface_terrain_m2',
 'surface_habitable_m2','pieces','annee_construction','classe_dpe','classe_ges',
 'consommation_kwh_m2_an','emissions_kgco2_m2_an','cout_energie_min_eur',
 'cout_energie_max_eur','piscine','titre','prix_eur'];
const blank=()=>Object.fromEntries(FIELD_NAMES.map(k=>[k,null]));
function normalizeUrl(value){
 let u;
 try{u=new URL(String(value||'').trim())}catch{throw Object.assign(Error('Lien d’annonce invalide'),{status:422})}
 if(u.protocol!=='https:'||!['leboncoin.fr','www.leboncoin.fr'].includes(u.hostname.toLowerCase())||
  u.port||u.username||u.password||!/^(\/ad\/ventes_immobilieres\/\d{8,12})\/?$/.test(u.pathname))
  throw Object.assign(Error('Seules les URL HTTPS canoniques des annonces immobilières Leboncoin sont prises en charge pour la lecture automatique.'),{status:422});
 const id=u.pathname.match(/(\d{8,12})\/?$/)[1];
 return {id,url:'https://www.leboncoin.fr/ad/ventes_immobilieres/'+id};
}
function decode(s){
 return String(s||'').replace(/&(amp|quot|apos|lt|gt|nbsp|#39|#x27|#(\d+));/gi,(_,named,num)=>{
  if(named.toLowerCase()==='amp')return '&';
  if(named.toLowerCase()==='quot')return '"';
  if(named.toLowerCase()==='apos'||named.toLowerCase()==='#39'||named.toLowerCase()==='#x27')return "'";
  if(named.toLowerCase()==='lt')return '<';
  if(named.toLowerCase()==='gt')return '>';
  if(named.toLowerCase()==='nbsp')return ' ';
  if(num){const v=Number(num);return v>31&&v<1114112?String.fromCodePoint(v):' '}
  return ' ';
 });
}
function clean(s){return decode(String(s||'').replace(/<[^>]*>/g,' ').replace(/[\u00A0\u202F]/g,' ')).replace(/\s+/g,' ').trim()}
function number(s){
 const val=String(s||'').replace(/[\u00A0\u202F ]/g,'').replace(',','.');
 if(!/^\d+(?:\.\d+)?$/.test(val))return null;
 const n=Number(val);return Number.isFinite(n)?n:null;
}
function metric(text,patterns,min,max){
 for(const pattern of patterns){
  const found=String(text||'').match(pattern);
  if(!found)continue;
  const n=number(found[1]);
  if(n!==null&&n>=min&&n<=max)return n;
 }
 return null;
}
function selectType(text){
 const prefix=String(text||'').slice(0,200);
 if(/\bterrain\b/i.test(prefix)&&!/maison|appartement|villa/i.test(prefix))return 'terrain';
 if(/\bmaison|villa|pavillon\b/i.test(prefix))return 'maison';
 if(/\bappartement|studio\b/i.test(prefix))return 'appartement';
 return null;
}
function extractText(text){
 const value=clean(text).slice(0,45000),out=blank();
 out.type_bien=selectType(value);
 out.surface_terrain_m2=metric(value,[
  /(?:surface\s+(?:totale\s+du\s+)?terrain|terrain|parcelle|jardin)\s*(?::|de|d['’]|environ|est de)?\s*([\d\s.,]+)\s*m(?:²|2|ètres?\s*carrés?)/i,
  /([\d\s.,]+)\s*m(?:²|2)\s+de\s+terrain/i
 ],20,200000);
 out.surface_habitable_m2=metric(value,[
  /(?:surface\s+habitable|surface\s+loi\s+carrez|habitable)\s*(?::|de|d['’])?\s*([\d\s.,]+)\s*m(?:²|2)/i,
  /(?:maison|appartement|studio)\s+\d{1,2}\s*pièces?\s+([\d\s.,]+)\s*m(?:²|2)/i,
  /(?:maison|appartement|studio)\s*(?:de|d['’])?\s*([\d\s.,]+)\s*m(?:²|2)/i
 ],8,2500);
 out.pieces=metric(value,[
  /(?:nombre\s+de\s+pièces?|pièces?)\s*(?::|de|d['’])?\s*(\d{1,2})/i,
  /(\d{1,2})\s+pièces?\b/i
 ],1,40);
 out.annee_construction=metric(value,[
  /(?:année\s+de\s+construction|construit(?:e)?\s+en|construction)\s*(?::|en|de)?\s*((?:18|19|20)\d{2})/i
 ],1800,2035);
 out.consommation_kwh_m2_an=metric(value,[
  /(?:consommation\s+(?:d['’])?énergie(?:\s+primaire)?|DPE\s*[:\-]?\s*consommation)\s*(?::|de)?\s*([\d\s.,]+)\s*kWh/i,
  /(\d{2,4})\s*kWh\s*\/\s*m(?:²|2)\s*\/\s*an/i
 ],1,1600);
 out.emissions_kgco2_m2_an=metric(value,[
  /(?:émissions?\s+de\s+GES|émissions?\s+(?:de\s+)?(?:gaz|CO2)|GES\s*[:\-]?\s*émissions?)\s*(?::|de)?\s*([\d\s.,]+)\s*kg/i
 ],0,600);
 const dpe=value.match(/(?:classe\s+[ée]nergie(?:tique)?|[ée]tiquette\s+[ée]nergie|DPE)\s*[:\-]?\s*([A-G])\b/i);
 if(dpe)out.classe_dpe=dpe[1].toUpperCase();
 const ges=value.match(/(?:classe\s+GES|[ée]tiquette\s+GES|GES)\s*[:\-]?\s*([A-G])\b/i);
 if(ges)out.classe_ges=ges[1].toUpperCase();
 out.prix_eur=metric(value,[/(?:prix(?:\s+de\s+vente)?|prix\s+du\s+bien)\s*[:\-]?\s*([\d\s.,]+)\s*€/i],1000,100000000);
 const zipCity=value.match(/\b(44\d{3}|85\d{3})\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’\-\s]{2,45}?)(?=\s*(?:·|\||,|\.|Terrain|Maison|Appartement|Voir le plan|$))/i);
 if(zipCity){out.code_postal=zipCity[1];out.commune=zipCity[2].trim()}
 if(/\bsans\s+piscine\b/i.test(value))out.piscine=false;
 else if(/\bavec\s+piscine\b/i.test(value))out.piscine=true;
 return out;
}
function parseMeta(html){
 const tags=[...String(html||'').matchAll(/<meta\b[^>]*>/gi)].slice(0,180);
 const get=tag=>(tag.match(/\b(?:property|name)\s*=\s*(["'])(.*?)\1/i)||[])[2]||'';
 const val=tag=>(tag.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i)||[])[2]||'';
 const data={};
 for(const m of tags){const name=get(m[0]).toLowerCase();if(name&&val(m[0]))data[name]=decode(val(m[0]))}
 return data;
}
function collectLd(root,objects=[],depth=0){
 if(depth>4||objects.length>70||!root||typeof root!=='object')return objects;
 if(Array.isArray(root)){for(const item of root.slice(0,30))collectLd(item,objects,depth+1);return objects}
 objects.push(root);
 for(const key of ['@graph','mainEntity','itemListElement','offers','itemOffered'])
  if(root[key])collectLd(root[key],objects,depth+1);
 return objects;
}
function htmlData(html){
 const meta=parseMeta(html);
 const title=meta['og:title']||clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 const description=meta['og:description']||meta.description||'';
 const ld=[];
 for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{collectLd(JSON.parse(m[1].trim()),ld)}catch{}if(ld.length>90)break;
 }
 let loc=null;
 for(const object of ld){
  const addr=object?.address||object?.location?.address||object?.itemOffered?.address;
  if(addr?.addressLocality){
   loc={commune:String(addr.addressLocality),code_postal:String(addr.postalCode||'')};
   break;
  }
 }
 const merged=extractText([title,description,...ld.map(x=>typeof x.description==='string'?x.description:'')].join(' · '));
 if(loc?.commune)merged.commune=loc.commune;
 if(/^44\d{3}$|^85\d{3}$/.test(loc?.code_postal||''))merged.code_postal=loc.code_postal;
 if(title)merged.titre=title.slice(0,180);
 if(!merged.prix_eur){
  for(const x of ld){const n=number(x.offers?.price||x.price);
   if(n&&n>=1000){merged.prix_eur=n;break}}
 }
 const fields=Object.entries(merged).filter(([k,v])=>v!==null&&v!==''&&k!=='titre');
 return {champs:merged,nombre_champs:fields.length};
}
function validExtracted(data){
 const c=data.champs||blank();
 return Object.fromEntries(FIELD_NAMES.map(k=>[k,c[k]??null]));
}
async function fromUrl(raw){
 const target=normalizeUrl(raw);
 const cached=CACHE.get(target.id);
 if(cached?.expires>Date.now())return cached.promise;
 const task=(async()=>{
  let response;
  try{
   response=await fetch(target.url,{redirect:'manual',
    signal:AbortSignal.timeout(10500),
    headers:{Accept:'text/html,application/xhtml+xml',
     'User-Agent':'AtlasTerritoires/1.0 (analyse des annonces publiques; pas de contournement)'}});
  }catch(e){return {statut:'lecture_indisponible',lien:target.url,identifiant:target.id,
    champs:blank(),message:'Le site d’annonces n’a pas pu être contacté. Collez le texte de la fiche ou saisissez ses critères.'}}
  if(!response.ok||response.status>=300&&response.status<400)
   return {statut:'lecture_indisponible',lien:target.url,identifiant:target.id,
    champs:blank(),message:'Leboncoin refuse ou ne fournit pas la lecture automatique (HTTP '+response.status+'). Collez les caractéristiques de l’annonce ; aucune information ne sera inventée.'};
  const mime=response.headers.get('content-type')||'';
  if(!mime.includes('text/html'))return {statut:'lecture_indisponible',lien:target.url,
    identifiant:target.id,champs:blank(),message:'Le serveur n’a pas renvoyé une page HTML exploitable.'};
  if(Number(response.headers.get('content-length'))>MAX_HTML)
   return {statut:'lecture_indisponible',lien:target.url,identifiant:target.id,
    champs:blank(),message:'La page est trop volumineuse pour une lecture limitée.'};
  let source;
  try{const buffer=await response.arrayBuffer();
   if(buffer.byteLength>MAX_HTML)throw Error('trop volumineuse');
   source=new TextDecoder('utf-8').decode(buffer);
  }catch{return {statut:'lecture_indisponible',lien:target.url,identifiant:target.id,
    champs:blank(),message:'La page ne peut pas être décodée dans la limite autorisée.'}}
  const parsed=htmlData(source);
  const fields=validExtracted(parsed);
  if(!fields.commune&&!fields.surface_terrain_m2&&!fields.surface_habitable_m2)
   return {statut:'lecture_indisponible',lien:target.url,identifiant:target.id,
    champs:blank(),message:'La page reçue ne contient pas les caractéristiques vérifiables du bien. Saisie manuelle nécessaire.'};
  return {statut:'lecture_partielle',lien:target.url,identifiant:target.id,
   champs:fields,nombre_champs:parsed.nombre_champs,
   message:'Informations publiques détectées : vérifiez chaque champ. La commune et les surfaces sont à confirmer avant recherche.'};
 })();
 CACHE.set(target.id,{promise:task,expires:Date.now()+65000});
 try{const result=await task;CACHE.set(target.id,{promise:Promise.resolve(result),expires:Date.now()+TTL});
  while(CACHE.size>30)CACHE.delete(CACHE.keys().next().value);
  return result;
 }catch(error){CACHE.delete(target.id);throw error}
}
module.exports={normalizeUrl,extractText,htmlData,fromUrl,blank};
