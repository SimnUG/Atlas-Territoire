/* Les voies tracées par leur milieu (road book 11) : contour, virages et distance le long de la voie. Aucun lien avec l'écran.
 * milieu : les points cliqués ; largeur : celle de la voie, en mètres. Le contour en découle. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,dot,cro,lg,uni,simple,aire}=node?require('./geometrie'):root.MaquetteGeometrie;
 const LARGEUR=5,LARGEURS=[3,12],POINTE=Math.SQRT2; // au-delà d'un angle droit, l'extérieur du virage est coupé : pas de pointe qui dépasse
 const gauche=u=>[-u[1],u[0]],dire=x=>x.toFixed(2).replace('.',',').replace(/,?0+$/,'');
 /* Le tournant à chaque point, de -180° à 180°, positif à gauche. 0 aux deux bouts. */
 const tournants=m=>m.map((a,i)=>{if(!i||i===m.length-1)return 0;const u=sub(a,m[i-1]),v=sub(m[i+1],a);return Math.atan2(cro(u,v),dot(u,v))});
 /* Le contour de la voie. Rend {pts} ou {refus}. */
 function voie(m,largeur=LARGEUR){
  const n=m.length,h=largeur/2,serre={refus:'Ce virage est trop serré pour une voie de '+dire(largeur)+' m.'};if(n<2)return{refus:'Cliquer au moins deux points.'};
  const u=m.slice(1).map((b,i)=>uni(sub(b,m[i]))),L=m.slice(1).map((b,i)=>lg(sub(b,m[i]))),w=tournants(m);if(L.some(l=>l<.05))return serre;
  if(w.some(x=>Math.abs(x)>Math.PI*.95))return serre;const k=w.map(x=>h*Math.tan(x/2)); // ce que le virage prend sur chaque tronçon, à l'intérieur
  for(let i=0;i<L.length;i++)for(const s of [1,-1])if(Math.max(0,s*k[i])+Math.max(0,s*k[i+1])>L[i]-.01)return serre;
  const bord=s=>m.flatMap((a,i)=>{ // s : 1 à gauche, -1 à droite
   if(!i||i===n-1)return[add(a,gauche(u[i?i-1:0]),s*h)];if(Math.abs(w[i])<1e-6)return[add(a,gauche(u[i]),s*h)];
   const p=add(a,gauche(u[i-1]),s*h),t=-s*k[i];if(t<=0||Math.abs(w[i])<=Math.PI/2+1e-9)return[add(p,u[i-1],t)]; // le coin, à l'intérieur comme à l'extérieur
   const c=Math.cos(w[i]/2),x=h*(POINTE-c)/Math.sin(Math.abs(w[i])/2);return[add(p,u[i-1],x),add(add(a,gauche(u[i]),s*h),u[i],-x)];
  });
  const pts=[...bord(-1),...bord(1).reverse()].filter((a,i,l)=>lg(sub(a,l[(i+1)%l.length]))>.001);
  return pts.length>2&&aire(pts)>1&&simple(pts)?{pts}:{refus:'La voie se recouvre elle-même. Choisir un autre point.'};
 }
 /* La distance le long du milieu, du départ de la voie jusqu'à la hauteur du point q. Continue d'un bord à l'autre des virages.
  * Rend {s, i : le tronçon}. */
 function reperer(m,largeur){
  const h=largeur/2,k=tournants(m).map(w=>Math.tan(w/2)),l=[];let s=0;for(let i=0;i<m.length-1;i++){const d=sub(m[i+1],m[i]),L=lg(d);l.push({a:m[i],u:uni(d),L,s,k0:k[i],k1:k[i+1]});s+=L}
  return q=>{let r=null;l.forEach((t,i)=>{const d=sub(q,t.a),x=dot(d,t.u),y=dot(d,gauche(t.u)),z=Math.max(-h,Math.min(h,y)),g=z*t.k0,f=t.L-z*t.k1,ecart=Math.max(0,Math.abs(y)-h)+Math.max(0,g-x,x-f);if(!r||ecart<r.ecart-1e-9)r={ecart,i,s:t.s+t.L*Math.max(0,Math.min(1,(x-g)/Math.max(.01,f-g)))}});return r};
 }
 const longueur=m=>m.slice(1).reduce((s,b,i)=>s+lg(sub(b,m[i])),0);
 /* Le point du milieu à la distance s du départ. */
 function au(m,s){for(let i=0;i<m.length-1;i++){const L=lg(sub(m[i+1],m[i]));if(s<=L||i===m.length-2)return add(m[i],uni(sub(m[i+1],m[i])),Math.max(0,Math.min(L,s)));s-=L}return m[0]}
 const api={LARGEUR,LARGEURS,voie,reperer,longueur,au};
 if(node)module.exports=api;else root.MaquetteVoies=api;
})(typeof window==='undefined'?globalThis:window);
