'use strict';
// Moteur pur : aucun appel réseau, aucun identifiant réel prédéfini.
// Les diagnostics et caractéristiques doivent provenir de liens validés
// dans le référentiel ; une donnée absente n'est jamais assimilée à zéro.
const weights={
 maison:{terrain:30,diagnostic:30,geographie:20,batiment:15,equipements:5},
 appartement:{diagnostic:45,geographie:20,batiment:30,equipements:5},
 terrain:{terrain:65,geographie:35}
};
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const clamp=v=>Math.max(0,Math.min(1,v));
function numeric(a,b,abs=1,rel=0){
 a=num(a);b=num(b);if(a===null||b===null)return null;
 const tolerance=Math.max(abs,Math.abs(a)*rel);
 return clamp(1-Math.max(0,Math.abs(a-b)-tolerance)/Math.max(tolerance*4,1));
}
function categorical(a,b){
 return a===null||a===undefined||a===''||b===null||b===undefined||b===''?null:
 String(a).trim().toLowerCase()===String(b).trim().toLowerCase()?1:0;
}
function group(entries){
 const usable=entries.filter(e=>e[1]!==null);
 return usable.length?{value:usable.reduce((n,e)=>n+e[1],0)/usable.length,preuves:entries}:null;
}
function diagnostic(p,d){
 return group([
 ['energie',numeric(p.energie,d.energie,1,.015)??categorical(p.classe_dpe,d.classe_dpe)],
 ['ges',numeric(p.ges,d.ges,1,.03)??categorical(p.classe_ges,d.classe_ges)],
 ['surface diagnostiquee',numeric(p.surface_habitable,d.surface_m2,2,.03)],
 ['cout minimum',numeric(p.cout_min,d.cout_min,30,.05)],
 ['cout maximum',numeric(p.cout_max,d.cout_max,30,.05)]
 ]);
}
function score(profile,candidate){
 const p=profile,c=candidate,w=weights[p.type_bien]||weights.maison;
 const diagnostics=(c.diagnostics||[]).map(d=>({d,g:diagnostic(p,d)})).filter(x=>x.g)
 .sort((a,b)=>(b.g.value*Math.sqrt(b.g.preuves.filter(e=>e[1]!==null).length))-(a.g.value*Math.sqrt(a.g.preuves.filter(e=>e[1]!==null).length)));
 const chosen=diagnostics[0];
 const groups={
  terrain:group([['surface cadastrale',numeric(p.surface_terrain,c.surface_m2,5,.02)]]),
  diagnostic:chosen?.g||null,
  geographie:group([['secteur',categorical(p.secteur,c.secteur)]]),
  batiment:group([
   ['année',numeric(p.annee,c.annee,2,0)],
   ['surface habitable',chosen?null:numeric(p.surface_habitable,c.surface_habitable,2,.03)],
   ['pièces',numeric(p.pieces,c.pieces,.1,0)],
   ['niveaux',numeric(p.niveaux,c.niveaux,.1,0)],
   ['étage',numeric(p.etage,c.etage??chosen?.d.etage,.1,0)],
   ['lots',numeric(p.lots,c.lots,1,.02)],
   ['type de bien',categorical(p.type_bien,c.type_bien)]
  ]),
  equipements:group([['piscine',categorical(p.piscine,c.piscine)],['garage',categorical(p.garage,c.garage)]])
 };
 let known=0,weighted=0;
 const preuves=[],manquants=[],concordants=[],divergents=[];
 for(const [key,weight] of Object.entries(w)){
  const g=groups[key];
  if(!g){manquants.push(key);continue}
  known+=weight;weighted+=weight*g.value;
  for(const [critere,value] of g.preuves){
   if(value===null)continue;
   const item={famille:key,critere,concordance:Math.round(value*100)};
   preuves.push(item);
   if(value>=.95)concordants.push(critere);
   if(value<=.25)divergents.push(critere);
  }
 }
 const coverage=known/100,agreement=known?weighted/known:0;
 return {score:Math.round(100*agreement*Math.sqrt(coverage)),concordance:Math.round(100*agreement),
  couverture:Math.round(100*coverage),preuves,manquants,concordants,divergents,
  diagnostic_id:chosen?.d.id||null};
}
function rank(profile,candidates,mode='pertinence'){
 const target=num(profile.surface_terrain);
 const delta=c=>target===null||num(c.surface_m2)===null?Infinity:Math.abs(target-c.surface_m2);
 const uniq=new Map();
 for(const c of candidates){
  if(!c||!c.id)continue;
  const item={...c,...score(profile,c),ecart_m2:delta(c)===Infinity?null:delta(c)};
  const previous=uniq.get(c.id);
  if(!previous||item.score>previous.score)uniq.set(c.id,item);
 }
 const rows=[...uniq.values()].filter(c=>mode!=='surface'||(c.parcelles||[c.id]).length===1);
 return rows.sort((a,b)=>(mode==='surface'||mode==='voisines'?(delta(a)-delta(b)||0):0)||
 b.score-a.score||b.couverture-a.couverture||String(a.id).localeCompare(String(b.id)));
}
// Enumération bornée d'assemblages contigus à partir d'une table de voisinage
// déjà vérifiée géométriquement. Une contiguïté ne prouve pas une propriété commune.
function assemblies(parcels,edges,target,{maxParcels=4,maxStates=50000}={}){
 target=num(target);if(target===null||target<=0)return {candidates:[],truncated:false};
 const byId=new Map(parcels.filter(p=>num(p.surface_m2)>0).map(p=>[p.id,p]));
 const neighbors=new Map();
 for(const e of edges){
  if(!(num(e.limite_m)>0)||!byId.has(e.a)||!byId.has(e.b)||e.a===e.b)continue;
  for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){
   if(!neighbors.has(a))neighbors.set(a,new Set());neighbors.get(a).add(b);
  }
 }
 const seen=new Set(),out=[];
 const low=target-Math.max(10,target*.1),high=target+Math.max(10,target*.1);
 let truncated=false;
 function visit(ids,total){
  if(truncated||total>high)return;
  ids=ids.slice().sort();const key=ids.join('+');if(seen.has(key))return;
  if(seen.size>=maxStates){truncated=true;return}seen.add(key);
  if(ids.length>1&&total>=low)out.push({id:key,parcelles:ids,surface_m2:total,
    assemblage_a_confirmer:true});
  if(ids.length>=maxParcels)return;
  const next=new Set(ids.flatMap(id=>[...(neighbors.get(id)||[])]));
  for(const id of next)if(!ids.includes(id))visit([...ids,id],total+Number(byId.get(id).surface_m2));
 }
 for(const p of byId.values()){visit([p.id],Number(p.surface_m2));if(truncated)break}
 return {candidates:out,truncated};
}
module.exports={numeric,categorical,score,rank,assemblies};
