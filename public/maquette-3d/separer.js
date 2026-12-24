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
 const api={depuis,REFUS,COLLE,MINI,couper,cotesDe,surContour,enFace,contre,touche,reunir,commun,ecarter,relier,voisines};
 if(node)module.exports=api;else root.MaquetteSeparer=api;
})(typeof window==='undefined'?globalThis:window);
