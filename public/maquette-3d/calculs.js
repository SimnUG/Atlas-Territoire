/* Calculs de la maquette 3D : hauteurs, surfaces, places et distances. */
(function(root){
 'use strict';
 const G=typeof module==='object'&&module.exports?require('./geometrie'):root.MaquetteGeometrie;
 const {add,sub,cro,lg,uni,mil,aire,centre,dans,croise,propre,valide,pied,angle,COTE_MIN,fixerCote,retrait}=G;

 /* ---------- hauteurs et surfaces d'un objet ---------- */
 const hautMur=o=>o.kind==='bat'?o.h1+(o.n-1)*o.h:0;
 const attique=o=>o.toit==='attique'?retrait(o.pts,o.ret):null;
 const hautTout=o=>{
  const m=hautMur(o);
  if(o.toit==='attique')return m+(attique(o)?o.h:0);
  if(o.toit==='pente'&&o.pts.length===4)return m+faite(o).h;
  return m;
 };
 const faite=o=>{
  let p=o.pts;const L=i=>lg(sub(p[(i+1)%4],p[i]));
  if(L(0)+L(2)<L(1)+L(3))p=[p[1],p[2],p[3],p[0]];
  return{p,r0:mil(p[3],p[0]),r1:mil(p[1],p[2]),h:Math.tan(o.pente*Math.PI/180)*(lg(sub(p[2],p[1]))+lg(sub(p[0],p[3])))/4};
 };
 /* Estimation de faisabilité (road book 3). Ces coefficients et le ratio de départ ne sont écrits qu'ici. */
 const PART_SOUS_TOIT=.7,PART_PLANCHER=.9,RATIO={depart:.93,min:.5,max:1};
 /* Ce qu'il y a au-dessus du dernier niveau. null pour un toit plat, ou si la forme ne permet pas de le dessiner. */
 const sousToit=o=>o.toit==='attique'&&attique(o)?'Attique':o.toit==='pente'&&o.pts.length===4?'Combles':null;
 const plancher=o=>aire(o.pts)*(o.n+(sousToit(o)?PART_SOUS_TOIT:0))*PART_PLANCHER;
 /* Le ratio propre au bâtiment, ou à défaut celui du projet. */
 const ratioDe=(o,ratio=RATIO.depart)=>o.ratio??ratio;
 const habitable=(o,ratio)=>plancher(o)*ratioDe(o,ratio);
 /* Surfaces de chaque niveau, du bas vers le haut. Un volume posé en hauteur n'a pas de rez-de-chaussée. */
 function etages(o,ratio){
  const s=aire(o.pts)*PART_PLANCHER,haut=sousToit(o),l=Array.from({length:o.n},(_,i)=>({nom:o.z0>0?'Niveau '+(i+1):i?'R+'+i:'RDC',plancher:s}));
  if(haut)l.push({nom:haut,plancher:s*PART_SOUS_TOIT});
  return l.map(e=>({...e,habitable:e.plancher*ratioDe(o,ratio)}));
 }
 /* À l'écran : « 376,7 m² », « 405 m² », et « 0,93 » pour un ratio. */
 const enM2=v=>(Math.round(Math.round(v*1e7)/1e6)/10).toLocaleString('fr-FR',{maximumFractionDigits:1})+' m²';
 const enRatio=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:4});
 const longueur=(o,i)=>lg(sub(o.pts[(i+1)%o.pts.length],o.pts[i]));
 const orientation=o=>((angle(o.pts)*180/Math.PI+90)%180+180)%180-90;
 function places(o){
  if(o.pts.length!==4)return{n:Math.floor(aire(o.pts)/25),rangs:null};
  const f=faite(o),p=f.p,L=lg(sub(p[1],p[0])),l=lg(sub(p[2],p[1])),k=Math.floor(L/2.5+.01),r=l>=15?2:l>=5?1:0;
  return{n:k*r,rangs:r,k,p};
 }

 /* ---------- bloc « Le projet » ---------- */
 function totaux(objs,ratio){
  const som=(k,f)=>objs.filter(x=>x.kind===k).reduce((a,x)=>a+f(x),0);
  const terrain=som('terrain',x=>aire(x.pts)),vert=som('vert',x=>aire(x.pts));
  const emprise=objs.filter(b=>b.kind==='bat'&&!b.z0).reduce((a,b)=>a+aire(b.pts),0);
  const part=x=>terrain?x/terrain*100:null;
  return{terrain,emprise,partEmprise:part(emprise),plancher:som('bat',plancher),habitable:som('bat',b=>habitable(b,ratio)),vert,partVert:part(vert),places:som('parking',x=>places(x).n)};
 }

 /* ---------- distances du bâtiment choisi aux limites du terrain et aux autres bâtiments ---------- */
 function distances(o,terrains,bats){
  const res=[],coupe=(a,b,p)=>{const x=add(a,sub(b,a),.02),y=add(a,sub(b,a),.98);return p.some((q,i)=>croise(x,y,q,p[(i+1)%p.length]))};
  for(const t of terrains)t.pts.forEach((a,i)=>{
   const b=t.pts[(i+1)%t.pts.length],u=uni(sub(b,a));let m=null;
   for(const v of o.pts){
    const f=pied(v,a,b),d=cro(u,sub(v,a));
    if(f.t<0||f.t>1||d<.05||d>45||coupe(v,f.p,o.pts)||coupe(v,f.p,t.pts))continue;
    if(!m||d<m.d-.01)m={d,a:v,b:f.p};
   }
   if(m)res.push(m);
  });
  for(const q of bats){
   if(q===o)continue;
   let m=null;
   const voir=(p,r,inv)=>p.forEach(v=>r.forEach((a,i)=>{
    const f=pied(v,a,r[(i+1)%r.length]),k=add(a,sub(r[(i+1)%r.length],a),Math.max(0,Math.min(1,f.t))),d=lg(sub(v,k));
    if(d>.05&&(!m||d<m.d-.01))m=inv?{d,a:k,b:v}:{d,a:v,b:k};
   }));
   voir(o.pts,q.pts,false);voir(q.pts,o.pts,true);
   if(m&&m.d<40&&!dans(q.pts[0],o.pts)&&!dans(o.pts[0],q.pts))res.push(m);
  }
  return res;
 }
 const deborde=(o,terrains)=>terrains.length>0&&o.pts.some((a,i)=>{
  const m=mil(a,o.pts[(i+1)%o.pts.length]),c=centre(o.pts);
  return[a,m].some(q=>!terrains.some(t=>dans(add(q,uni(sub(c,q)),.03),t.pts)));
 });

 /* ---------- saisies de cotes : l'objet change, ou la valeur est refusée (false) ---------- */
 function fixerLongueur(o,i,x){
  if(x<COTE_MIN)return false;
  const p=propre(fixerCote(o.pts,i,x));
  if(!valide(p))return false;
  o.pts=p;return true;
 }
 function fixerHauteur(o,x){
  const H=hautTout(o),reste=H-hautMur(o),m=o.toit==='attique'&&reste?(x-o.h1)/o.n:o.n>1?(x-reste-o.h1)/(o.n-1):null;
  if(m===null){const y=x-reste;if(y<2||y>12)return false;o.h1=y}
  else{if(m<2||m>8)return false;o.h=m}
  return true;
 }
 function fixerDistance(o,r,x){
  if(x<0||x>200)return false;
  const d=lg(sub(r.b,r.a)),u=uni(sub(r.a,r.b));
  o.pts=o.pts.map(p=>add(p,u,x-d));return true;
 }

 /* ---------- vue de départ ---------- */
 /* Direction d'où le terrain n'est pas caché par les immeubles voisins : la vue habituelle si elle est
  * dégagée, sinon un autre côté, sinon une vue plus plongeante. contours : terrains ; volumes : voisins {h, ps}. */
 const PLONGEE=.92;
 function regard(contours,volumes,az){
  const hauts=volumes.filter(v=>v.h>0).flatMap(v=>v.ps.map(([p])=>({h:v.h,p})));
  if(!hauts.length||!contours.length)return{az,pol:PLONGEE};
  // Des points répartis sur le terrain, un peu en retrait des limites.
  const cibles=contours.flatMap(p=>{const c=centre(p),n=Math.ceil(p.length/24);return[c,...p.filter((_,i)=>i%n===0).map(a=>add(c,sub(a,c),.85))]});
  // Le regard part du sol en q, dans la direction d, et monte de « pente » mètres par mètre.
  const cache=(q,d,pente)=>hauts.some(({h,p})=>dans(q,p)||p.some((a,i)=>{
   const e=sub(p[(i+1)%p.length],a),k=cro(d,e);if(Math.abs(k)<1e-9)return false;
   const w=sub(a,q),s=cro(w,e)/k,t=cro(w,d)/k;return s>0&&t>=0&&t<=1&&s*pente<h;
  }));
  let mieux=null;
  for(const pol of [PLONGEE,.7,.5,.3])for(const tour of [0,1,3,2]){
   const a=az+tour*Math.PI/2,d=[Math.sin(a),-Math.cos(a)],n=cibles.filter(q=>cache(q,d,1/Math.tan(pol))).length/cibles.length;
   if(n<=.2)return{az:a,pol};
   if(!mieux||n<mieux.n-.05)mieux={az:a,pol,n};
  }
  return{az:mieux.az,pol:mieux.pol};
 }

 const api={regard,hautMur,attique,hautTout,faite,RATIO,ratioDe,plancher,habitable,etages,enM2,enRatio,longueur,orientation,places,totaux,distances,deborde,fixerLongueur,fixerHauteur,fixerDistance};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteCalculs=api;
})(typeof window==='undefined'?globalThis:window);
