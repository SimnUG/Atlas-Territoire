'use strict';
/* DVF 2026 : extraction de la ressource officielle tabulaire data.gouv.fr.
 * Les archives communales "latest/csv/{année}/communes" ne publient
 * actuellement que 2021–2025. En 2026 la source est le CSV national,
 * filtré côté serveur de data.gouv.fr par code_commune__exact.
 */
const DATASET='https://www.data.gouv.fr/api/1/datasets/demandes-de-valeurs-foncieres-geolocalisees/';
const FIXED='4fa87df4-ac08-447f-8460-2daed16c2cfb';
const SOURCE={nom:'DVF géolocalisées 2026 (1er semestre) — DGFiP / Etalab, API tabulaire data.gouv.fr',
 url:'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees',
 api:'https://tabular-api.data.gouv.fr/api/',
 couverture:'Janvier–juin 2026, livraison DGFiP octobre 2026 : semestre provisoire'};
let meta={id:FIXED,until:0},pending=null;
const memory=new Map();
async function resource(){
 if(meta.until>Date.now())return meta.id;
 if(pending)return pending;
 pending=(async()=>{
  try{
   const r=await fetch(DATASET,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(14000)});
   if(!r.ok)throw Error('catalogue HTTP '+r.status);
   const j=await r.json();
   const list=(j.resources||[]).filter(x=>{
    const title=String(x.title||'');
    const url=String(x.url||'');
    const format=String(x.format||'').toLowerCase();
    return /dvf[^\d]*2026/i.test(title)&&(/\.csv\.gz(?:[?#]|$)/i.test(url)||/csv\.gz/i.test(title)||format==='csv.gz'||format==='csv');
   });
   // En octobre, retenir la livraison du premier semestre 2026 et non une
   // archive ou un export toutes années. Le format API vaut parfois "csv".
   const selected=list.find(x=>/2026.*(?:semestre|s1|s01)/i.test(x.title||''))||list[0];
   if(selected?.id&&/^[0-9a-f-]{36}$/i.test(selected.id))meta={id:selected.id,until:Date.now()+86400000};
   else meta={id:FIXED,until:Date.now()+3600000};
  }catch(_){meta={id:FIXED,until:Date.now()+3600000}}
  return meta.id;
 })();
 try{return await pending}finally{pending=null}
}
async function request(url){
 // Une extraction nationale peut rencontrer une limitation temporaire de débit.
 // Réessayer uniquement les erreurs transitoires, jamais une ressource absente
 // ou un schéma de données invalide.
 for(let attempt=0;attempt<3;attempt++){
  let r;
  try{
   r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(22000)});
  }catch(e){
   if(attempt===2)throw e;
   await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));
   continue;
  }
  if(!r.ok){
   if([429,500,502,503,504].includes(r.status)&&attempt<2){
    await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
    continue;
   }
   let reason='';
   try{reason=(await r.text()).slice(0,250)}catch(_){}
   throw Error('API tabulaire DVF 2026 HTTP '+r.status+' '+reason);
  }
  const j=await r.json();
  if(!Array.isArray(j.data)||!j.meta||!Number.isFinite(Number(j.meta.total)))
   throw Error('Schéma de réponse API tabulaire DVF 2026 inattendu');
  return j;
 }
 throw Error('API tabulaire DVF 2026 indisponible après trois tentatives');
}
async function load(code){
 code=String(code||'').trim().toUpperCase();
 if(!/^(?:\d{5}|2[AB]\d{3})$/.test(code))throw Error('Code INSEE invalide');
 const key=code,old=memory.get(key);
 if(old?.until>Date.now())return old.promise;
 const promise=(async()=>{
  const id=await resource(),root='https://tabular-api.data.gouv.fr/api/resources/'+id+'/data/';
  let page=1,pageSize=200,all=[],lastTotal=null;
  while(true){
   const u=new URL(root);
   u.searchParams.set('code_commune__exact',code);
   u.searchParams.set('page_size',String(pageSize));
   u.searchParams.set('page',String(page));
   const j=await request(u);
   const total=Number(j.meta.total);
   if(total>60000)throw Error('Plus de 60 000 lignes DVF 2026 dans cette commune : extraction complète non disponible dans ce mode');
   if(lastTotal!==null&&total!==lastTotal)throw Error('Contenu DVF 2026 modifié pendant la pagination : requête à renouveler');
   lastTotal=total;
   const rows=j.data.filter(r=>String(r.code_commune||'').trim().toUpperCase()===code);
   if(rows.length!==j.data.length)throw Error('Le filtre code commune DVF 2026 a renvoyé des enregistrements hors commune');
   all.push(...rows);
   if(all.length>=total)break;
   if(!j.data.length||page>=300)throw Error('Pagination DVF 2026 incomplète pour '+code+' ('+all.length+'/'+total+')');
   page++;
  }
  return {annee:2026,code,lignes:all,disponible:true,source:SOURCE,
   couverture:'semestre_1',total_lignes:all.length};
 })();
 memory.set(key,{promise,until:Date.now()+3600000});
 if(memory.size>250)memory.delete(memory.keys().next().value);
 try{return await promise}catch(e){memory.delete(key);throw e}
}
module.exports={load,resource,SOURCE,FIXED};
