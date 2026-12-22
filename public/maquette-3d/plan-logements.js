/* Les pièces d'un logement, dans une tranche de bande comprise entre le palier et la façade.
 * Repère du logement : t depuis le bord du séjour, v depuis le palier. La façade est en v=D(t), droite ou biaise :
 * le séjour absorbe les biais, les chambres restent proches du rectangle. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {PALIER}=node?require('./plan-circulation'):root.PlanCirculation;
 const BALCON={T1:5,T2:6,T3:7,T4:8,T5:9},RANG=1.75,EAU=2.25,CHAMBRE=9.1;
 const surfBalcon=k=>BALCON['T'+(k+1)];

 /* Mesures d'une tranche [x,y] de la bande B, retournée si m vaut -1. */
 function lecteur(B,x,y,m){
  const W=y-x,u=t=>m>0?x+t:y-t,E=1e-4;
  const S=(a,b,r=0)=>b-a<1e-6?0:B.surface(Math.min(u(a),u(b)),Math.max(u(a),u(b)),r);
  const D=(t,vers=0)=>B.d(Math.max(x+E,Math.min(y-E,u(t)+m*vers*E*5)));
  const pans=(a,b)=>{const l=B.pans(Math.min(u(a),u(b)),Math.max(u(a),u(b))).map(p=>m>0?{a:p.a-x,b:p.b-x,da:p.da,db:p.db}:{a:y-p.b,b:y-p.a,da:p.db,db:p.da});return l.map(p=>({...p,l:Math.hypot(p.b-p.a,p.db-p.da),k:Math.hypot(1,(p.db-p.da)/Math.max(1e-6,p.b-p.a))}))};
  const porte=m>0?[B.porte[0]-x,B.porte[1]-x]:[y-B.porte[1],y-B.porte[0]];
  /* Surface entre cloisons d'une pièce [a,b] qui va de v=r à la façade. */
  const net=(a,b,r,ea=.035,eb=.035)=>S(a,b,r)-ea*Math.max(0,D(a,1)-r)-eb*Math.max(0,D(b,-1)-r)-.035*(b-a)-.15*pans(a,b).reduce((s,p)=>s+p.l,0);
  /* Le plus long pan de façade droit devant [a,b] : pour une fenêtre ou un balcon. */
  const pan=(a,b)=>pans(a,b).reduce((n,p)=>!n||p.l>n.l?p:n,null);
  const fenetre=(a,b,l,mini=.8)=>{const p=pan(a,b);if(!p)return null;const w=Math.min(l,p.l-.5);return w<mini?null:{t:(p.a+p.b)/2,v:(p.da+p.db)/2,l:w}};
  return{B,x,y,m,W,u,S,D,pans,pan,porte,net,fenetre,O:B.vers(m>0?x:y,0),U:m>0?B.U:[-B.U[0],-B.U[1]],V:B.V};
 }
 /* Chambres côte à côte, de la droite vers la gauche : au moins 9 m², une fenêtre, des proportions correctes. */
 function chambres(q,k,fin,r,mini,plus,coin=0){
  const l=[];let b=fin;
  for(let i=k;i>=1;i--){
   let w=mini(i),ok=false;const eb=b>q.W-.01?.15:.035;
   for(;w<7.5;w+=.05){const a=b-w;if(a<2.4)return null;if(q.net(a,b,r,.035,eb)-(i===1?coin:0)>=CHAMBRE&&Math.min(q.D(a,1),q.D(b,-1))-r>1.5&&q.fenetre(a,b,1.4)){ok=true;break}}
   if(!ok)return null;w+=plus;const a=b-w;if(!q.fenetre(a,b,1.4))return null;l.unshift({a,b});b=a;
  }
  return l;
 }
 /* Où mettre la porte du palier : dans [a,b], et devant le palier. */
 const placePorte=(q,a,b,voulue)=>{const x=Math.max(a,q.porte[0]+.55),y=Math.min(b,q.porte[1]-.55);return x>y+1e-6?null:Math.max(x,Math.min(y,voulue))};

 /* ---------- balcon ---------- */
 /* Balcon pris dans l'emprise, devant le séjour [0,s] : mur extérieur de 30 cm derrière lui. */
 function loggia(q,k,s,ouvert){
  const S=surfBalcon(k);let bon=null;
  for(const p of q.pans(0,s)){
   const g0=p.a<.01,g1=p.b>s-.01,dispo=p.b-p.a-(g0?.12:.3)-(g1?.05:.3);if(dispo<1.4)continue;
   let l=S/1.6,plein=l>dispo-1.2&&!ouvert;if(plein)l=dispo;else l=Math.min(l,dispo-(ouvert?.2:0));if(l<1.3)continue;
   const pv=S/l,h=pv+.3*p.k,f=t=>p.da+(p.db-p.da)*(t-p.a)/(p.b-p.a);
   // Contre un bout du pan ou contre l'autre : sur une façade biaise, un seul des deux laisse assez de place derrière.
   for(const fin of plein?[false]:[false,true]){
    const e0=fin?p.b-(g1?.05:.3)-l-.15:g0?0:p.a,e1=fin||plein?p.b:e0+(g0?.12:.3)+l+.15,retour0=fin||!g0,retour1=!(fin||plein)||!g1;
    const reste=Math.min(f(e0),f(e1))-h;if(reste<(plein?2.3:1.9))continue;
    const n={e0,e1,h,l,pv,f,retour0,retour1,reste,perte:S+.3*(e1-e0)*p.k+(retour0+retour1)*.3*pv,x:reste+(plein?0:fin?.4:1)};if(!bon||n.x>bon.x)bon=n;
   }
  }
  return bon;
 }

 /* ---------- modèles ---------- */
 /* o : m (sens), k (chambres), dedans (balcon dans l'emprise), bout (le séjour prend aussi le bout du palier), souple. */
 function modele(B,x,y,o){
  const q=lecteur(B,x,y,o.m),{k}=o,W=q.W;if(W<3.6)return null;
  const moyen=q.S(0,W)/W,l=k===0?(moyen>6.6?[studio,couloir]:[studio]):moyen>6.9?[profond,courant]:moyen>6.3?[courant,profond]:[courant];
  for(const f of l){const r=f(q,k,o);if(r)return{...r,q,o}}
  return null;
 }
 /* Le séjour [0,s] : assez grand, avec une fenêtre. Rend le balcon ou null. */
 function sejour(q,k,s,o,mini,prise=0){
  const aire=q.net(0,s,0,.15,.035)-prise+(o.bout?PALIER*s:0);let bal=null;
  if(o.dedans){bal=loggia(q,k,s,k===0);if(!bal)return null}
  if(aire-(bal?bal.perte:0)<mini)return null;
  if(!bal&&!q.fenetre(0,s,2.4,1))return null;
  if(!o.dedans){const p=q.pan(0,s);if(p.l<2.2)return null}
  return{bal};
 }
 /* Rangée d'entrée et de pièces d'eau contre le palier, chambres en façade. */
 function courant(q,k,o){
  const W=q.W,r=RANG,z=EAU,wc=k>2?.55:0;
  if(!q.B.sol(...[q.u(W),q.u(W-z-1.6)].sort((a,b)=>a-b)))return null;
  const mini=i=>i===k?Math.max(2.65,z+(k===1?1.6:.95)):2.65+(i===1?wc:0);
  const wcs=k>2?1.7:0;let c=chambres(q,k,W,r,mini,0,wcs);if(!c)return null;const libre=c[0].a-(o.souple?3:3.4);if(libre<0)return null;
  const p=chambres(q,k,W,r,mini,Math.min(1.6,libre*.35/k),wcs);if(p&&p[0].a>=(o.souple?3:3.4))c=p;
  const s=c[0].a,j=sejour(q,k,s,o,k>1?16.5:15);if(!j)return null;
  let e=placePorte(q,s+.56,W-z-.56,s+.8),direct=false;if(e===null){if(!o.souple)return null;e=placePorte(q,.7,s-.6,s-1);direct=true;if(e===null)return null}
  const L=q.D(s)+(W-s)+r+c.slice(1).reduce((t,x)=>t+q.D(x.a)-r,0)+(k>2?2.5:0);
  return{s,L,bal:j.bal,tracer(d){
   d.cloison(s,0,s,q.D(s));d.cloison(s,r,W,r);d.cloison(W-z,0,W-z,r);
   if(k>2){d.cloison(s,r+1,s+1.55,r+1);d.cloison(s+1.55,r,s+1.55,r+1);d.piece(s+.8,r+.5,'WC');d.porte(s+.85,r,s+.85,r-1,0,.7)}
   d.piece((s+W-z)/2,r/2,k>1?'Dégagement':'Entrée');d.piece(W-z/2,r/2,k>1?'SDB':'SDE');
   d.porte(e,0,e,1,0,.93);d.porte(s,r/2,s-1,r/2,1);d.porte(W-z,r/2,W-1,r/2,0,.73);
   c.forEach((x,i)=>{if(i)d.cloison(x.a,r,x.a,q.D(x.a));const n=k>1?'Chambre '+(i+1):'Chambre',t=i===k-1?Math.min(x.a+.55,W-z-.47):x.a+(i===0&&k>2?2.15:.55);chambre(d,q,x,r,n);d.porte(t,r,t,r+1,1)});
   if(k>1)d.meuble('baignoire',W-.98,.5,0,-1);else d.meuble('douche',W-.6,.6,1,0);
   if(k>2)d.meuble('wc',s+.42,r+.5,-1,0);else d.meuble('wc',W-.5,r-.42,1,0);d.meuble('lavabo',W-1.65,r-.3,0,1);
   salon(d,q,s,j.bal,o);
  }};
 }
 /* Bande profonde : l'entrée puis les pièces d'eau derrière les chambres, qui gardent de bonnes proportions. */
 function profond(q,k,o){
  const W=q.W;let dm=99;for(let t=.05;t<=1;t+=.05)if(!o.souple||W*t>2.8)dm=Math.min(dm,q.D(W*t));
  if(!q.B.sol(...[q.u(W),q.u(W-1.6)].sort((a,b)=>a-b)))return null;
  const r=k===1?Math.max(3.3,dm-4.7):Math.max(2.95,dm-4.3);if(dm-r<2.9)return null;
  const smin=o.souple?2.8:k>1?3.1:2.95,lit=o.souple?2.5:2.65;
  let c=chambres(q,k,W,r,()=>lit,0);if(!c)return null;const libre=c[0].a-smin;if(libre<0)return null;
  const p=chambres(q,k,W,r,()=>lit,Math.min(1.4,libre*.45/k));if(p&&p[0].a>=smin)c=p;
  const s=c[0].a,j=sejour(q,k,s,o,k>1?16.5:15);if(!j)return null;
  const larg=k===1?W-s:1.5;let e=placePorte(q,s+.56,s+larg-.52,s+.8);if(e===null){if(!o.souple)return null;e=placePorte(q,.7,s-.6,s-1);if(e===null)return null}
  const f=r-1.1,w0=s+1.5,w1=w0+1.05,w2=W-w1>4?w1+2.4:W;
  const L=k===1?q.D(s)+2*(W-s):q.D(s)+(W-s)+(W-w0)+f*(w2<W?3:2)+c.slice(1).reduce((t,x)=>t+q.D(x.a)-r,0);
  return{s,L,bal:j.bal,tracer(d){
   d.cloison(s,0,s,q.D(s));d.cloison(s,r,W,r);d.porte(e,0,e,1,0,.93);
   if(k===1){
    d.cloison(s,1.5,W,1.5);d.piece((s+W)/2,.75,'Entrée');d.piece((s+W)/2,(1.5+r)/2,'SDE');
    d.porte(s,.75,s-1,.75,1);d.porte(W-.65,1.5,W-.65,2.5,0,.73);d.porte(s,r+.6,s+1,r+.6);
    d.meuble('douche',s+.6,r-.6,-1,0);d.meuble('wc',W-.5,r-.45,0,1);d.meuble('lavabo',s+.45,1.85,0,-1);
   }else{
    d.cloison(w0,0,w0,f);d.cloison(w0,f,W,f);d.cloison(w1,0,w1,f);d.piece(s+.75,f/2,'Dégagement');d.piece((w0+w1)/2,f/2,'WC');d.piece((w1+w2)/2,f/2,'SDB');
    if(w2<W){d.cloison(w2,0,w2,f);const n=k>2&&W-w2>1.9?'SDE':'Rangement';d.piece((w2+W)/2,f/2,n);d.porte((w2+W)/2,f,(w2+W)/2,f-1,0,.73);if(n==='SDE'){d.meuble('douche',W-.65,.6,1,0);d.meuble('lavabo',w2+.5,.35,0,-1)}}
    d.porte(s,r-.55,s-1,r-.55,1);d.porte((w0+w1)/2,f,(w0+w1)/2,f-1,0,.73);d.porte(w1+.6,f,w1+.6,f-1,0,.73);
    d.meuble('wc',(w0+w1)/2,.48,0,-1);d.meuble('baignoire',w1+1,.5,0,-1);d.meuble('lavabo',w2-.45,f-.35,0,1);
   }
   c.forEach((x,i)=>{if(i)d.cloison(x.a,r,x.a,q.D(x.a));chambre(d,q,x,r,k>1?'Chambre '+(i+1):'Chambre');if(k>1)d.porte(x.a+.6,r,x.a+.6,r+1,1)});
   salon(d,q,s,j.bal,o);
  }};
 }
 /* T1 : une grande pièce, l'entrée et la salle d'eau contre le palier. */
 function studio(q,k,o){
  const W=q.W,r=RANG,a=W-3.75,e=W-2.2;if(a<.45||Math.min(q.D(W*.2),q.D(W*.5),q.D(W*.8))<3.6||!q.B.sol(...[q.u(W),q.u(a)].sort((x,y)=>x-y)))return null;
  const j=sejour(q,0,W,o,14,3.75*r+.2);if(!j)return null;
  let p=placePorte(q,a+.52,e-.52,(a+e)/2);if(p===null){if(!o.souple)return null;p=placePorte(q,.55,a-.55,a/2);if(p===null)return null}
  return{s:W,coupe:Math.min(W,a),L:3.75+2*r,bal:j.bal,tracer(d){
   d.cloison(a,r,W,r);d.cloison(a,0,a,r);d.cloison(e,0,e,r);d.piece((a+e)/2,r/2,'Entrée');d.piece((e+W)/2,r/2,'SDE');
   d.porte(p,0,p,1,0,.93);d.porte(a,r/2,a-1,r/2,1);d.porte(e,r/2,e+1,r/2,0,.73);d.meuble('douche',W-.6,.6,1,0);d.meuble('wc',e+.5,.48,0,-1);
   d.piece(W-1.2,r+.6,'Séjour-cuisine');if(a>2.6)d.meuble('cuisine',1.4,.42,0,-1);
   d.meuble('lit',W-1.2,r+1.2,1,0);if(!j.bal)d.meuble('table',1.2,q.D(1.2)-1.7,0,-1);exterieur(d,q,0,W,0,j.bal);
  }};
 }
 /* T1 étroit et profond : l'entrée et la salle d'eau côte à côte, puis la pièce. */
 function couloir(q,k,o){
  const W=q.W,r=2.45,e=1.35;if(W<3.35||Math.min(q.D(.3),q.D(W/2),q.D(W-.3))<5.6||!q.B.sol(q.x,q.y))return null;
  const j=sejour(q,0,W,o,14,W*r);if(!j)return null;const p=placePorte(q,.55,e-.5,.7);if(p===null)return null;
  return{s:W,coupe:0,L:W+r,bal:j.bal,tracer(d){
   d.cloison(0,r,W,r);d.cloison(e,0,e,r);d.piece(e/2,r/2,'Entrée');d.piece((e+W)/2,r/2,'SDE');d.porte(p,0,p,1,0,.93);d.porte(e/2+.05,r,e/2+.05,r+1,1);d.porte(e,r-.7,e+1,r-.7,0,.73);
   d.meuble('douche',W-.6,.6,1,0);d.meuble('wc',e+.5,.48,0,-1);d.meuble('lavabo',W-.5,r-.35,0,1);d.piece(W/2,r+.7,'Séjour-cuisine');d.meuble('cuisine',W-.5,r+1.35,1,0);d.meuble('lit',W-1.2,q.D(W-1)-1.1,1,0);exterieur(d,q,0,W,0,j.bal);
  }};
 }
 function chambre(d,q,x,r,nom){
  const t=(x.a+x.b)/2,f=q.fenetre(x.a,x.b,1.4);d.piece(t,(r+Math.min(q.D(x.a,1),q.D(x.b,-1)))/2,nom);d.fenetre(f.t,f.v,f.l);
  const v=Math.min(q.D(t-.8),q.D(t+.8))-1.2;d.meuble('lit',Math.min(t+.25,x.b-.95),v,0,1);
 }
 function salon(d,q,s,bal,o){
  const h=q.D(s/2);d.piece(s-.6,1.2,'Séjour-cuisine');d.meuble('cuisine',1.55,o.bout?.42-PALIER:.42,0,-1);
  d.meuble('table',Math.min(s-.95,2.9),o.bout?.9:Math.min(1.9,h-1.2),0,-1);d.meuble('canape',.72,Math.max(1.6,h-(bal?bal.h+1:1.75)),-1,0);
  exterieur(d,q,0,s,q.k,bal);
 }
 /* Le balcon et les fenêtres du séjour. */
 function exterieur(d,q,a,b,_,bal){
  const k=d.k;
  if(!bal){const f=q.fenetre(a,b,2.4,1);d.fenetre(f.t,f.v,f.l);d.balconDehors(q,a,b,surfBalcon(k));return}
  const {e0,e1,h,f,l}=bal,m=(e0+e1)/2;d.ext(e0,f(e0)-h,e1,f(e1)-h);if(bal.retour0)d.ext(e0,f(e0)-h,e0,f(e0));if(bal.retour1)d.ext(e1,f(e1)-h,e1,f(e1));
  d.piece(m,f(m)-bal.pv/2-.15,'Balcon');d.garde(m,f(m),l-.15);d.fenetre(m,f(m)-h,Math.min(2.4,Math.max(.8,l-.7)));
  if(b-e1>1.2){const w=q.fenetre(e1+.2,b,1.4,.7);if(w)d.fenetre(w.t,w.v,w.l)}
  if(e0-a>1.2&&bal.retour0){const w=q.fenetre(a,e0-.2,1.4,.7);if(w)d.fenetre(w.t,w.v,w.l)}
 }

 const api={modele,lecteur,loggia,exterieur,BALCON,surfBalcon};
 if(node)module.exports=api;
 else root.PlanLogements=api;
})(typeof window==='undefined'?globalThis:window);
