/* Outils communs aux tests des façades : plans d'essai et relecture des formes dessinées, sans passer par le code testé. */
'use strict';
const assert=require('node:assert/strict');
const T=require('three');
const J='../../public/maquette-3d/';
const {add,sub,lg}=require(J+'geometrie'),C=require(J+'plan-calculs'),L=require(J+'plans'),D=require(J+'donnees'),F=require(J+'facades'),S=require(J+'styles');
const trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);
const construire=(o,p)=>F.construire(o,p,(x,c)=>C.lire(x,c),S.complet(o),trianguler);

const FORMES={...D.FORMES,biais:[[0,0],[30,0],[30,13],[0,11.5]],libre:[[0,0],[18,-3],[27,8],[14,17],[3,12]]};
const bat=(pts,plus={})=>({id:1,kind:'bat',pts:pts.map(p=>p.slice()),n:2,h1:3,h:2.8,z0:0,toit:'plat',ret:1.5,pente:35,...plus});
const POSES=[['fenetre',1.2],['fenetre',2.4],['coulissante',1.6],['porte',.93]];
/* Un plan qui porte, sur chaque façade, autant d'ouvertures que la place le permet, jamais au milieu : un sens inversé se verrait. */
function percer(o){
 const p=L.neuf(o);let k=0;
 p.niv.forEach((n,i)=>{
  n.murs=[{id:'m1',type:'cloison',a:[1,1],b:[2,1]}];
  C.facades(p.contours[i]).forEach((m,j)=>{const l=C.long(m);let d=.5;for(let q=0;q<3;q++){const [type,w]=POSES[(k+j)%4];if(d+w+.3>l)break;k++;n.ouvertures.push({id:'o'+k,type,mur:m.id,d:d+w/2,l:w,cote:1,charn:0});d+=w+.45+q*.2}
   if(l>5)n.balcons.push({id:'b'+j,mur:m.id,d:l-1.9,l:3.2,p:1.4,log:null});
  });
 });
 return p;
}
/* Rectangles de face d'une matière : [milieu à plat, largeur, bas, haut], un par paire de triangles. */
function rectangles(lot){
 const r=[];if(!lot)return r;
 for(let i=0;i<lot.p.length;i+=18){
  const q=[];for(let j=0;j<18;j+=3)q.push(lot.p.slice(i+j,i+j+3));const n=lot.n.slice(i,i+3);if(Math.abs(n[1])>.01)continue;
  const a=[q[0][0],-q[0][2]],b=[q[1][0],-q[1][2]],y=q.map(v=>v[1]);r.push({m:[(a[0]+b[0])/2,(a[1]+b[1])/2],l:lg(sub(b,a)),bas:Math.min(...y),haut:Math.max(...y),n:[n[0],-n[2]]});
 }
 return r;
}
/* Là où chaque ouverture doit être, calculé depuis le plan seul : sur la face extérieure du mur, puis en retrait du tableau. */
function attendues(o,p,types){
 const l=[];
 p.niv.forEach((n,i)=>{if(!L.dessine(n)||i>=o.n&&o.toit==='pente')return;const z=o.z0+(i?o.h1+(i-1)*o.h:0);
  for(const m of C.facades(p.contours[i]))for(const q of n.ouvertures)if(q.mur===m.id&&types.includes(q.type)){const u=C.sens(m);l.push({m:add(add(m.a,u,q.d),[u[1],-u[0]],C.EPAIS.facade/2-F.RETRAIT),l:q.l,z,q})}
 });
 return l;
}
/* Chaque ouverture attendue se retrouve une fois et une seule, et rien d'autre n'est dessiné. */
function comparer(vus,attendus,nom){
 assert.equal(vus.length,attendus.length,nom);const reste=vus.slice();
 for(const a of attendus){
  const i=reste.findIndex(v=>lg(sub(v.m,a.m))<.005&&Math.abs(v.l-a.l)<.005&&v.bas>=a.z&&v.bas<a.z+1);
  assert.ok(i>=0,nom+' : ouverture '+a.q.id+' ('+a.q.type+') absente ou mal placée');reste.splice(i,1);
 }
}
/* Une porte est une boîte : sa face avant, puis son dos, puis ses chants. Seule la face avant compte. */
const portes=r=>rectangles(r.lots.porte).filter(v=>v.l>.2).filter((_,i)=>i%2===0);
module.exports={FORMES,construire,bat,percer,rectangles,portes,attendues,comparer};
