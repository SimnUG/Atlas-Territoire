/* Les couches (road book 11) : dans quel ordre se superposent parkings, voies et espaces verts, et ce qui se voit de chacun. Aucun lien avec l'écran.
 * Le seul endroit où cet ordre est lu : la 3D, la vue de dessus, la coupe, la terre et la perspective s'en servent toutes. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,CL=node?require('clipper-lib'):root.ClipperLib,G=node?require('./geometrie'):root.MaquetteGeometrie;
 const {add,sub,cro,aire,dans}=G,RANG={vert:0,voirie:1,parking:2},seRange=o=>Object.hasOwn(RANG,o.kind);
 /* L'ordre de départ, du dessous vers le dessus : espaces verts, voies, parkings ; le plus récent au-dessus. */
 const depart=objs=>objs.filter(seRange).sort((a,b)=>RANG[a.kind]-RANG[b.kind]||a.id-b.id);
 /* Les éléments, du dessous vers le dessus. Un numéro inconnu ou en double est ignoré ; un élément oublié se place juste au-dessus des autres du même type. */
 function ordre(S){
  const l=depart(S.objs);if(!Array.isArray(S.couches))return l;const par=new Map(l.map(o=>[o.id,o])),r=[...new Set(S.couches)].map(id=>par.get(id)).filter(Boolean),la=new Set(r);
  for(const o of l)if(!la.has(o)){let i=r.findLastIndex(x=>x.kind===o.kind);if(i<0)i=r.findLastIndex(x=>RANG[x.kind]<RANG[o.kind]);r.splice(i+1,0,o)}
  return r;
 }
 /* Donner cet ordre au projet. Celui de départ ne s'écrit pas. */
 function poser(S,l){const d=depart(S.objs);if(l.length===d.length&&l.every((o,i)=>o===d[i]))delete S.couches;else S.couches=l.map(o=>o.id)}
 const ranger=S=>{if(S.couches!==undefined)poser(S,ordre(S))};
 /* Mettre l'élément id à la place i, comptée du dessous. */
 function deplacer(S,id,i){const l=ordre(S),k=l.findIndex(o=>o.id===id);if(k<0)return false;const j=Math.max(0,Math.min(l.length-1,i)),[o]=l.splice(k,1);l.splice(j,0,o);poser(S,l);return j!==k}

 /* ---------- contours ---------- */
 const Z=1000,vers=(p,plein=true)=>{const q=p.map(a=>({X:Math.round(a[0]*Z),Y:Math.round(a[1]*Z)}));if(CL.Clipper.Orientation(q)!==plein)q.reverse();return q},de=p=>p.map(a=>[a.X/Z,a.Y/Z]),nz=CL.PolyFillType.pftNonZero;
 const surface=l=>l.reduce((s,q)=>s+q.reduce((t,c,i)=>t+(i?-1:1)*Math.abs(aire(c)),0),0);
 function calcul(p,l,op){const c=new CL.Clipper(),r=new CL.PolyTree();c.AddPath(vers(p),CL.PolyType.ptSubject,true);c.AddPaths(l.map(q=>vers(q)),CL.PolyType.ptClip,true);c.Execute(op,r,nz,nz);return CL.JS.PolyTreeToExPolygons(r).map(e=>[de(e.outer),...(e.holes||[]).map(de)]).filter(q=>surface([q])>1e-3)}
 const boite=p=>{let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,y] of p){if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y}return[a,b,c,d]},pres=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
 const recouvre=(a,b)=>pres(boite(a.pts),boite(b.pts))&&surface(calcul(a.pts,[b.pts],CL.ClipType.ctIntersection))>.01;
 /* Un morceau [contour, trou…] en un seul contour : un aller et retour relie chaque trou au bord. */
 const relier=([p,...t])=>t.length?[...p,p[0],...t.flatMap(h=>[...h,h[0],p[0]])]:p;
 /* Ce qui se voit de chaque élément : { pieces : morceaux [contour, trou…], dessus : contours qui le recouvrent, cache : m² cachés }. Rend une fonction id → cela. */
 let gardes=[]; // les deux derniers dessins, pour ne pas refaire le calcul à chaque image
 function visibles(S){
  const l=ordre(S),cle=JSON.stringify(l.map(o=>[o.id,o.pts])),deja=gardes.find(g=>g.cle===cle);if(deja)return deja.f;
  const b=l.map(o=>boite(o.pts)),m=new Map();l.forEach((o,i)=>{
   const dessus=l.filter((x,j)=>j>i&&pres(b[i],b[j])).map(x=>x.pts),pieces=dessus.length?calcul(o.pts,dessus,CL.ClipType.ctDifference):[[o.pts]],cache=dessus.length?Math.max(0,Math.abs(aire(o.pts))-surface(pieces)):0;
   m.set(o.id,cache>.005?{pieces,dessus,cache}:{pieces:[[o.pts]],dessus:[],cache:0});
  });
  const f=id=>m.get(id)||{pieces:[],dessus:[],cache:0};gardes=[{cle,f},...gardes].slice(0,2);return f;
 }
 /* Les parties du trait [a, b] hors de ces contours. */
 function dehors([a,b],l){
  if(!l.length)return[[a,b]];const d=sub(b,a),t=[0,1];
  for(const p of l)p.forEach((c,i)=>{const e=sub(p[(i+1)%p.length],c),k=cro(d,e);if(Math.abs(k)<1e-9)return;const w=sub(c,a),s=cro(w,e)/k,u=cro(w,d)/k;if(s>0&&s<1&&u>=-1e-9&&u<=1+1e-9)t.push(s)});
  t.sort((x,y)=>x-y);const r=[];for(let i=1;i<t.length;i++){if(t[i]-t[i-1]<1e-6)continue;const m=add(a,d,(t[i]+t[i-1])/2);if(l.some(p=>dans(m,p)))continue;const x=r.at(-1);if(x&&x[1]===t[i-1])x[1]=t[i];else r.push([t[i-1],t[i]])}
  return r.map(([x,y])=>[add(a,d,x),add(a,d,y)]);
 }
 const tour=(p,l)=>p.flatMap((a,i)=>dehors([a,p[(i+1)%p.length]],l)); // le contour p, sans ce qui est caché
 /* Les places d'un parking dont une partie est cachée. */
 const placesCachees=(cases,l)=>l.length?cases.filter(c=>surface(calcul(c,l,CL.ClipType.ctIntersection))>.05):[];
 /* Le prochain élément qui se recouvre avec celui-ci, vers le dessus (1) ou le dessous (-1). Rend sa place, ou -1. */
 function prochain(S,id,sens){const l=ordre(S),k=l.findIndex(o=>o.id===id);if(k<0)return-1;for(let i=k+sens;i>=0&&i<l.length;i+=sens)if(recouvre(l[k],l[i]))return i;return-1}
 const api={RANG,seRange,depart,ordre,poser,ranger,deplacer,visibles,relier,dehors,tour,placesCachees,prochain,surface};
 if(node)module.exports=api;else root.MaquetteCouches=api;
})(typeof window==='undefined'?globalThis:window);
