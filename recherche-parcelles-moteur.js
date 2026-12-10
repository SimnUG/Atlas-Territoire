'use strict';
// Le score mesure un rapprochement de critères disponibles. Les inconnues
// ne sont jamais transformées en "non" ni en zéros, même pour l'étage.
const exists=x=>x!==null&&x!==undefined&&x!=='';
const number=x=>exists(x)&&Number.isFinite(+x)?Number(x):null;
const gap=(x,y)=>number(x)===null||number(y)===null?null:Math.abs(+x-y);
const eq=(a,b)=>Number(String(a).toLowerCase()===String(b).toLowerCase());
const decay=t=>(a,b)=>Math.max(0,1-Math.abs(a-b)/t);
// L'arrondi usuel au kWh entier et la décimale du GES ont plus de valeur
// discriminante qu'une simple appartenance à la même plage énergétique.
function numericEvidence(scale,tail){
 return (a,b)=>{
  const d=Math.abs(a-b);
  return Math.max(0,1-Math.min(d/scale,1)*.52-d/tail*.48);
 };
}
const weights={
 maison:{terrain:30,diagnostic:30,localisation:20,batiment:15,equipements:5},
 appartement:{diagnostic:49,localisation:20,batiment:26,equipements:5},
 terrain:{terrain:65,localisation:30,equipements:5}
};
function scoreOne(p,c,d){
 const type=p.type_bien||'maison',grid=weights[type],proof=[],missing=[],ok=[],different=[];
 let coverage=0,value=0,penalty=0;
 function family(name,title,fn){
  if(!grid[name])return;
  let available=0,asked=0,earned=0;
  function compare(label,a,b,weight=1,fn=eq,unit='',soft=false){
   if(!exists(a))return;
   asked+=weight;
   if(!exists(b)){missing.push(label);return}
   const sim=fn(a,b);
   if(!Number.isFinite(sim))return;
   available+=weight;earned+=weight*sim;
   proof.push({famille:name,critere:label,annonce:a,reference:b,unite:unit,concordance:Math.round(sim*100)/100});
   const delta=typeof a==='number'&&typeof b==='number'?Math.round((b-a)*100)/100:null;
   const labelGap=delta===null||delta===0?'':(' '+(delta>0?'+':'')+delta+(unit?' '+unit:''));
   if(sim===1)ok.push(label+(delta===0?' = '+a+(unit?' '+unit:''):''));
   else if(sim>=.55)ok.push(label+labelGap+' ≈');
   else different.push(label+labelGap);
   if(!soft&&sim===0)penalty+=Math.min(.045,weight*.005);
  }
  fn(compare);
  if(!available){if(asked||name==='diagnostic')missing.push(name);return}
  // Couverture par famille, avec réduction pour les champs non renseignés.
  const comparable=grid[name]*available/asked;
  coverage+=comparable;value+=comparable*earned/available;
 }
 family('terrain','Terrain',put=>put('Terrain',number(p.surface_terrain),number(c.surface_m2),5,(exists(p.energie)||p.numero_dpe||p.date_dpe)?decay(Math.max(35,p.surface_terrain*.2)):numericEvidence(Math.max(6,p.surface_terrain*.025),Math.max(30,p.surface_terrain*.16)),'m²'));
 family('diagnostic','Diagnostic',put=>{
  put('N° DPE',p.numero_dpe,d.id,22);
  for(const [key,cls,label,title,w,t] of [['energie','classe_dpe','Énergie','Classe DPE',8,20],['ges','classe_ges','GES','Classe GES',6,5]]){
   // La classe choisie prime. Valeur et classe partagent une seule enveloppe de poids.
   const both=exists(p[cls])&&exists(p[key]);
   put(title,p[cls],d[cls],both?w*.55:w);
   put(label,p[key],d[key],both?w*.45:w,type==='appartement'?numericEvidence(key==='energie'?3:1,Math.max(t,(p[key]||0)*.09)):decay(Math.max(t,(p[key]||0)*.09)),key==='energie'?'kWh/m²/an':'kgCO₂/m²/an');
  }
  put('Surface DPE',p.surface_habitable,d.surface_m2,7,numericEvidence(Math.max(1.6,p.surface_habitable*.055),Math.max(6,p.surface_habitable*.18)),'m²');
  put('Date DPE',p.date_dpe,d.date,5);
  put('Chauffage',p.chauffage,d.chauffage,1,(a,b)=>Number(String(b).toLowerCase().includes(String(a).toLowerCase())));
  const lo=p.cout_min,hi=p.cout_max;
  if(exists(lo)||exists(hi)){
   const mid=exists(lo)&&exists(hi)?(lo+hi)/2:(lo??hi);
   put('Coût annuel estimé',mid,d.cout,3,(_,v)=>{
    const dist=Math.max(0,(lo??0)-v,v-(hi??Infinity));
    return dist>0?Math.max(0,.65-dist/Math.max(180,mid*.4)):1-Math.min(.25,Math.abs(v-mid)/Math.max(100,mid));
   },'€',true);
  }
 });
 family('localisation','Localisation',put=>{
  if(exists(c.distance_m)&&p.centre)put('Distance au repère',0,c.distance_m,1,decay(p.rayon||2500),'m',true);
  else if(p.zone)put('Zone dessinée',true,c.dans_zone,1);
  else if(p.secteur)put('Secteur',p.secteur,c.adresse,1,(a,b)=>String(b).toLowerCase().includes(String(a).toLowerCase())?1:.4,'',true);
 });
 family('batiment','Bâtiment',put=>{
  put('Type',type,d.type_bien||c.type_bien,2);
  put('Année',p.annee,c.annee??d.annee,3,decay(16));
  put('Niveaux',p.niveaux,c.niveaux,2,decay(2));
  put('Pièces',p.pieces,c.pieces,2,decay(2));
  put('Chambres',p.chambres,c.chambres,1,decay(2));
  put('Étage',p.etage,d.etage,0.65,decay(5),'',true);
  put('Lots',p.lots,c.lots,1,decay(Math.max(4,(p.lots||0)*.15)),'',true);
  put('Emprise',p.emprise_m2,c.emprise_m2,2,decay(Math.max(20,(p.emprise_m2||0)*.25)),'m²');
  put('Hauteur',p.hauteur,c.hauteur,1,decay(3),'m');
  put('Logements',p.logements,c.logements,1,decay(Math.max(2,(p.logements||0)*.1)));
 });
 family('equipements','Équipements',put=>{
  for(const [k,l] of Object.entries({garage:'Garage',piscine:'Piscine',dependance:'Dépendance',sous_sol:'Sous-sol',mitoyenne:'Mitoyenneté',orientation:'Orientation',plain_pied:'Plain-pied'}))put(l,p[k],c[k]);
 });
 const ratio=coverage?value/coverage:0;
 const partial=(c.parcelles?.length||1)-1;
 const reliability=(c.lien_ambigu?.96:1)*(c.methode_lien==='proximite'?.91:1);
 // En l'absence de diagnostic chiffré, une surface habitable banale ne
 // suffit pas à supplanter les correspondances cadastrales exactes.
 const landGap=gap(p.surface_terrain,c.surface_m2);
 const weak=landGap!=null&&!p.numero_dpe&&!exists(p.energie)&&!exists(p.ges)&&!p.date_dpe;
 const scale=weak?.67+.33/(1+landGap/3):1;
 const result=Math.max(0,ratio*Math.sqrt(coverage/100)*reliability*scale-penalty-partial*.026);
 return {score:Math.round(result*1000)/10,couverture:Math.round(coverage),concordance:Math.round(ratio*100),
  ecart_m2:gap(p.surface_terrain,c.surface_m2),preuves:proof,concordants:ok,divergents:different,manquants:[...new Set(missing)],
  diagnostic_id:d.id??null,diagnostics:d.id?[d]:[]};
}
function score(p,c){
 const observations=c.diagnostics?.length?c.diagnostics:[{}];
 let best;
 for(const d of observations){
  const r=scoreOne(p,c,d);
  if(!best||r.score>best.score||r.score===best.score&&String(d.date||'')>String(best.diagnostics[0]?.date||''))best=r;
 }
 return best;
}
function compare(mode){
 return (a,b)=>{
  if(mode==='surface'||mode==='voisines'){
   const diff=(a.ecart_m2??Infinity)-(b.ecart_m2??Infinity);
   if(diff)return diff;
  }
  return b.score-a.score||b.couverture-a.couverture||
    ((a.ecart_m2??Infinity)-(b.ecart_m2??Infinity))||a.id.localeCompare(b.id);
 };
}
function rank(p,rows,mode='pertinence'){
 const byId=new Map(),cmp=compare(mode);
 for(const row of rows){
  if(mode==='surface'&&row.parcelles?.length>1)continue;
  const r={...row,...score(p,row)},old=byId.get(row.id);
  if(!old||cmp(r,old)<0)byId.set(row.id,r);
 }
 return [...byId.values()].sort(cmp);
}
// Exploration de composantes connexes. Toujours partir du plus petit identifiant.
// Le graphe représente des limites partagées, un sommet isolé est insuffisant.
function assemblies(parcels,edges,target,{maxStates=180000,maxParts=4,tolerance=Math.max(10,target*.1),seeds=null,maxResults=12000}={}){
 const upper=target+tolerance,lower=target-tolerance;
 const sizes=new Map(parcels.filter(x=>x.surface_m2>0&&x.surface_m2<upper).map(x=>[x.id,x.surface_m2]));
 const adj=new Map(),benefit=new Set(seeds||[]);
 for(const {a,b,limite_m} of edges){
  if(!(limite_m>.05)||a===b||!sizes.has(a)||!sizes.has(b)||sizes.get(a)+sizes.get(b)>upper)continue;
  if(!adj.has(a))adj.set(a,new Set());if(!adj.has(b))adj.set(b,new Set());
  adj.get(a).add(b);adj.get(b).add(a);
 }
 const roots=seeds?[...benefit].filter(x=>adj.has(x)):[...adj.keys()].sort();
 let states=0,truncated=false;
 const found=new Map(),seen=new Set();
 function visit(ids,sum,root){
  if(++states>maxStates){truncated=true;return}
  if(ids.length>1){
   const key=ids.join('+');
   if(seen.has(key))return;
   if(ids.length<maxParts)seen.add(key);
   if(sum>=lower){
    const c={id:key,parcelles:ids,surface_m2:sum,assemblage:true,lien_ambigu:true};
    found.set(key,c);
    if(found.size>maxResults*1.5)trim();
   }
   if(ids.length>=maxParts||sum>=upper)return;
  }
  const next=new Set();
  for(const id of ids)for(const x of adj.get(id)||[])if((seeds||x>root)&&!ids.includes(x)&&sum+sizes.get(x)<=upper)next.add(x);
  for(const x of next){
   visit([...ids,x].sort(),sum+sizes.get(x),root);
   if(states>maxStates)break;
  }
 }
 function trim(){
  truncated=true;
  const sorted=[...found.values()].sort((a,b)=>gap(a.surface_m2,target)-gap(b.surface_m2,target)||a.parcelles.length-b.parcelles.length||a.id.localeCompare(b.id));
  found.clear();for(const c of sorted.slice(0,maxResults))found.set(c.id,c);
 }
 for(const root of roots){visit([root],sizes.get(root),root);if(states>maxStates)break}
 if(found.size>maxResults)trim();
 return {candidates:[...found.values()],truncated,states};
}
module.exports={score,rank,compare,assemblies};
