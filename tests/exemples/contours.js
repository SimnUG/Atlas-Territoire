'use strict';
/* Bâtiments et demandes tirés au hasard, toujours les mêmes d'un essai à l'autre : la graine fixe le tirage. */
const {tour,aire,add}=require('../../public/maquette-3d/geometrie');
function hasard(graine){let a=graine>>>0;const h=()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
 h.entre=(x,y)=>x+(y-x)*h();h.dixieme=(x,y)=>Math.round(h.entre(x,y)*10)/10;h.un=l=>l[Math.floor(h()*l.length)];return h}
const FORMES={
 barre:h=>{const A=h.dixieme(18,50),l=h.dixieme(8,17);return[[0,0],[A,0],[A,l],[0,l]]},
 l:h=>{const a=h.dixieme(24,42),b=h.dixieme(24,40),x=h.dixieme(8.5,15),y=h.dixieme(8.5,15);return[[0,0],[a,0],[a,y],[x,y],[x,b],[0,b]]},
 u:h=>{const a=h.dixieme(34,50),x=h.dixieme(8.5,13),z=h.dixieme(8.5,13),y=h.dixieme(8.5,14),b=h.dixieme(22,36),c=h.dixieme(22,36);return[[0,0],[a,0],[a,c],[a-z,c],[a-z,y],[x,y],[x,b],[0,b]]},
 t:h=>{const a=h.dixieme(30,48),y=h.dixieme(8.5,14),w=h.dixieme(8.5,14),x=h.dixieme(8,a-w-8),b=h.dixieme(22,34);return[[x,0],[x+w,0],[x+w,b-y],[a,b-y],[a,b],[0,b],[0,b-y],[x,b-y]]},
 z:h=>{const a=h.dixieme(18,28),y=h.dixieme(9,14),w=h.dixieme(9,13),b=h.dixieme(16,26),c=h.dixieme(18,28);return[[0,0],[a,0],[a,b],[a+c-w,b],[a+c-w,b+y],[a-w,b+y],[a-w,y],[0,y]]},
 plot:h=>{const a=h.dixieme(14,23),b=h.dixieme(14,23);return[[0,0],[a,0],[a,b],[0,b]]},
 maison:h=>{const a=h.dixieme(8,13),b=h.dixieme(7,10);return[[0,0],[a,0],[a,b],[0,b]]},
 trapeze:h=>{const a=h.dixieme(22,44),l=h.dixieme(10,16),e=h.dixieme(-5,5),f=h.dixieme(-4,4);return[[0,0],[a,h.dixieme(-1,1)],[a+f,Math.max(8.5,l+e)],[h.dixieme(-3,3),l]]},
 coude:h=>{const l=h.dixieme(9,14),a=h.dixieme(18,30),b=h.dixieme(18,30),w=h.entre(.35,1.2),p=[a,0],u=[Math.cos(w),Math.sin(w)],n=[-Math.sin(w),Math.cos(w)],k=l*Math.tan(w/2);return[[0,0],p,add(p,u,b),add(add(p,u,b),n,l),[a-k,l],[0,l]]},
 pentagone:h=>{const r=h.dixieme(11,16),n=h.un([5,6,8]),e=h.entre(1,1.5);return Array.from({length:n},(_,i)=>{const w=2*Math.PI*i/n+.2,k=h.entre(.92,1.06);return[r*e*k*Math.cos(w),r*k*Math.sin(w)]})},
 biais:h=>{const a=h.dixieme(24,40),x=h.dixieme(9,13),y=h.dixieme(9,13),b=h.dixieme(24,36);return[[0,h.dixieme(-1.5,1.5)],[a,h.dixieme(-1.5,1.5)],[a+h.dixieme(-2,2),y],[x+h.dixieme(-1,1),y+h.dixieme(-.6,.6)],[x+h.dixieme(-1,1),b],[h.dixieme(-1.5,1.5),b+h.dixieme(-2,2)]]}
};
/* Un contour au hasard, tourné n'importe comment, avec un premier coin et un sens de départ quelconques. */
function contour(h,forme=h.un(Object.keys(FORMES)),tourne=true){
 let p=FORMES[forme](h);if(aire(p)<0)p=p.reverse();
 if(tourne){const w=h.entre(-Math.PI,Math.PI);p=p.map(q=>tour(q,w));const k=Math.floor(h()*p.length);p=[...p.slice(k),...p.slice(0,k)]}
 return{forme,p};
}
const MOYENNES={T1:[27,34],T2:[40,50],T3:[58,72],T4:[78,92],T5:[95,112]};
/* Des logements au hasard, jusqu'à remplir la part voulue du contour. */
function demande(h,surface,part,types=['T1','T2','T2','T3','T3','T4','T5']){
 const m={},n={};let s=0;
 for(let i=0;i<60;i++){
  const t=h.un(types);m[t]??=Math.round(h.entre(...MOYENNES[t])*2)/2;
  if(s+m[t]>surface*part)continue;n[t]=(n[t]||0)+1;s+=m[t];
 }
 return Object.keys(n).sort().map(type=>({type,n:n[type],m:m[type]}));
}
module.exports={hasard,contour,demande,FORMES,MOYENNES};
