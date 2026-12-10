'use strict';
const base=require('./parcelle-radar-annonce');
const HOSTS=new Set(['leboncoin.fr','seloger.com','bienici.com','ouestfrance-immo.com','logic-immo.com','immobilier.notaires.fr','pap.fr','orpi.com','iadfrance.fr','century21.fr','laforet.com','nestenn.com','safti.fr','optimhome.com','capifrance.fr','foncia.com','guy-hoquet.com']);
function safeUrl(raw){
 let u;try{u=new URL(String(raw||'').trim())}catch{throw Object.assign(Error('Lien invalide.'),{status:422})}
 const host=u.hostname.replace(/^www\./,'').toLowerCase();
 if(u.protocol!=='https:'||u.port||u.username||u.password||!HOSTS.has(host))
  throw Object.assign(Error('Portail non pris en charge automatiquement. Utilisez le texte de l’annonce.'),{status:422});
 if(u.pathname.length>500||!u.pathname||u.pathname==='/')throw Object.assign(Error('Lien vers une annonce requis.'),{status:422});
 // Aucun suivi publicitaire ni jeton de compte n'est conservé.
 u.search='';u.hash='';
 return u;
}
const num=s=>{const n=Number(String(s??'').replace(/[\u00a0\u202f ]/g,'').replace(',','.'));return s===null||s===undefined||s===''||!Number.isFinite(n)?null:n};
function parseText(raw){
 const value=String(raw||'').slice(0,60000);
 const c=base.extractText(value);
 const out={type_bien:c.type_bien,commune:c.commune,code_postal:c.code_postal,
  surface_terrain:c.surface_terrain_m2,surface_habitable:c.surface_habitable_m2,
  pieces:c.pieces,annee:c.annee_construction,energie:c.consommation_kwh_m2_an,ges:c.emissions_kgco2_m2_an,
  classe_dpe:c.classe_dpe,classe_ges:c.classe_ges,piscine:c.piscine};
 const find=(patterns,lo,hi)=>{
  for(const re of patterns){const m=value.match(re),n=num(m?.[1]);if(n!==null&&n>=lo&&n<=hi)return n}return null;
 };
 out.energie??=find([/\b(\d{1,4}(?:[.,]\d+)?)\s*kWh\s*(?:EP\s*)?\/\s*m[²2]\s*\/\s*an/i,/\bDPE\s*[:=]\s*(\d{1,4})\b/i],0,1600);
 out.ges??=find([/\b(\d{1,3}(?:[.,]\d+)?)\s*kg\s*(?:CO[₂2]|eqCO2)\s*\/\s*m[²2]\s*\/\s*an/i,/\bGES\s*[:=]\s*(\d{1,3})\b/i],0,600);
 out.etage=find([/\b(\d{1,2})(?:er|e|ème)?\s*[ée]tage/i,/[ée]tage\s*[:=]\s*(\d{1,2})/i],0,60);
 out.lots=find([/\b(\d[\d \u00a0\u202f]*)\s*lots?\b/i],1,10000);
 out.chambres=find([/\b(\d{1,2})\s*chambres?\b/i],1,50);
 out.niveaux=find([/\b(\d{1,2})\s*niveaux?\b/i],1,60);
 out.garage=/\bsans\s+(?:aucun\s+)?garage\b/i.test(value)?false:/\b(?:avec|un|d'un|d’un)\s+garage\b/i.test(value)?true:null;
 if(/\b(?:projet de construction|maison à construire|construction à réaliser)\b/i.test(value))out.projet_construction=true;
 return out;
}
function clean(s){return String(s||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&sup2;|&#178;/g,'²').replace(/&euro;/g,'€').replace(/\s+/g,' ').trim()}
function fromHtml(html){
 const first=base.htmlData(html).champs;
 const meta={type_bien:first.type_bien,commune:first.commune,code_postal:first.code_postal,
  surface_terrain:first.surface_terrain_m2,surface_habitable:first.surface_habitable_m2,
  pieces:first.pieces,annee:first.annee_construction,energie:first.consommation_kwh_m2_an,
  ges:first.emissions_kgco2_m2_an,classe_dpe:first.classe_dpe,classe_ges:first.classe_ges,piscine:first.piscine};
 // La fiche principale est privilégiée. Ne pas lire toutes les annonces
 // recommandées en bas de page ni faire de supposition en cas d'ambiguïté.
 const primary=html.match(/<article\b[^>]*>([\s\S]{1,250000}?)<\/article>/i)?.[1]||'';
 const body=primary?parseText(clean(primary)):{};
 const conflicts=[];
 for(const [k,v] of Object.entries(body)){
  if(v===null||v===undefined)continue;
  if(meta[k]!==null&&meta[k]!==undefined&&meta[k]!==v)conflicts.push({champ:k,meta:meta[k],texte:v});
  else if(meta[k]===null||meta[k]===undefined)meta[k]=v;
 }
 return {champs:meta,conflits:conflicts};
}
async function fromUrl(raw,{fetcher=fetch}={}){
 const u=safeUrl(raw);
 let response;try{
  response=await fetcher(u,{signal:AbortSignal.timeout(12000),redirect:'manual',
   headers:{Accept:'text/html,application/xhtml+xml','User-Agent':'AtlasTerritoires/1.0 (lecture de fiches publiques)'}});
 }catch(e){return {statut:'lecture_indisponible',champs:{},message:'La page publique n’a pas répondu. Collez le texte de l’annonce.'}}
 if(!response.ok||!String(response.headers.get('content-type')).includes('html'))
  return {statut:'lecture_indisponible',champs:{},message:'Lecture automatique non disponible (HTTP '+response.status+'). Collez le texte de l’annonce.'};
 let size=0;const chunks=[];
 for await(const chunk of response.body){size+=chunk.length;if(size>2500000)return {statut:'lecture_indisponible',champs:{},message:'Page trop volumineuse. Collez le texte.'};chunks.push(Buffer.from(chunk))}
 const result=fromHtml(Buffer.concat(chunks).toString('utf8'));
 const count=Object.values(result.champs).filter(x=>x!==null&&x!==undefined&&x!=='').length;
 return {...result,statut:count?'lecture_partielle':'lecture_indisponible',source:u.hostname,
  message:count?'Vérifiez les critères extraits avant la recherche.':'Aucun critère fiable trouvé. Collez le texte de la fiche.'};
}
module.exports={safeUrl,parseText,fromHtml,fromUrl};
