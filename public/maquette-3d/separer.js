/* Séparer un bâtiment en deux, et ce que deux parties collées doivent savoir l'une de l'autre (road book 9). Aucun lien avec l'écran.
 * Les contours sont en mètres, dans le sens direct. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const L=node?require('clipper-lib'):root.ClipperLib,G=node?require('./geometrie'):root.MaquetteGeometrie,U=node?require('./union'):root.MaquetteUnion;
 const {add,sub,dot,cro,lg,uni,mil,aire,dans,pied,croise,valide,retrait,COTE_MIN}=G,ECH=10000;
 const MINI=10,COLLE=.02; // surface du plus petit morceau, en m² ; deux murs plus proches se touchent, en mètres
 const REFUS={meme:'Choisir deux façades différentes.',trait:'Ce trait ne coupe pas le bâtiment en deux. Choisir deux autres points.',petit:'Un des deux morceaux est trop petit.'};
 const borne=x=>Math.max(0,Math.min(1,x)),suivant=(p,i)=>p[(i+1)%p.length];

 /* ---------- la coupe ---------- */
 /* Le point du contour le plus proche de q : {q, i : son côté, d : distance}. */
 function surContour(p,q){
  let m=null;p.forEach((a,i)=>{const b=suivant(p,i),t=borne(pied(q,a,b).t),c=add(a,sub(b,a),t),d=lg(sub(q,c));if(!m||d<m.d-1e-9)m={q:c,i,d}});return m;
 }
 /* Un point trop près d'un coin pour laisser un vrai mur se pose sur ce coin. */
 const surCoin=(p,q)=>p.find(a=>lg(sub(a,q))<COTE_MIN)?.slice()||q;
 const cotesDe=(p,q)=>p.flatMap((a,i)=>{const b=suivant(p,i),f=pied(q,a,b);return lg(sub(q,add(a,sub(b,a),borne(f.t))))<1e-6?[i]:[]});
 /* « Angles droits » : depuis le point q du côté i, la première façade rencontrée tout droit vers l'intérieur. null si le côté n'a rien en face. */
 function enFace(p,i,q){
  const u=uni(sub(suivant(p,i),p[i])),v=[-u[1],u[0]];let m=null;
  p.forEach((a,j)=>{const e=sub(suivant(p,j),a),k=cro(v,e);if(j===i||Math.abs(k)<1e-9)return;const w=sub(a,q),t=cro(w,e)/k,s=cro(w,v)/k;if(t>.05&&s>-1e-9&&s<1+1e-9&&(m===null||t<m))m=t});
  return m===null?null:add(q,v,m);
 }
 /* Couper le contour p par un trait droit de a à b, deux points de ses façades. Rend {morceaux : [celui qui garde le premier coin, l'autre]}, ou {refus}. */
 function couper(p,a,b){
  [a,b]=[a,b].map(q=>surCoin(p,surContour(p,q).q));const A=cotesDe(p,a),B=cotesDe(p,b),n=p.length;if(!A.length||!B.length)return{refus:REFUS.trait};
  if(lg(sub(a,b))<.01||A.some(i=>B.includes(i)))return{refus:REFUS.meme};
  const l=lg(sub(b,a));
  if(p.some((c,i)=>croise(a,b,c,suivant(p,i)))||!dans(mil(a,b),p)||p.some(c=>{const f=pied(c,a,b);return f.t*l>.01&&f.t*l<l-.01&&lg(sub(c,f.p))<.01}))return{refus:REFUS.trait};
  // Le contour avec les deux points de coupe, puis d'un point à l'autre dans chaque sens.
  const t=[];p.forEach((c,i)=>{const d=suivant(p,i);t.push(c);for(const q of [a,b].filter(q=>lg(sub(q,c))>1e-6&&lg(sub(q,d))>1e-6&&cotesDe(p,q)[0]===i).sort((x,y)=>lg(sub(x,c))-lg(sub(y,c))))t.push(q)});
  const ou=q=>t.findIndex(c=>lg(sub(c,q))<1e-6),i=ou(a),j=ou(b),de=(x,y)=>{const r=[];for(let k=x;;k=(k+1)%t.length){r.push(t[k].slice());if(k===y)return r}};
  let l2=[de(i,j),de(j,i)];const premier=l2.findIndex(m=>m.some(c=>lg(sub(c,p[0]))<1e-6)&&!(lg(sub(p[0],a))<1e-6||lg(sub(p[0],b))<1e-6));
  if(premier===1||premier<0&&lg(sub(p[0],b))<1e-6)l2.reverse(); // le premier coin est sur le trait : le morceau qui en part
  // Chaque morceau commence par le premier de ses coins dans l'ordre du bâtiment.
  l2=l2.map(m=>{let k=0;for(const c of p){const x=m.findIndex(q=>lg(sub(q,c))<1e-6);if(x>=0){k=x;break}}return[...m.slice(k),...m.slice(0,k)]});
  if(l2.some(m=>aire(m)<MINI))return{refus:REFUS.petit};
  if(l2.some(m=>!valide(m)||!retrait(m,.15)))return{refus:REFUS.trait};
  return{morceaux:l2,a,b};
 }

 /* ---------- deux contours qui se touchent ---------- */
 /* Les parties du mur ab contre lesquelles le contour c est posé : [début, fin] en mètres depuis a. */
 function contre(a,b,c){
  const v=sub(b,a),l=lg(v),u=uni(v),r=[];if(l<1e-6)return r;
  c.forEach((d,i)=>{const e=suivant(c,i),w=sub(e,d);if(dot(uni(w),u)>-.999)return;const x=sub(d,a),y=sub(e,a);if(Math.abs(cro(u,x))>COLLE||Math.abs(cro(u,y))>COLLE)return;const t0=Math.max(0,dot(y,u)),t1=Math.min(l,dot(x,u));if(t1-t0>.05)r.push([t0,t1])});
  return r.sort((p,q)=>p[0]-q[0]);
 }
 const touche=(p,q)=>p.some((a,i)=>contre(a,suivant(p,i),q).length>0);

 const ent=p=>p.map(a=>({X:Math.round(a[0]*ECH),Y:Math.round(a[1]*ECH)})),met=p=>p.map(a=>[a.X/ECH,a.Y/ECH]);
 function clip(type,sujets,outils=[]){
  const c=new L.Clipper(),r=new L.Paths();c.AddPaths(sujets.map(ent),L.PolyType.ptSubject,true);if(outils.length)c.AddPaths(outils.map(ent),L.PolyType.ptClip,true);
  c.Execute(type,r,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);return r;
 }
 /* Le même contour, sans point inutile, en partant de son point le plus proche de q. */
 const depuis=(b,q)=>{const i=b.reduce((m,a,j)=>lg(sub(a,q))<lg(sub(b[m],q))-1e-6?j:m,0);return[...b.slice(i),...b.slice(0,i)]};
 /* Des contours collés réunis en un seul, ou en plusieurs s'ils ne se touchent pas tous. Un écart de moins de deux centimètres est refermé. */
 function reunir(ps){
  let r=clip(L.ClipType.ctUnion,ps);
  if(r.filter(x=>L.Clipper.Area(x)>0).length>1){const f=(x,d)=>{const o=new L.ClipperOffset(100,1),y=new L.Paths();o.AddPaths(x,L.JoinType.jtMiter,L.EndType.etClosedPolygon);o.Execute(y,d*ECH);return y};r=f(f(r,COLLE*.55),-COLLE*.55)}
  return r.map(met).filter(p=>aire(p)>.01).map(p=>depuis(U.lisser(p,.003),ps[0][0])).sort((a,b)=>aire(b)-aire(a));
 }
 /* Ce qui est à la fois dans les contours a et dans les contours b. mini : surface du plus petit morceau gardé, en m². */
 function commun(a,b,mini=1){return clip(L.ClipType.ctIntersection,a,b).map(met).filter(p=>aire(p)>=Math.max(1e-6,mini)).map(p=>U.lisser(p,.003)).filter(p=>p.length>2).sort((x,y)=>aire(y)-aire(x))}
 /* Ce qui est dans les contours a sans être dans les contours b. */
 const moins=(a,b)=>clip(L.ClipType.ctDifference,a,b).map(met).filter(p=>Math.abs(aire(p))>1e-4).map(p=>U.lisser(p,.003)).filter(p=>p.length>2);
 /* Le contour dont chaque côté est repoussé de k(i) mètres vers l'extérieur. */
 function ecarter(p,k){
  const n=p.length;return p.map((b,i)=>{const j=(i-1+n)%n,u=uni(sub(b,p[j])),v=uni(sub(suivant(p,i),b)),x=cro(u,v),A=add(b,[u[1],-u[0]],k(j)),B=add(b,[v[1],-v[0]],k(i));return Math.abs(x)<.02?B:add(A,u,cro(sub(B,A),v)/x)});
 }

 /* ---------- les parties d'un même bâtiment d'origine ---------- */
 /* Chaque partie sait retrouver les autres. Ce lien ne s'enregistre pas : il est reposé à chaque lecture de la maquette. */
 const LIEN=Symbol('autres parties');
 /* objs : les objets de la maquette ; bats() : ses bâtiments ; base(o) : hauteur du rez-de-chaussée d'un bâtiment, vue du même point pour tous. */
 function relier(objs,bats,base=()=>0){const l={bats,base};for(const o of objs)if(o.souche!==undefined)o[LIEN]=l;else delete o[LIEN]}
 /* Les parties sœurs du bâtiment o qui le touchent, et dz : de combien leur rez-de-chaussée est au-dessus du sien. */
 function voisines(o){
  const l=o[LIEN];if(!l||o.souche===undefined)return[];
  return l.bats().filter(q=>q.souche===o.souche&&q.id!==o.id&&touche(o.pts,q.pts)).map(q=>({o:q,dz:l.base(q)-l.base(o)}));
 }
 /* ---------- « Le même bâtiment » ---------- */
 /* Des parties qui se touchent et portent le même numéro, corps, ne font qu'un bâtiment : une seule cage d'escalier, un seul plan. corps est le numéro de la partie qui donne son nom à l'ensemble.
  * Le nom d'un plan : le numéro de sa partie, ou les numéros de toutes ses parties. vp : une version, quand le plan d'une partie a dû être refait sans effacer l'ancien. */
 const cle=o=>o.parts?o.id:o.vp?o.id+':'+o.vp:o.id,parNumero=(a,b)=>a.id-b.id;
 const touches=new Map(),seTouchent=(p,q)=>{const k=JSON.stringify([p,q]);if(!touches.has(k)){if(touches.size>600)touches.clear();touches.set(k,touche(p,q))}return touches.get(k)};
 /* Les bâtiments de la liste qui se touchent, de proche en proche, à partir de o. */
 function proches(o,l){const r=[o],reste=l.filter(q=>q!==o);for(let i=0;i<r.length;i++)for(let j=reste.length-1;j>=0;j--)if(seTouchent(r[i].pts,reste[j].pts))r.push(...reste.splice(j,1));return r.sort(parNumero)}
 /* Toutes les parties du même bâtiment que o, lui compris. */
 const membres=o=>{const l=o[LIEN];return!l||o.parts||o.corps===undefined?[o]:proches(o,l.bats().filter(q=>q.corps===o.corps&&q.souche===o.souche))};
 /* La partie qui donne son nom ; puis toutes les parties, elle d'abord : « partie 1, partie 2 ». */
 const premiere=l=>l.find(p=>p.id===p.corps)||l.slice().sort(parNumero)[0],rangees=l=>{const t=premiere(l);return[t,...l.filter(p=>p!==t).sort(parNumero)]};
 /* Des contours collés réunis en gardant leurs points exacts : ceux des façades restent, ceux du trait de coupe disparaissent. */
 function assembler(ps){
  if(ps.length<2)return ps;const S=ps.flatMap((p,j)=>p.map(a=>({a,j}))),pres=(a,b)=>lg(sub(a,b))<.003;
  return reunir(ps).map(c=>{
   c=c.map(q=>S.find(s=>pres(s.a,q))?.a.slice()||q);
   return depuis(remettre(c,S.filter(({a,j})=>!S.some(s=>s.j!==j&&pres(s.a,a))).map(s=>s.a)),ps[0][0]);
  });
 }
 /* Remettre dans un contour les points de ses côtés qui comptaient pour deux façades. */
 function remettre(c,l){
  for(const a of l){if(c.some(q=>lg(sub(q,a))<.003))continue;const i=c.findIndex((q,k)=>{const b=suivant(c,k),f=pied(a,q,b);return f.t>0&&f.t<1&&lg(sub(a,f.p))<.003});if(i>=0)c.splice(i+1,0,a.slice())}
  return c;
 }
 /* Ce que toutes les parties d'un même bâtiment ont en commun : un palier dessert les deux côtés. */
 const COMMUNS=['alt','h1','h','hj','z0','sous','hs','sansRdj','rdjCompte'];
 const contours=new Map();
 /* Les parties l vues comme un seul bâtiment, sur leur contour réuni. Il n'est jamais enregistré. */
 function former(l){
  if(l.length<2)return l[0];const t=premiere(l),p=l.slice().sort((a,b)=>(a.branche||'')<(b.branche||'')?-1:(a.branche||'')>(b.branche||'')?1:a.id-b.id),k=JSON.stringify(p.map(q=>q.pts));
  if(!contours.has(k)){if(contours.size>200)contours.clear();contours.set(k,assembler(p.map(q=>q.pts))[0])}
  const o={id:l.slice().sort(parNumero).map(cle).join('+'),kind:'bat',nom:t.nom,pts:contours.get(k),n:Math.max(...l.map(q=>q.n)),toit:'plat',ret:2,pente:35,souche:t.souche,parts:p},m=t[LIEN];
  for(const c of COMMUNS)if(t[c]!==undefined)o[c]=t[c];
  if(m)o[LIEN]={bats:()=>m.bats().filter(q=>!l.some(x=>x.id===q.id)),base:m.base};return o;
 }
 /* Le bâtiment réuni dont o est une partie, ou null ; et ce qui a son propre plan : lui, ou le bâtiment réuni. */
 const groupe=o=>{const l=membres(o);return l.length>1?former(l):null},unite=o=>groupe(o)||o;
 const unites=l=>{const vus=new Set();return l.flatMap(o=>{if(vus.has(o.id))return[];const m=membres(o);for(const q of m)vus.add(q.id);return[former(m)]})};
 /* Le contour b après que son voisin est passé de a0 à a1 : le mur commun reste collé. null si b n'y survit pas. */
 function suivreMur(a0,a1,b){
  const plus=[];
  a0.forEach((a,i)=>{const e=suivant(a0,i),u=uni(sub(e,a)),v=[-u[1],u[0]];for(const [t0,t1] of contre(a,e,b))a1.forEach((c,j)=>{
   // Un côté tourné vers l'ancien mur : ce qui s'est ouvert entre les deux revient à b.
   const d=suivant(a1,j),x0=dot(sub(c,a),u),x1=dot(sub(d,a),u),y0=dot(sub(c,a),v),y1=dot(sub(d,a),v);if(x1-x0<1e-6)return;const g=Math.max(t0,x0),h=Math.min(t1,x1);if(h-g<.01)return;
   const y=x=>Math.max(0,y0+(y1-y0)*(x-x0)/(x1-x0)),en=(x,z)=>add(add(a,u,x),v,z);if(Math.max(y(g),y(h))>.001)plus.push([en(g,-.005),en(h,-.005),en(h,y(h)),en(g,y(g))]);
  })});
  if(!plus.length&&!commun([a1],[b],.001).length)return b;
  const r=clip(L.ClipType.ctDifference,plus.length?reunir([b,...plus]):[b],[a1]).map(met).filter(p=>aire(p)>.01).sort((x,y)=>aire(y)-aire(x))[0];if(!r)return null;
  const libres=b.filter(q=>!a0.some((a,i)=>{const e=suivant(a0,i),f=pied(q,a,e);return lg(sub(q,add(a,sub(e,a),borne(f.t))))<COLLE})),c=depuis(remettre(U.lisser(r,.003).map(q=>[...b,...a1].find(x=>lg(sub(x,q))<.001)?.slice()||q),libres),b[0]);
  return aire(c)>=MINI&&valide(c)?c:null;
 }
 const api={cle,membres,proches,premiere,rangees,assembler,COMMUNS,former,groupe,unite,unites,suivreMur,depuis,remettre,moins,REFUS,COLLE,MINI,couper,cotesDe,surContour,enFace,contre,touche,reunir,commun,ecarter,relier,voisines};
 if(node)module.exports=api;else root.MaquetteSeparer=api;
})(typeof window==='undefined'?globalThis:window);
