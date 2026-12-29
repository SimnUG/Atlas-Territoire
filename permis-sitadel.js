'use strict';
/*
 * Liste détaillée des autorisations d'urbanisme créant des logements.
 * Source : SDES, Sitadel, DiDo (actualisation mensuelle).
 * Filtre par code INSEE COMM et type PC uniquement; DP, PA, PD exclus.
 * La carte géocode uniquement les adresses BAN avec correspondance communale vérifiée.
 */
const RID='8b35affb-55fc-4c1f-915b-7750f974446a';
const API='https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles/'+RID+'/rows';
const SOURCE='https://www.data.gouv.fr/datasets/liste-des-permis-de-construire-et-autres-autorisations-durbanisme';
const FIELD='COMM';
const cache=new Map(), geoCache=new Map();
const now=()=>Date.now();
// Le ministère dépose l'édition du mois avant de l'ouvrir. Demander la dernière
// édition ouverte, sinon l'API refuse de répondre jusqu'à la date de diffusion.
const META=API.replace(/\/rows$/,'');
let edition=null;
const editionDe=mois=>({millesime:mois.toISOString().slice(0,7),
 // Une édition couvre les permis jusqu'à la fin du mois précédent.
 jusquau:new Date(mois-86400000).toISOString().slice(0,10)});
