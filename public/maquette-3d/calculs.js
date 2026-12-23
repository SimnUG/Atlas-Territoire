/* Calculs de la maquette 3D : hauteurs, surfaces, places et distances. */
(function(root){
 'use strict';
 const G=typeof module==='object'&&module.exports?require('./geometrie'):root.MaquetteGeometrie;
 const {add,sub,dot,cro,lg,uni,mil,aire,centre,dans,croise,propre,valide,pied,angle,COTE_MIN,fixerCote,retrait}=G;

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
 /* info : ce que le plan 2D dit des niveaux en parking (road book 7), ou null. info.rdc : surfaces mesurées d'un rez-de-chaussée en parking. */
 const estime=(o,info)=>aire(o.pts)*(o.n-(info?.rdc?1:0)+(sousToit(o)?PART_SOUS_TOIT:0))*PART_PLANCHER;
 const plancher=(o,info)=>estime(o,info)+(info?.rdc?info.rdc.plancher:0)+duRdj(o,RATIO.depart,info).plancher;
 /* Le ratio propre au bâtiment, ou à défaut celui du projet. */
 const ratioDe=(o,ratio=RATIO.depart)=>o.ratio??ratio;
 const habitable=(o,ratio,info)=>estime(o,info)*ratioDe(o,ratio)+(info?.rdc?info.rdc.habitable:0)+duRdj(o,ratio,info).habitable;
 /* Le rez-de-jardin ajouté sous un bâtiment dans la pente (road book 8). info.rdj : {compte, logements, parking}, ou rien.
  * En parking, il suit les règles d'un rez-de-chaussée en parking. Sinon, il reste hors total tant qu'il n'est pas compté. */
 function rdj(o,ratio,info){
  const j=info?.rdj;if(!j)return null;if(j.parking)return{nom:'RDJ',plancher:j.parking.plancher,habitable:j.parking.habitable,parking:j.parking};
  const s=aire(o.pts)*PART_PLANCHER;return{nom:'RDJ',plancher:s,habitable:s*ratioDe(o,ratio),...(j.compte?{}:{hors:true})};
 }
 const RIEN={plancher:0,habitable:0},duRdj=(o,ratio,info)=>{const j=rdj(o,ratio,info);return j&&!j.hors?j:RIEN};
 /* Surfaces de chaque niveau, du bas vers le haut. Un volume posé en hauteur n'a pas de rez-de-chaussée. */
 function etages(o,ratio,info){
  const s=aire(o.pts)*PART_PLANCHER,haut=sousToit(o),l=Array.from({length:o.n},(_,i)=>({nom:o.z0>0?'Niveau '+(i+1):i?'R+'+i:'RDC',plancher:s}));
  if(haut)l.push({nom:haut,plancher:s*PART_SOUS_TOIT});
  return l.map((e,i)=>!i&&info?.rdc?{nom:e.nom,plancher:info.rdc.plancher,habitable:info.rdc.habitable,parking:info.rdc}:{...e,habitable:e.plancher*ratioDe(o,ratio)});
 }
 /* Les sous-sols, du plus haut au plus profond : un stationnement, sans surface de plancher ni surface habitable (article R111-22).
  * Un volume posé en hauteur n'en a pas. */
 const RDJ=-.5; // numéro du rez-de-jardin ajouté sous un bâtiment dans la pente : entre le RDC, 0, et le premier sous-sol, -1
 const SOUS_SOL={max:3,h:2.8,mini:2.2,maxi:5},hautSous=o=>o.hs??SOUS_SOL.h;
 function sousSols(o,info){
  const n=o.kind!=='bat'||o.z0>0?0:Math.min(SOUS_SOL.max,o.sous||0);
  return Array.from({length:n},(_,i)=>({nom:n>1?'Sous-sol −'+(i+1):'Sous-sol',plancher:0,habitable:0,...(info?{parking:info.ss[i]}:{})}));
 }
 /* À l'écran : « 376,7 m² », « 405 m² », et « 0,93 » pour un ratio. */
 const enM2=v=>(Math.round(Math.round(v*1e7)/1e6)/10).toLocaleString('fr-FR',{maximumFractionDigits:1})+' m²';
 const enRatio=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:4});
 const longueur=(o,i)=>lg(sub(o.pts[(i+1)%o.pts.length],o.pts[i]));
 const orientation=o=>((angle(o.pts)*180/Math.PI+90)%180+180)%180-90;
 /* ---------- places de parking (road book 3), pour toutes les formes ---------- */
 /* Dimensions de départ, en mètres, et leurs limites (road book 7). Elles ne sont écrites qu'ici ; un projet peut avoir les siennes. */
 const PLACE={large:2.75,long:5,allee:5},LIMITES={large:[2.2,4],long:[4.5,6],allee:[4,8]},JEU=.001; // un millimètre de jeu pour les arrondis
 /* Une cote affichée « 5,00 m » peut mesurer 4,995 m : les places s'y dessinent quand même. */
 const ARRONDI=.006;
 /* Une rangée le long du plus grand côté, une seconde en face s'il reste la circulation demandée devant elle.
  * Rend le nombre de places, le contour de chacune et les lignes à tracer : le dessin et le nombre ne peuvent pas différer. */
 function places(o,dim=PLACE){
  // Un angle posé au milieu d'une ligne droite ne coupe pas un côté en deux.
  const p=o.pts.filter((a,i,l)=>{const u=uni(sub(a,l[(i-1+l.length)%l.length])),v=uni(sub(l[(i+1)%l.length],a));return Math.abs(cro(u,v))>JEU||dot(u,v)<0}),cases=[],lignes=[];
  if(p.length<3)return{n:0,cases,lignes};
  let base=0,L=0;p.forEach((a,i)=>{const l=lg(sub(p[(i+1)%p.length],a));if(l>L+.01){L=l;base=i}});
  // Repère du parking : x le long du plus grand côté, y vers l'intérieur.
  const A=p[base],u=uni(sub(p[(base+1)%p.length],A)),v=[-u[1],u[0]],q=p.map(a=>[dot(sub(a,A),u),dot(sub(a,A),v)]),enPlan=(x,y)=>add(add(A,u,x),v,y);
  /* Débuts des places entre les abscisses g et d, là où rien ne coupe la bande de hauteur bas à haut. */
  function debuts(bas,haut,g,d){
   const murs=[],r=[],b=bas+ARRONDI,h=haut-ARRONDI;
   q.forEach((a,i)=>{
    const c=q[(i+1)%q.length];if(Math.max(a[1],c[1])<=b||Math.min(a[1],c[1])>=h)return;
    const x=y=>a[1]===c[1]?a[0]:a[0]+(c[0]-a[0])*Math.max(0,Math.min(1,(y-a[1])/(c[1]-a[1]))),xs=a[1]===c[1]?[a[0],c[0]]:[x(b),x(h)];
    murs.push([Math.min(...xs),Math.max(...xs)]);
   });
   for(const [m,M] of [...murs.sort((a,c)=>a[0]-c[0]),[d,d]]){
    const fin=Math.min(m,d);
    if(fin-g>=dim.large-ARRONDI&&dans([(g+fin)/2,(bas+haut)/2],q))r.push(Array.from({length:Math.floor((fin-g+ARRONDI)/dim.large)},(_,j)=>g+j*dim.large));
    g=Math.max(g,M);
   }
   return r;
  }
  /* Ranger des places, du bord y0 vers l'intérieur y1. */
  const tracer=(groupes,y0,y1)=>{for(const xs of groupes){
   for(const x of xs)cases.push([enPlan(x,y0),enPlan(x+dim.large,y0),enPlan(x+dim.large,y1),enPlan(x,y1)]);
   for(const x of [...xs,xs.at(-1)+dim.large])lignes.push([enPlan(x,y0),enPlan(x,y1)]);
  }};
  tracer(debuts(0,dim.long,0,L),0,dim.long);
  // En face : la rangée qui compte le plus de places, et à égalité la plus proche du bord opposé.
  const xs=q.map(a=>a[0]),ys=q.map(a=>a[1]),deux=2*dim.long+dim.allee;let mieux={n:0};
  for(const h of [deux,...ys,...ys.map(y=>y+dim.long+dim.allee)])if(h>=deux-ARRONDI&&h<=Math.max(...ys)+ARRONDI){
   const g=debuts(h-dim.long-dim.allee,h,Math.min(...xs),Math.max(...xs)),n=g.reduce((a,x)=>a+x.length,0);
   if(n>mieux.n||n&&n===mieux.n&&h>mieux.h)mieux={n,h,g};
  }
  if(mieux.n)tracer(mieux.g,mieux.h,mieux.h-dim.long);
  return{n:cases.length,cases,lignes};
 }

 /* ---------- bloc « Le projet » ---------- */
 /* dim : dimensions des places du projet. info(o) : les niveaux en parking d'un bâtiment, dans la variante active, ou null.
  * places est le total ; exterieures, rdc, rdj et sousSol le détaillent : info.bas dit quand le niveau bas n'est plus le rez-de-chaussée.
  * couvert : stationnement couvert, en m². rdjLibre : surface des rez-de-jardin dont l'usage reste à choisir. */
 function totaux(objs,ratio,{dim=PLACE,info=()=>null}={}){
  const som=(k,f)=>objs.filter(x=>x.kind===k).reduce((a,x)=>a+f(x),0),infos=new Map(objs.filter(x=>x.kind==='bat').map(b=>[b,info(b)]));
  const terrain=som('terrain',x=>aire(x.pts)),vert=som('vert',x=>aire(x.pts));
  const emprise=objs.filter(b=>b.kind==='bat'&&!b.z0).reduce((a,b)=>a+aire(b.pts),0);
  const part=x=>terrain?x/terrain*100:null,exterieures=som('parking',x=>places(x,dim).n);
  const n={RDC:0,RDJ:0,'Sous-sol':0};let couvert=0,pmr=0,rdjLibre=0,avecCouvert=false;
  for(const [b,i] of infos){
   if(!i)continue;for(const [k,s] of [[i.bas||'RDC',i.rdc],['RDJ',i.rdj?.parking],...i.ss.map(s=>['Sous-sol',s])])if(s){avecCouvert=true;n[k]+=s.places;couvert+=s.couvert;pmr+=s.pmr}
   const j=rdj(b,ratio,i);if(j?.hors&&!i.rdj.logements)rdjLibre+=j.plancher;
  }
  return{terrain,emprise,partEmprise:part(emprise),plancher:som('bat',b=>plancher(b,infos.get(b))),habitable:som('bat',b=>habitable(b,ratio,infos.get(b))),vert,partVert:part(vert),
   places:exterieures+n.RDC+n.RDJ+n['Sous-sol'],exterieures,rdc:n.RDC,rdj:n.RDJ,sousSol:n['Sous-sol'],pmr,couvert,avecCouvert,rdjLibre};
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

 const api={regard,hautMur,attique,hautTout,faite,RATIO,PLACE,LIMITES,ARRONDI,RDJ,SOUS_SOL,hautSous,sousSols,ratioDe,rdj,plancher,habitable,etages,enM2,enRatio,longueur,orientation,places,totaux,distances,deborde,fixerLongueur,fixerHauteur,fixerDistance};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteCalculs=api;
})(typeof window==='undefined'?globalThis:window);
