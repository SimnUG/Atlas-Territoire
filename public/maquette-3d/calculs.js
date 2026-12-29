/* Calculs de la maquette 3D : hauteurs, surfaces, places et distances. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,G=node?require('./geometrie'):root.MaquetteGeometrie,H=node?require('./toits'):root.MaquetteToits,V=node?require('./separer'):root.MaquetteSeparer,E=node?require('./etages'):root.MaquetteEtages,LI=node?require('./limites'):root.MaquetteLimites;
 const {add,sub,dot,cro,lg,uni,mil,tour,aire,centre,dans,croise,propre,valide,pied,angle,COTE_MIN,fixerCote,morceaux,unContour,surface}=G;

 /* ---------- hauteurs et surfaces d'un objet ---------- */
 const hautMur=o=>o.kind==='bat'?o.h1+(o.n-1)*o.h:0;
 /* Le nombre d'attiques ou de niveaux de combles choisi (road book 9). Une maquette d'avant n'en a qu'un. */
 const HAUTS_MAX=3,COMBLES_MINI=1.8; // hauteur, en mètres, à garder au faîtage au-dessus du plancher des derniers combles
 const nbHauts=o=>o.toit==='plat'?0:o.hauts??1;
 /* Un calcul de forme n'est refait que si ce dont il dépend a changé. */
 const garde=new Map(),retenir=(k,f)=>{if(garde.has(k))return garde.get(k);const v=f();if(garde.size>400)garde.clear();garde.set(k,v);return v};
 /* ---------- les parties d'un bâtiment séparé ---------- */
 /* Le déplacement qui pose le contour a sur le contour b, le même ailleurs : premier coin sur premier coin, côté A sur côté A. */
 const passer=(a,b)=>{if(a===b)return q=>q;const w=angleDe(b)-angleDe(a);return q=>add(tour(sub(q,a[0]),w),b[0])},angleDe=p=>Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]);
 const porter=(c,t)=>unContour(morceaux(c).map(m=>m.map(t)));
 /* ---------- le contour propre d'un étage (road book 9) ---------- */
 /* o.propres : les niveaux modifiés seuls, par numéro, et les attiques par leur rang : {base, pts, fixe}. Voir etages.js. Un niveau absent a le contour du bâtiment. */
 const cleNiveau=(o,i)=>i<o.n?String(i):i>o.n?'haut'+(i-o.n+1):'haut';
 /* Le contour de l'étage courant i, quand le bâtiment a le contour p ; celui du dernier étage, d'où partent les attiques et le toit ; celui du rez-de-chaussée, posé au sol. */
 const etageDe=(o,i,p=o.pts)=>{const e=o.propres?.[i];return e?porter(E.suivre(e.base,e.pts,o.pts).pts,passer(o.pts,p)):p};
 const dernier=(o,p=o.pts)=>o.propres?etageDe(o,o.n-1,p):p,auSol=o=>!o.parts?etageDe(o,0):o.parts.some(p=>p.propres?.[0])?morceaux(reunis(o)[0].c)[0]:o.pts;
 /* Les niveaux de ce bâtiment qui ont leur propre contour : numéros des étages, puis des attiques. */
 const modifies=o=>!o.propres?[]:[...Array.from({length:o.n},(_,i)=>i).filter(i=>o.propres[i]),...(o.toit==='attique'?hautsDe(o).flatMap((h,k)=>h.propre?[o.n+k]:[]):[])];
 /* L'ombre du bâtiment sur le sol, tous étages réunis : son contour, et sa surface. */
 const silhouette=o=>!modifies(o).length?o.pts:retenir('o'+JSON.stringify([o.pts,o.n,o.propres,cleToit(o)]),()=>V.reunir([...Array.from({length:o.n},(_,i)=>etageDe(o,i)),...(o.toit==='attique'?hauts(o).flatMap(morceaux):[])])[0]);
 const emprise=o=>aire(silhouette(o));
 /* Les parties qui touchent le bâtiment o, dans le repère du contour p. Les hauteurs partent du plancher de son niveau bas.
  * bas, mur : bas et haut de ses murs ; dit : le haut de son dernier attique, tel qu'il est demandé ; hauts : ses attiques ; pente(q) : hauteur de son toit en pente au-dessus de ses murs.
  * Une partie posée au sol descend jusqu'au sol. */
 function mitoyens(o,p=o.pts){
  const l=V.voisines(o);if(!l.length)return l;const t=passer(o.pts,p),r=passer(p,o.pts);
  return l.map(({o:q,dz})=>{const b=dz+(q.z0||0)-(o.z0||0),mur=b+hautMur(q);
   return{id:q.id,sol:!q.z0,bas:q.z0?b:-1e3,mur,...(Array.from({length:q.n},(_,i)=>i).some(i=>q.propres?.[i])?{niv:Array.from({length:q.n},(_,i)=>({bas:i?b+q.h1+(i-1)*q.h:q.z0?b:-1e3,haut:b+q.h1+i*q.h,c:etageDe(q,i).map(t)})),dessus:dernier(q).map(t)}:{}),dit:mur+(q.toit==='attique'?nbHauts(q)*q.h:0),pts:q.pts.map(t),get hauts(){return q.toit==='attique'?hauts(q).map((c,k)=>({bas:mur+k*q.h,haut:mur+(k+1)*q.h,c:porter(c,t)})):[]},pente:q.toit==='pente'?x=>sousPans(q,r(x)):null,forme:q.toit==='pente'?[q.pente,q.moule||0]:0}});
 }
 const sousPans=(q,x)=>Math.max(0,...(pans(q)||pansDe(q)).filter(v=>dans(x,v.pts)).map(v=>v.z(x)));
 /* Ce que les parties vs cachent du mur ab : {id, t0, t1 : le long du mur, bas, haut, v}. */
 const caches=(vs,a,b)=>vs.flatMap(v=>[...(v.niv?v.niv.flatMap((e,i)=>V.contre(a,b,e.c).map(([t0,t1])=>({id:v.id,t0,t1,bas:e.bas,haut:e.haut,...(i===v.niv.length-1?{v}:{})}))):V.contre(a,b,v.pts).map(([t0,t1])=>({id:v.id,t0,t1,bas:v.bas,haut:v.mur,v}))),...v.hauts.flatMap(h=>morceaux(h.c).flatMap(p=>V.contre(a,b,p).map(([t0,t1])=>({id:v.id,t0,t1,bas:h.bas,haut:h.haut}))))]);
 /* Ce qui reste visible d'un mur de longueur L entre les hauteurs z0 et z1 : des bandes {t0, t1, r : [[bas, haut], …]}. */
 function visibles(l,L,z0,z1){
  const res=[],cs=[...new Set([0,L,...l.flatMap(c=>[c.t0,c.t1]).filter(t=>t>.05&&t<L-.05)])].sort((x,y)=>x-y);
  for(let i=0;i<cs.length-1;i++){
   const m=(cs[i]+cs[i+1])/2,r=[];let y=z0;for(const c of l.filter(c=>c.t0<m&&c.t1>m&&c.haut>z0&&c.bas<z1).sort((p,q)=>p.bas-q.bas)){if(c.bas>y+.02)r.push([y,c.bas]);y=Math.max(y,c.haut)}
   if(z1>y+.02)r.push([y,z1]);const der=res.at(-1);if(der&&JSON.stringify(der.r)===JSON.stringify(r))der.t1=cs[i+1];else res.push({t0:cs[i],t1:cs[i+1],r});
  }
  return res;
 }
 /* Là où un niveau posé à z ne peut avoir ni fenêtre, ni porte, ni balcon sur ce mur : une partie voisine, ou son toit, monte devant. Des intervalles le long du mur. */
 const DEVANT=.3; // hauteur, en mètres, qu'une partie voisine peut prendre au bas d'un mur sans gêner ses fenêtres
 function bouches(l,a,b,z){
  const L=lg(sub(b,a)),u=uni(sub(b,a)),r=[];
  for(const c of l)if(c.bas<z+2){
   if(c.haut>z+DEVANT){r.push([c.t0,c.t1]);continue}if(!c.v?.pente)continue;
   const n=Math.max(1,Math.ceil((c.t1-c.t0)/.25)),pas=(c.t1-c.t0)/n;for(let i=0;i<n;i++)if(c.haut+c.v.pente(add(add(a,u,c.t0+pas*(i+.5)),[u[1],-u[0]],.05))>z+DEVANT)r.push([c.t0+pas*i,c.t0+pas*(i+1)]);
  }
  const f=[];for(const [x,y] of r.map(([x,y])=>[x<.05?0:x,y>L-.05?L:y]).sort((p,q)=>p[0]-q[0]))if(f.length&&x<=f.at(-1)[1]+.05)f.at(-1)[1]=Math.max(f.at(-1)[1],y);else f.push([x,y]);
  return f;
 }
 const repereDe=p=>{const w=angleDe(p);return p.map(a=>tour(sub(a,p[0]),-w))},auMm=x=>Array.isArray(x)?x.map(auMm):Math.round(x*1e3)/1e3||0;
 /* Tout ce qui, chez les parties qui le touchent, change le dessin d'un bâtiment. */
 const cleMitoyens=o=>{const m=mitoyens(o);if(!m.length)return[];return mitoyens(o,repereDe(o.pts)).map(v=>[auMm([v.id,v.bas,v.mur,v.dit,v.pts,v.hauts.map(h=>[h.bas,h.haut,h.c]),...(v.niv?[v.niv.map(e=>[e.bas,e.haut,e.c])]:[])]),v.forme])};
 /* Les parties au moins aussi hautes que l'attique k d'un bâtiment : contre elles, il n'a pas de retrait. */
 const hautes=(o,m,k)=>m.filter(v=>v.dit>=hautMur(o)+(k+1)*o.h-.02);
 /* Un toit en pente coupé garde la forme du toit d'origine tant que la partie garde la sienne : le contour entier, ou null. */
 function moule(o,p=dernier(o)){
  const m=o.toit==='pente'&&o.moule;if(!m||m.de.length!==p.length)return null;const t=passer(m.de,p);return m.de.some((a,i)=>lg(sub(t(a),p[i]))>.005)?null:m.tout.map(t);
 }
 /* Tout ce qui, dans un bâtiment, change la forme de ses attiques ou de ses combles, en dehors de son contour. */
 const cleToit=o=>[o.toit,nbHauts(o),...(o.toit==='attique'?[o.ret,!!o.memeAttique,...cleHautes(o)]:o.toit==='pente'?[...(nbHauts(o)>1?[o.pente,o.h]:[]),...(moule(o)?[o.moule]:[])]:[]),...proprePlan(o)];
 /* Les contours propres, dans le repère du bâtiment : le déplacer ou le tourner n'y change rien. */
 const proprePlan=o=>{const l=o.propres?modifies(o):[];if(!l.length)return[];const p=repereDe(o.pts);return[l.map(i=>[i,auMm(i<o.n?etageDe(o,i,p):porter(hauts(o)[i-o.n],passer(o.pts,p)))])]};
 const cleHautes=o=>{const m=mitoyens(o),l=m.length&&nbHauts(o)?hautes(o,mitoyens(o,repereDe(o.pts)),0):[];return l.map(v=>[Array.from({length:nbHauts(o)},(_,k)=>v.dit>=hautMur(o)+(k+1)*o.h-.02?1:0),auMm(v.dessus||v.pts)])};
 /* Le contour de chaque attique ou niveau de combles, du plus bas au plus haut, tant que la forme le permet. p : le contour du dernier étage.
  * Chaque attique est en retrait du précédent, ou tous ont le contour du premier. Le premier niveau de combles a tout le contour ; le suivant, ce qui reste sous le toit à son plancher. */
 const hauts=(o,p=o.pts)=>!nbHauts(o)?[]:!o.propres?lesHauts(o,p):o.toit==='pente'?lesHauts({...o,propres:null},dernier(o,p)):hautsDe(o).map(h=>p===o.pts?h.c:porter(h.c,passer(o.pts,p)));
 /* Les attiques d'un bâtiment dont un niveau a son propre contour : {c, auto : le contour qu'il aurait sans modification, propre}. Le suivant part de celui d'en dessous. */
 const hautsDe=o=>o.toit!=='attique'?[]:retenir('d'+JSON.stringify([o.pts,o.n,o.propres||0,nbHauts(o),o.ret,!!o.memeAttique,cleHautes(o)]),()=>{
  const l=[],p=dernier(o),nu={...o,propres:null},m=hautes(o,mitoyens(o),0),pris=k=>o.propres?.[cleNiveau(o,o.n+k)];let R=null,nb=0;
  for(let k=0;k<nbHauts(o);k++){
   let auto;const sous=k?l[k-1].c:p;
   if(k&&o.memeAttique)auto=l[0].c;
   else if(!m.length){const r=k?morceaux(sous).flatMap(q=>H.retraits(q,o.ret)).filter(q=>aire(q)>=H.MINI):lesHauts({...nu,hauts:1,memeAttique:false},p).flatMap(morceaux);if(!r.length)break;auto=unContour(r)}
   else{
    const h=hautes(o,m,k),W=!k?V.reunir([p,...h.map(v=>v.dessus||v.pts)]):h.length===nb?R:V.commun(R,[p,...h.map(v=>v.dessus||v.pts)],.01);nb=h.length;
    R=W.flatMap(q=>H.retraits(q,o.ret)).filter(q=>!k||aire(q)>=H.MINI);const r=V.commun(R,[p]).map(q=>V.depuis(q,p[0]));if(!r.length)break;auto=unContour(r);
   }
   const e=pris(k),c=e?E.suivre(e.base,e.pts,auto).pts:auto;if(e&&m.length&&!o.memeAttique)R=V.reunir([...V.moins(R,[p]),...morceaux(c)]);
   l.push({c,auto,propre:!!e});
  }
  return l;
 });
 const lesHauts=(o,p=o.pts)=>nbHauts(o)?retenir('h'+JSON.stringify([p,cleToit(o)]),()=>{
  const l=[],m=o.toit==='attique'?hautes(o,mitoyens(o,p),0):[];if(m.length)return hautsColles(o,p,m);
  for(let k=0;k<nbHauts(o);k++){
   if(o.toit==='pente'){l.push(k&&coupeToit(o,k*o.h,p)||p);continue}
   if(k&&o.memeAttique){l.push(l[0]);continue}
   const r=morceaux(l[k-1]||p).flatMap(q=>H.retraits(q,o.ret)).filter(q=>!k||aire(q)>=H.MINI);if(!r.length)break;l.push(unContour(r));
  }
  return l;
 }):[];
 /* Les attiques d'une partie collée à d'autres : le retrait se calcule sur l'ensemble de ce qui monte aussi haut, puis se coupe au mur commun. */
 function hautsColles(o,p,m){
  const l=[];let R=null,nb=0;
  for(let k=0;k<nbHauts(o);k++){
   if(k&&o.memeAttique){l.push(l[0]);continue}
   const h=hautes(o,m,k),W=!k?V.reunir([p,...h.map(v=>v.dessus||v.pts)]):h.length===nb?R:V.commun(R,[p,...h.map(v=>v.dessus||v.pts)],.01);nb=h.length;
   R=W.flatMap(q=>H.retraits(q,o.ret)).filter(q=>!k||aire(q)>=H.MINI);const r=V.commun(R,[p]).map(q=>V.depuis(q,p[0]));if(!r.length)break;l.push(unContour(r));
  }
  return l;
 }
 /* Ce que le toit en pente laisse à la hauteur y au-dessus des murs, ou null. */
 function coupeToit(o,y,p=dernier(o)){
  const M=moule(o,p);if(M){const c=coupeToit({...o,moule:null},y,M),r=c?V.commun(morceaux(c),[p]).map(q=>V.depuis(q,p[0])):[];return r.length?unContour(r):null}
  if(p.length!==4){const r=H.retraits(p,y/pentu(o));return r.length?unContour(r):null}
  const f=faite({...o,pts:p}),k=y/f.h;if(k>=.95)return null;const q=[f.r0,f.r1,f.r1,f.r0].map((r,i)=>add(f.p[i],sub(r,f.p[i]),k));
  return f.p[0]===p[0]?q:[q[3],q[0],q[1],q[2]];
 }
 const pentu=o=>Math.tan(o.pente*Math.PI/180);
 /* Le toit à un versant par façade, pour une forme qui n'a pas quatre côtés. */
 const croupes=(p)=>retenir('c'+JSON.stringify(p),()=>H.croupes(p));
 /* Les versants d'un toit en pente coupé : {pts : contour à plat, a, b : la façade dont ils partent, z(q) : hauteur au-dessus des murs}. null si le toit est entier. */
 function pans(o,p=dernier(o)){
  const M=moule(o,p);if(!M)return null;
  return retenir('p'+JSON.stringify([p,o.pente,o.moule]),()=>pansDe({...o,moule:null,pts:M}).flatMap(v=>V.commun([v.pts],[p],0).map(pts=>({...v,pts}))));
 }
 function pansDe(o){
  if(o.pts.length===4){const {p,r0,r1,h}=faite(o);return[[p[0],p[1],r1,r0],[p[2],p[3],r0,r1]].map(q=>{const [a,b,c]=q,e=sub(b,a),l=cro(e,sub(c,a))||1;return{pts:q,a,b,z:x=>h*cro(e,sub(x,a))/l}})}
  const tan=pentu(o);return croupes(o.pts).bandes.map(v=>{const a=o.pts[v.i],b=o.pts[(v.i+1)%o.pts.length],u=uni(sub(b,a));return{pts:[v.a,v.b,v.c,v.d],a,b,z:x=>cro(u,sub(x,a))*tan}});
 }
 const hautToit=(o,p=dernier(o))=>o.toit!=='pente'?0:moule(o,p)?Math.max(0,...pans(o,p).flatMap(v=>v.pts.map(v.z))):p.length===4?faite({...o,pts:p}).h:croupes(p).max*pentu(o);
 const hautTout=o=>hautMur(o)+(o.toit==='pente'?hautToit(o):hauts(o).length*o.h);
 /* Le toit est trop bas pour tous les niveaux de combles demandés. */
 const toitBas=o=>o.toit==='pente'&&nbHauts(o)>1&&hautToit(moule(o)?{...o,moule:null,propres:null,pts:moule(o)}:o)<(nbHauts(o)-1)*o.h+COMBLES_MINI;
 const faite=o=>{
  let p=o.pts;const L=i=>lg(sub(p[(i+1)%4],p[i]));
  if(L(0)+L(2)<L(1)+L(3))p=[p[1],p[2],p[3],p[0]];
  return{p,r0:mil(p[3],p[0]),r1:mil(p[1],p[2]),h:Math.tan(o.pente*Math.PI/180)*(lg(sub(p[2],p[1]))+lg(sub(p[0],p[3])))/4};
 };
 /* Estimation de faisabilité (road book 3). Ces coefficients et le ratio de départ ne sont écrits qu'ici. */
 const PART_SOUS_TOIT=.7,PART_PLANCHER=.9,RATIO={depart:.93,min:.5,max:1};
 /* Part de l'étage courant que compte chaque attique ou niveau de combles : une part de celui d'en dessous, ou la même pour tous s'ils ont le même contour. */
 const part=(o,k)=>PART_SOUS_TOIT**(o.toit==='attique'&&o.memeAttique?1:k+1),parts=o=>{
  const plus=o.enPlus?.cle===cleEnPlus(o)?o.enPlus.m2:[],l=modifies(o);if(!l.length)return hauts(o).map((_,k)=>part(o,k)+(plus[k]||0)/aire(o.pts));
  // Un attique tiré seul compte sa part en proportion : agrandi de 10 %, il compte 10 % de plus. Le tout est rapporté au contour du bâtiment.
  const s=aire(dernier(o))/aire(o.pts),h=o.toit==='attique'?hautsDe(o):hauts(o).map(c=>({c,auto:c})),r=[];
  h.forEach((e,k)=>r.push((!k?s*PART_SOUS_TOIT:o.toit==='attique'&&o.memeAttique?r[0]:r[k-1]*PART_SOUS_TOIT)*(e.propre?surface(e.c)/surface(e.auto):1)));return r.map((x,k)=>x+(plus[k]||0)/aire(o.pts));
 },nomHaut=(o,k,n)=>(o.toit==='attique'?'Attique':'Combles')+(n>1?' '+(k+1):'');
 /* Quand une coupe laisse un attique d'un seul côté, ce côté compte aussi la part de l'autre, enPlus.m2 : le total ne bouge pas. Cela cesse dès que son contour ou son toit change. */
 const cleEnPlus=o=>JSON.stringify([o.toit,nbHauts(o),o.ret,!!o.memeAttique,o.toit==='pente'?o.pente:0,Math.round(aire(o.pts)*100),...proprePlan(o)]);
 /* info : ce que le plan 2D dit des niveaux en parking, ou null. info.rdc : le stationnement d'un rez-de-chaussée en parking.
  * Un niveau en parking compte 0 m² de surface de plancher et 0 m² de surface habitable, sans exception (road book 9). */
 const estime=(o,info)=>modifies(o).some(i=>i<o.n)?(Array.from({length:o.n},(_,i)=>i&&1||!info?.rdc?aire(etageDe(o,i)):0).reduce((a,x)=>a+x,0)+aire(o.pts)*parts(o).reduce((a,x)=>a+x,0))*PART_PLANCHER:aire(o.pts)*(o.n-(info?.rdc?1:0)+parts(o).reduce((a,x)=>a+x,0))*PART_PLANCHER;
 const plancher=(o,info)=>estime(o,info)+duRdj(o,RATIO.depart,info).plancher;
 const RIEN={plancher:0,habitable:0};
 /* Le ratio propre au bâtiment, ou à défaut celui du projet. */
 const ratioDe=(o,ratio=RATIO.depart)=>o.ratio??ratio;
 const habitable=(o,ratio,info)=>estime(o,info)*ratioDe(o,ratio)+duRdj(o,ratio,info).habitable;
 /* Le rez-de-jardin ajouté sous un bâtiment dans la pente (road book 8). info.rdj : {compte, logements, parking}, ou rien.
  * En parking, il compte pour zéro, comme un rez-de-chaussée en parking. Sinon, il reste hors total tant qu'il n'est pas compté. */
 function rdj(o,ratio,info){
  const j=info?.rdj;if(!j)return null;if(j.parking)return{nom:'RDJ',...RIEN,parking:j.parking};
  const s=aire(auSol(o))*PART_PLANCHER;return{nom:'RDJ',plancher:s,habitable:s*ratioDe(o,ratio),...(j.compte?{}:{hors:true})};
 }
 const duRdj=(o,ratio,info)=>{const j=rdj(o,ratio,info);return j&&!j.hors?j:RIEN};
 /* Surfaces de chaque niveau, du bas vers le haut. Un volume posé en hauteur n'a pas de rez-de-chaussée. */
 function etages(o,ratio,info){
  if(o.parts)return etagesReunis(o,ratio,info);
  const s=aire(o.pts)*PART_PLANCHER,haut=parts(o),l=Array.from({length:o.n},(_,i)=>({nom:o.z0>0?'Niveau '+(i+1):i?'R+'+i:'RDC',plancher:o.propres?.[i]?aire(etageDe(o,i))*PART_PLANCHER:s}));
  haut.forEach((x,k)=>l.push({nom:nomHaut(o,k,haut.length),plancher:s*x}));
  return l.map((e,i)=>!i&&info?.rdc?{nom:e.nom,...RIEN,parking:info.rdc}:{...e,habitable:e.plancher*ratioDe(o,ratio)});
 }
 /* Les niveaux d'un bâtiment réuni, « Le même bâtiment » : {nom, c : le contour réuni de toutes les parties qui ont ce niveau, l : leurs numéros dans o.parts}. */
 const reunis=o=>retenir('r'+JSON.stringify([o.z0>0,o.parts.map(p=>[p.pts,p.n,cleToit(p),p.propres||0])]),()=>{
  const h=o.parts.map(p=>hauts(p));
  return Array.from({length:Math.max(...o.parts.map((p,j)=>p.n+h[j].length))},(_,i)=>{
   const l=o.parts.flatMap((p,j)=>i<p.n+h[j].length?[j]:[]),plein=l.length===o.parts.length&&o.parts.every(p=>i<p.n&&!p.propres?.[i]),j=l[0];
   return{l,nom:i<o.n?o.z0>0?'Niveau '+(i+1):i?'R+'+i:'RDC':nomHaut(o.parts[j],i-o.parts[j].n,h[j].length),c:plein?o.pts:unContour(V.assembler(l.flatMap(j=>{const p=o.parts[j];return i<p.n?[etageDe(p,i)]:morceaux(h[j][i-p.n])})))};
  });
 });
 function etagesReunis(o,ratio,info){
  const s=o.parts.map(p=>etages(p,ratio));
  return reunis(o).map((e,i)=>{const som=k=>e.l.reduce((a,j)=>a+s[j][i][k],0);return!i&&info?.rdc?{nom:e.nom,...RIEN,parking:info.rdc}:{nom:e.nom,plancher:som('plancher'),habitable:som('habitable')}});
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
 /* Une rangée le long du plus grand côté, ou du côté que la bande a enregistré (range, road book 11), une seconde en face s'il reste la circulation demandée devant elle.
  * Rend le nombre de places, le contour de chacune et les lignes à tracer : le dessin et le nombre ne peuvent pas différer. */
 function places(o,dim=PLACE){
  // Un angle posé au milieu d'une ligne droite ne coupe pas un côté en deux.
  const garde=o.pts.map((a,i,l)=>{const u=uni(sub(a,l[(i-1+l.length)%l.length])),v=uni(sub(l[(i+1)%l.length],a));return Math.abs(cro(u,v))>JEU||dot(u,v)<0}),p=o.pts.filter((_,i)=>garde[i]),cases=[],lignes=[];
  if(p.length<3)return{n:0,cases,lignes};
  let base=0,L=0;p.forEach((a,i)=>{const l=lg(sub(p[(i+1)%p.length],a));if(l>L+.01){L=l;base=i}});
  const range=o.pts[o.range]!==undefined;if(range){base=(garde.slice(0,o.range+1).filter(Boolean).length-1+p.length)%p.length;L=lg(sub(p[(base+1)%p.length],p[base]))}
  // Repère du parking : x le long du plus grand côté, y vers l'intérieur.
  const A=p[base],u=uni(sub(p[(base+1)%p.length],A)),v=[-u[1],u[0]],q=p.map(a=>[dot(sub(a,A),u),dot(sub(a,A),v)]),enPlan=(x,y)=>add(add(A,u,x),v,y);
  /* Débuts des places entre les abscisses g et d, là où rien ne coupe la bande de hauteur bas à haut. fin0 : serrées vers la fin. */
  function debuts(bas,haut,g,d,fin0){
   const murs=[],r=[],b=bas+ARRONDI,h=haut-ARRONDI;
   q.forEach((a,i)=>{
    const c=q[(i+1)%q.length];if(Math.max(a[1],c[1])<=b||Math.min(a[1],c[1])>=h)return;
    const x=y=>a[1]===c[1]?a[0]:a[0]+(c[0]-a[0])*Math.max(0,Math.min(1,(y-a[1])/(c[1]-a[1]))),xs=a[1]===c[1]?[a[0],c[0]]:[x(b),x(h)];
    murs.push([Math.min(...xs),Math.max(...xs)]);
   });
   for(const [m,M] of [...murs.sort((a,c)=>a[0]-c[0]),[d,d]]){
    const fin=Math.min(m,d);
    if(fin-g>=dim.large-ARRONDI&&dans([(g+fin)/2,(bas+haut)/2],q)){const n=Math.floor((fin-g+ARRONDI)/dim.large),x=fin0?Math.max(g,fin-n*dim.large):g;r.push(Array.from({length:n},(_,j)=>x+j*dim.large))}
    g=Math.max(g,M);
   }
   return r;
  }
  /* Ranger des places, du bord y0 vers l'intérieur y1. */
  const tracer=(groupes,y0,y1)=>{for(const xs of groupes){
   for(const x of xs)cases.push([enPlan(x,y0),enPlan(x+dim.large,y0),enPlan(x+dim.large,y1),enPlan(x,y1)]);
   for(const x of [...xs,xs.at(-1)+dim.large])lignes.push([enPlan(x,y0),enPlan(x,y1)]);
  }};
  tracer(debuts(0,dim.long,0,L,range&&o.envers),0,dim.long);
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
  // L'emprise est l'ombre des bâtiments : deux parties séparées dont un étage avance ne la comptent pas deux fois.
  const poses=objs.filter(b=>b.kind==='bat'&&!b.z0),bougees=new Set(poses.filter(b=>b.souche!==undefined&&modifies(b).length).map(b=>b.souche)),faites=new Set();
  const lEmprise=poses.reduce((a,b)=>{if(!bougees.has(b.souche))return a+emprise(b);if(faites.has(b.souche))return a;faites.add(b.souche);return a+V.reunir(poses.filter(q=>q.souche===b.souche).map(silhouette)).reduce((s,p)=>s+aire(p),0)},0);
  const part=x=>terrain?x/terrain*100:null,exterieures=som('parking',x=>places(x,dim).n);
  const n={RDC:0,RDJ:0,'Sous-sol':0};let couvert=0,pmr=0,rdjLibre=0,avecCouvert=false;
  for(const [b,i] of infos){
   if(!i)continue;for(const [k,s] of [[i.bas||'RDC',i.rdc],['RDJ',i.rdj?.parking],...i.ss.map(s=>['Sous-sol',s])])if(s){avecCouvert=true;n[k]+=s.places;couvert+=s.couvert;pmr+=s.pmr}
   const j=rdj(b,ratio,i);if(j?.hors&&!i.rdj.logements)rdjLibre+=j.plancher;
  }
  return{terrain,emprise:lEmprise,partEmprise:part(lEmprise),plancher:som('bat',b=>plancher(b,infos.get(b))),habitable:som('bat',b=>habitable(b,ratio,infos.get(b))),vert,partVert:part(vert),
   places:exterieures+n.RDC+n.RDJ+n['Sous-sol'],exterieures,rdc:n.RDC,rdj:n.RDJ,sousSol:n['Sous-sol'],pmr,couvert,avecCouvert,rdjLibre};
 }

 /* ---------- distances du bâtiment choisi aux limites du terrain et aux autres bâtiments ---------- */
 /* Elles se mesurent depuis l'étage qui avance le plus. */
 function distances(o,terrains,bats){
  if(o.kind==='bat'){const nu=b=>b.propres?{...b,propres:null,pts:silhouette(b)}:b;if(o.propres||bats.some(b=>b.propres)){bats=bats.filter(q=>q===o||!(o.souche!==undefined&&q.souche===o.souche&&V.touche(o.pts,q.pts))).map(nu);o=nu(o)}}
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
   if(q===o||q.id!==undefined&&q.id===o.id||o.souche!==undefined&&q.souche===o.souche&&V.touche(o.pts,q.pts))continue; // deux parties collées : pas de cote à 0 m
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
 /* Tout le contour est regardé, pas seulement les coins. Toucher la limite, au centimètre près, n'est pas dépasser. */
 const deborde=(o,terrains,p=o.kind==='bat'?silhouette(o):o.pts)=>terrains.length>0&&!LI.tient([p],terrains.map(t=>t.pts),LI.JEU);

 /* ---------- saisies de cotes : l'objet change, ou la valeur est refusée (false) ---------- */
 function fixerLongueur(o,i,x){
  if(x<COTE_MIN)return false;
  const p=propre(fixerCote(o.pts,i,x));
  if(!valide(p))return false;
  o.pts=p;return true;
 }
 function fixerHauteur(o,x){
  const H=hautTout(o),reste=H-hautMur(o),m=o.toit==='attique'&&reste?(x-o.h1)/(o.n-1+hauts(o).length):o.n>1?(x-reste-o.h1)/(o.n-1):null;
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

 const api={regard,cleNiveau,etageDe,dernier,auSol,modifies,silhouette,emprise,hautsDe,reunis,mitoyens,caches,visibles,bouches,cleMitoyens,moule,pans,part,parts,cleEnPlus,hautMur,HAUTS_MAX,nbHauts,hauts,cleToit,coupeToit,pentu,croupes,hautToit,toitBas,hautTout,faite,RATIO,PLACE,LIMITES,ARRONDI,RDJ,SOUS_SOL,hautSous,sousSols,ratioDe,rdj,plancher,habitable,etages,enM2,enRatio,longueur,orientation,places,totaux,distances,deborde,fixerLongueur,fixerHauteur,fixerDistance};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteCalculs=api;
})(typeof window==='undefined'?globalThis:window);