async function editionPubliee(){
 if(edition&&edition.until>now())return edition.value;
 const r=await fetch(META,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('DiDo SDES : édition inconnue, HTTP '+r.status);
 const d=await r.json(),m=/^(\d{4})-(\d{2})$/.exec(d.millesime||'');
 if(!m)throw Error('DiDo SDES : édition illisible');
 const ouverture=Date.parse(d.date_diffusion||d.published||0),ouverte=ouverture<=now();
 const value=editionDe(new Date(Date.UTC(+m[1],+m[2]-1-(ouverte?0:1),1)));
 edition={value,until:Math.min(now()+3600000,ouverte?Infinity:ouverture)};
 return value;
}
// Fiche de l'édition illisible : l'édition par défaut, puis les deux mois précédents.
async function editionsPossibles(errors){
 try{return [await editionPubliee()]}
 catch(e){
  errors.push(e.message);
  const d=new Date(now());
  return [null,...[1,2].map(k=>editionDe(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-k,1))))];
 }
}
const valid=c=>/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(String(c||''));
function val(row,key) {
 if(!row||typeof row!=='object')return null;
 const wanted=key.toLowerCase(),k=Object.keys(row).find(k=>k.toLowerCase()===wanted);
 return k===undefined?null:row[k];
}
function first(row,...keys){for(const k of keys){const v=val(row,k);if(v!==null&&v!==undefined&&String(v).trim()!=='')return v}return null}
function n(v) {
 if(v===null||v===undefined||v==='')return null;
 const v2=Number(String(v).replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
 return Number.isFinite(v2)?v2:null;
}
function date(v){
 if(!v)return null;
 const x=String(v).trim();
 let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(x);
 if(!m&&/^\d{8}$/.test(x))m=[null,x.slice(0,4),x.slice(4,6),x.slice(6,8)];
 if(!m)return null;
 const d=new Date(m[1]+'-'+m[2]+'-'+m[3]+'T12:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===m[1]+'-'+m[2]+'-'+m[3]?d.toISOString().slice(0,10):null;
}
// Certaines lignes Sitadel sont livrées avec des accents encodés plusieurs fois :
// « LOUËTRIE » arrive sous la forme « LOUA Ã U+0082 Â U+008B TRIE ». Le dernier
// caractère porte encore la lettre d'origine : la réparation est exacte, sans
// supposition. Toute autre suite de caractères est laissée telle quelle.
function accents(value){
 return String(value??'').replace(/A?\u00c3\u0082\u00c2([\u0080-\u00bf])/g,
   (_,last)=>String.fromCharCode(0x40+last.charCodeAt(0)));
}
function normalize(row,code){
 if(String(first(row,'COMM')||'').trim().padStart(5,'0')!==code)return null;
 if(String(first(row,'TYPE_DAU')||'').trim().toUpperCase()!=='PC')return null;
 const etat=String(first(row,'ETAT_DAU')||'');
 if(etat==='4')return null; // annulé
 const total=n(first(row,'NB_LGT_TOT_CREES'));
 const dateAut=date(first(row,'DATE_REELLE_AUTORISATION'));
 if(total===null||total<=0||!dateAut)return null;
 const id=String(first(row,'NUM_DAU')||'').trim();
 if(!id)return null;
 const ind=n(first(row,'NB_LGT_IND_CREES')),col=n(first(row,'NB_LGT_COL_CREES'));
 const typ=(ind!==null&&col!==null)?(ind>0&&col>0?'mixte':col>0?'appartements':'maisons'):(col!==null&&col>0?'appartements':ind!==null&&ind>0?'maisons':'inconnu');
 const doc=date(first(row,'DATE_REELLE_DOC')),daact=date(first(row,'DATE_REELLE_DAACT'));
 const status=etat==='6'||daact?'Terminé':etat==='5'||doc?'Commencé':'Autorisé';
 const name=accents(first(row,'DENOM_DEM')).trim();
 const num=String(first(row,'ADR_NUM_TER')||'').trim();
 const road=accents([first(row,'ADR_TYPEVOIE_TER'),first(row,'ADR_LIBVOIE_TER')].filter(Boolean).join(' ')).trim();
 const lieu=accents(first(row,'ADR_LIEUDIT_TER')).trim();
 const local=accents(first(row,'ADR_LOCALITE_TER')).trim();
 const addr=([num,road].filter(Boolean).join(' ')||lieu||local).trim();
 const pcs=['NB_LGT_1P','NB_LGT_2P','NB_LGT_3P','NB_LGT_4P','NB_LGT_5P','NB_LGT_6P_PLUS'].map(key=>n(first(row,key)));
 const cad=[1,2,3].map(i=>[first(row,'SEC_CADASTRE'+i),first(row,'NUM_CADASTRE'+i)].filter(Boolean).join(' ')).filter(Boolean);
 return {
  id,code_insee:code,annee:Number(dateAut.slice(0,4)),date_autorisation:dateAut,
  date_doc:doc,date_daact:daact,status,nombre:total,
  ind:ind??null,col:col??null,typologie:typ,pieces:pcs,
  demandeur:/^(secret|non communicable|anonyme)$/i.test(name)?null:name||null,
  adresse:addr||null,code_postal:String(first(row,'ADR_CODPOST_TER')||'').trim()||null,
  parcelles:cad,surface_terrain:n(first(row,'SUPERFICIE_TERRAIN')),
  source:'Sitadel — SDES'
 };
}
function extractArray(json){
 if(Array.isArray(json))return json;
 if(!json||typeof json!=='object')return null;
 const candidates=[json.rows,json.data,json.results,json.items,json.records,
  json.data?.rows,json.data?.data,json.data?.items,json.result?.rows,json.result?.data];
 for(const item of candidates)if(Array.isArray(item))return item;
 return null;
}
function asRecords(result){
 const records=extractArray(result);
 if(!records)return null;
 if(!Array.isArray(records[0]))return records;
 // Certaines réponses de tabulaire renvoient des valeurs en lignes-tableaux.
 const columns=(result?.columns||result?.metadata?.columns||result?.data?.columns||[])
  .map(c=>typeof c==='string'?c:c?.name||c?.id||c?.field);
 if(!columns.length)throw Error('Sitadel : lignes au format tableau sans noms de colonnes');
 return records.map(row=>Object.fromEntries(columns.map((name,i)=>[name,row[i]??null])));
}
const CSV_API='https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles/'+RID+'/csv';
function csvParse(input){
 const text=String(input||'').replace(/^\uFEFF/,'');
 const first=text.split(/\r?\n/,1)[0]||'';
 const sep=[';','\t',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
 const lines=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'){
   if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted;
  }else if(ch===sep&&!quoted){row.push(cell.trim());cell=''}
  else if((ch==='\n'||ch==='\r')&&!quoted){
   if(ch==='\r'&&text[i+1]==='\n')i++;
   row.push(cell.trim());if(row.some(v=>v!==''))lines.push(row);
   row=[];cell='';
  }else cell+=ch;
 }
 row.push(cell.trim());if(row.some(v=>v!==''))lines.push(row);
 const start=lines.findIndex(parts=>parts.some(v=>String(v).trim().toUpperCase()==='COMM')&&parts.some(v=>String(v).trim().toUpperCase()==='NUM_DAU'));
 if(start<0)throw Error('Sitadel : colonnes COMM / Num_DAU introuvables dans le CSV');
 const header=lines[start];
 return lines.slice(start+1).filter(parts=>parts.length>1).map(parts=>Object.fromEntries(header.map((h,i)=>[h,parts[i]??''])));
}
async function fetchPage(url){
 const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(21000)});
 if(!r.ok){
  const detail=await r.text().catch(()=>'');
  throw Object.assign(new Error('DiDo SDES : HTTP '+r.status+' '+detail.slice(0,200)),{status:r.status});
 }
 let data;
 try{data=await r.json()}catch(e){throw Error('DiDo : réponse JSON invalide : '+e.message)}
 const rows=asRecords(data);
 if(!rows)throw Error('DiDo : réponse sans tableau de permis ; clés : '+Object.keys(data||{}).slice(0,10).join(', '));
 return {rows,info:data};
}
async function retrieveRows(code,millesime){
 // L'API n'accepte que 10, 20, 50 ou 100 lignes par page.
 const pageSize=100,maxPages=400,raw=[],seenPages=new Set();
 let sourceRows=0,pages=0;
 for(let page=1;page<=maxPages;page++){
  const url=new URL(API);
  // Filtrer exclusivement par COMM sur le serveur : la colonne Type_DAU
  // (casse mixte) est ensuite filtrée dans normalize(), côté serveur Node.
  // Un filtre TYPE_DAU mal orthographié rendait l'API inexploitable.
  url.searchParams.set(FIELD,'eq:'+code);
  url.searchParams.set('page',String(page));
  url.searchParams.set('pageSize',String(pageSize));
  if(millesime)url.searchParams.set('millesime',millesime);
  const {rows,info}=await fetchPage(url);
  pages=page;
  if(!rows.length)break;
  const signature=JSON.stringify([rows.length,first(rows[0],'NUM_DAU'),first(rows.at(-1),'NUM_DAU')]);
  if(seenPages.has(signature))throw Error('DiDo : pagination répétée / incohérente');
  seenPages.add(signature);
  // Ne jamais compter les permis d'une autre commune si un filtre est ignoré.
  if(rows.some(r=>String(first(r,'COMM')||'').trim().toUpperCase().padStart(5,'0')!==code))
   throw Error('DiDo : le filtre COMM n’a pas été appliqué correctement');
  raw.push(...rows);
  sourceRows+=rows.length;
  const t=n(info?.total??info?.count??info?.pagination?.total??info?.meta?.total);
  const pagesTotal=n(info?.totalPages??info?.pagination?.totalPages??info?.meta?.pages);
  if(t!==null&&sourceRows>=t)break;
  if(pagesTotal!==null&&page>=pagesTotal)break;
  if(page===maxPages)throw Error('DiDo : pagination limitée avant le dernier permis');
 }
 return {rows:raw,pages,lignes_source:sourceRows,mode:'API DiDo (JSON)'};
}
async function retrieveCsv(code,millesime){
 const url=new URL(CSV_API);
 url.searchParams.set(FIELD,'eq:'+code);
 url.searchParams.set('withColumnName','true');
 url.searchParams.set('withColumnDescription','false');
 url.searchParams.set('withColumnUnit','false');
 if(millesime)url.searchParams.set('millesime',millesime);
 const response=await fetch(url,{signal:AbortSignal.timeout(55000),headers:{Accept:'text/csv, text/plain;q=0.9,*/*;q=0.5'}});
 if(!response.ok)throw Error('DiDo CSV : HTTP '+response.status);
 const buffer=await response.arrayBuffer();
 if(buffer.byteLength>22000000)throw Error('DiDo CSV : fichier trop volumineux, filtre communal non confirmé');
 let csv;try{csv=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}
 catch(_){csv=new TextDecoder('windows-1252').decode(buffer)}
 const rows=csvParse(csv);
 if(rows.some(r=>String(first(r,'COMM')||'').trim().toUpperCase().padStart(5,'0')!==code))
  throw Error('DiDo CSV : réponse non filtrée sur la commune');
 return {rows,pages:1,lignes_source:rows.length,mode:'API DiDo (CSV filtré)'};
}
async function retrieve(code){
 let out,lue=null;const errors=[];
 // Le CSV donne toute la commune en une demande ; les pages servent de secours.
 for(const e of await editionsPossibles(errors)){
  const refus=[];
  for(const voie of [retrieveCsv,retrieveRows]){
   try{
    const reponse=await voie(code,e?.millesime);
    if(!out||reponse.rows.length){out=reponse;lue=e}
    if(out.rows.length)break;
   }catch(error){refus.push(error.message)}
  }
  errors.push(...refus);
  // Une commune vide n'est acceptée que si les deux voies le confirment.
  if(out?.rows.length||(out&&!refus.length))break;
  out=undefined;
 }
 if(!out)throw Error('Sitadel inaccessible pour '+code+' : '+errors.join(' / '));
 const dossiers=[],seen=new Set();
 for(const row of out.rows){
  const obj=normalize(row,code);
  if(obj&&!seen.has(obj.id)){seen.add(obj.id);dossiers.push(obj)}
 }
 dossiers.sort((a,b)=>b.date_autorisation.localeCompare(a.date_autorisation)||a.id.localeCompare(b.id));
 // Des lignes communales existent sans aucun PC admissible : situation distincte d'une panne.
 const years=new Set(), uncertain=new Set();
 for(const row of out.rows){
  const day=date(first(row,'DATE_REELLE_AUTORISATION'));
  if(!day)continue;
  const year=Number(day.slice(0,4));years.add(year);
  if(String(first(row,'TYPE_DAU')||'').trim()==='PC'&&String(first(row,'ETAT_DAU'))!=='4'&&
   n(first(row,'NB_LGT_TOT_CREES'))===null)uncertain.add(year);
 }
 return {statut:'disponible',code_insee:code,dossiers,tous_dossiers:true,
  edition:lue?.millesime??null,jusquau:lue?.jusquau??null,
  annees_couvertes:[...years].filter(year=>!uncertain.has(year)).sort(),
  pages_consultees:out.pages,lignes_source:out.lignes_source,mode_acces:out.mode,
  message:dossiers.length?null:out.rows.length?
   'Le fichier officiel contient des dossiers dans cette commune, mais aucun permis de construire non annulé créant des logements.':
   'Aucun dossier Sitadel retourné pour cette commune.',
  source:{nom:'Sitadel — SDES, Ministère de la Transition écologique',
   url:SOURCE,api:API,date_recue:new Date().toISOString().slice(0,10),
   licence:'Licence Ouverte 2.0',
   note:'Permis de construire réels, hors DP et PC annulés ; les derniers mois sont provisoires.'}};
}
async function permits(code){
 code=String(code||'').trim().toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE communal invalide'),{status:400});
 const existing=cache.get(code);
 if(existing?.result&&existing.until>now())return existing.result;
 if(existing?.promise)return existing.promise;
 const promise=retrieve(code);
 cache.set(code,{promise,until:now()+120000});
 try{
  const result=await promise;
  cache.set(code,{result,until:now()+(result.dossiers.length?6:1)*3600000});
  if(cache.size>35)cache.delete(cache.keys().next().value);
  return result;
 }catch(e){cache.delete(code);throw e}
}
async function oneGeo(item,code,city){
 if(!item.adresse||item.adresse.length<6)return null;
 const key=code+'/'+item.id,existing=geoCache.get(key);
 if(existing&&existing.until>now())return existing.point;
 const postcode=item.code_postal||'';
 const query=[item.adresse,postcode,city].filter(Boolean).join(' ');
 const url=new URL('https://data.geopf.fr/geocodage/search');
 url.searchParams.set('q',query);
 url.searchParams.set('limit','3');
 try{
  const resp=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{Accept:'application/json'}});
  if(!resp.ok)return null;
  const json=await resp.json();
  const candidate=(json.features||[]).find(f=>{
   const p=f.properties||{},geoCode=String(p.citycode||p.cityCode||'');
   return geoCode===code&&Number(p.score)>=0.73&&
     Array.isArray(f.geometry?.coordinates)&&Number.isFinite(f.geometry.coordinates[0]);
  });
  const point=candidate?{id:item.id,lon:candidate.geometry.coordinates[0],lat:candidate.geometry.coordinates[1],
    precision:candidate.properties?.type||'adresse',score:candidate.properties?.score}:null;
  geoCache.set(key,{point,until:now()+7*24*3600000});
  if(geoCache.size>3000)geoCache.delete(geoCache.keys().next().value);
  return point;
 }catch(_){return null}
}
async function geocodes(code,ids,city){
 const data=await permits(code);
 const byId=new Set(ids.filter(v=>typeof v==='string'&&v.length<60).slice(0,120));
 const list=data.dossiers.filter(x=>byId.has(x.id)&&x.adresse).slice(0,120);
 const points=[];
 // Quatre requêtes parallèles évitent de surcharger le géocodeur public.
 for(let k=0;k<list.length;k+=4){
  const result=await Promise.all(list.slice(k,k+4).map(r=>oneGeo(r,code,city)));
  for(const p of result)if(p)points.push(p);
 }
 return {statut:'disponible',code_insee:code,points,non_geocodes:byId.size-points.length,
  source:{nom:'Géoplateforme — Base Adresse Nationale',url:'https://data.geopf.fr/geocodage/search'},
  note:'Seules les adresses avec code INSEE concordant et score de rapprochement suffisant sont placées.'};
}
module.exports={editionPubliee,oublier:()=>{edition=null;cache.clear()},permits,geocodes,normalize,extractArray,asRecords,csvParse,retrieveRows,retrieveCsv,n,date,valid,RID,API,CSV_API,SOURCE};
