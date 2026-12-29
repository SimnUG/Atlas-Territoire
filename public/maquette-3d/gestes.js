/* Les gestes : souris, doigts et molette. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {scene,A,oeil,P,auSol,touche,parcelleSous,poigneeSous,zoomer,decaler,ouvrir,fermerSaisie}=M;
 const {add,sub,dot,lg,uni,mil,tour,centre,angle,pied,pousser,creerAngle,propre,valide,arr,auCm,equerre}=window.MaquetteGeometrie;
 const {hautMur}=window.MaquetteCalculs,{alignerCote,alignerCoin}=window.MaquetteEtages;
 const {places,etat:E,obj,choisi,suite,etirer,bouger,pivot,axe,valider,planter,couper,couperAuMilieu,supprimerCoin,basculerParcelle}=M.projet,R=M.relief;

 const pos=e=>{const r=scene.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 /* Une forme prête aligne son point sur ses voisins, puis au demi-mètre. Une forme tracée librement le garde où il est, au centimètre. */
 function accroche(q,refs,libre){
  if(refs.trace)return auCm(q);if(libre)return q;const w=refs.w,a=tour(q,-w),r=refs.p.filter(Boolean).map(p=>tour(p,-w));let x=null,y=null;
  for(const p of r){if(x===null&&Math.abs(a[0]-p[0])<.7)x=p[0];if(y===null&&Math.abs(a[1]-p[1])<.7)y=p[1]}
  const b=r[0]||[0,0];return tour([x??b[0]+arr(a[0]-b[0]),y??b[1]+arr(a[1]-b[1])],w)}
 function pointMesure(q){let m=null;const voir=(a,z)=>{const s=P(a,z),d=lg(sub(s,q));if(d<16&&(!m||d<m.d))m={d,p:[a[0],a[1],z]}};
  for(const o of E.S.objs)if(o.kind!=='arbre')o.pts.forEach(a=>{voir(a,o.kind==='bat'?R.pied(o):R.auPied(o,a));if(o.kind==='bat')voir(a,R.pied(o)+hautMur(o))});
  for(const o of E.S.objs)if(o.propres)M.projet.modifiables(o).forEach(i=>{for(const a of [M.projet.contourNiveau(o,i)].flatMap(window.MaquetteGeometrie.morceaux).flat())voir(a,M.hautEtage(o,i))});
  for(const o of E.S.objs)if(o.kind==='parking')places(o).lignes.flat().forEach(a=>voir(a,R.auPied(o,a)));if(m)return m.p;
  const t=touche(q);if(t)return[t.point.x,-t.point.z,R.actif()?t.point.y:Math.max(0,t.point.y>.5?t.point.y:0)];const s=auSol(q);return s&&[...s,R.hauteur(s)]}
 const doigts=new Map();let g=null,dernier=null,souris=null; // souris : où elle est dans la scène, null au doigt
 M.enGeste=()=>!!(g?.bouge&&g.o); // un objet suit la souris ou le doigt en ce moment
 scene.addEventListener('contextmenu',e=>e.preventDefault());
 scene.addEventListener('pointerdown',e=>{
  if(e.target.closest('.zoom,.aide :is(button,input),#saisie')||!A.monde)return;fermerSaisie(true);
  const q=pos(e);souris=e.pointerType==='touch'?null:q;doigts.set(e.pointerId,q);try{scene.setPointerCapture(e.pointerId)}catch{}
  if(doigts.size===2){if(g?.annule)g.annule();const [a,b]=[...doigts.values()];g={type:'pince',d:lg(sub(a,b)),m:mil(a,b)};return}
  if(doigts.size>2)return;
  // Le second clic d'un double-clic sur un bâtiment vise encore le bâtiment, même si une poignée vient d'apparaître sous la souris.
  const second=!!dernier?.bat&&e.timeStamp-dernier.t<380&&lg(sub(q,dernier.q))<14;
  const h=second?null:e.target.closest('[data-h]')||e.target.closest('[data-l]')&&poigneeSous(q),l=!h&&!second&&!M.traverse()&&e.target.closest('[data-l]:not(.passe)'),o=choisi(),j=o&&JSON.stringify(o);
  g={q0:q,q,bouge:false,bouton:e.button,t0:e.timeStamp,second};
  if(l){g.type='etiq';g.a=M.actions[+l.dataset.l];g.x=[parseFloat(l.style.left),parseFloat(l.style.top)];return}
  if(e.button===2||e.button===1||e.shiftKey&&!h){g.type='glisser';return}
  if(h&&o){const z=R.pied(o)+hautMur(o),s=auSol(q,z);g.type=h.dataset.h;g.i=+h.dataset.i;g.o=o;g.pts=o.pts.map(a=>a.slice());g.s=s;g.z=z;g.n=o.n;g.suite=suite(o);const e=M.projet.etage();if(e){g.seul=e;g.pts=M.contourEtage().map(a=>a.slice());g.z=M.hautEtage(o,e.i);g.s=auSol(q,g.z)}g.annule=()=>{M.nouvelAngle=M.aligne=null;M.tourne=false;delete o.propres;Object.assign(o,JSON.parse(j));for(const s of g0.suite)s.o.pts=s.pts;M.maj()};const g0=g;
   if(E.outil==='couper'&&(g.type==='cote'||g.type==='milieu')){g.type='fond'}return}
  if(E.outil==='choisir'){const t=touche(q),c=t&&t.object.userData.id!==undefined&&obj(t.object.userData.id);
   if(c&&c.kind!=='terrain'&&(c.kind==='bat'||c.kind==='arbre'||c.id===E.sel)){if(M.projet.etage()?.o===c){Object.assign(g,{type:'fond',c,touche:t});return}const z=t.point.y;Object.assign(g,{type:'deplacer',touche:t,o:c,z,s:auSol(q,z),pts:c.pts.map(a=>a.slice()),suite:suite(c)});const k=JSON.stringify(c),l=g.suite;g.annule=()=>{delete c.propres;Object.assign(c,JSON.parse(k));for(const s of l)s.o.pts=s.pts;M.maj()};return}
   g.type='fond';g.c=c;return}
  g.type='fond';
 });
 scene.addEventListener('pointermove',e=>{
  if(!A.monde)return;const q=pos(e);if(doigts.has(e.pointerId))doigts.set(e.pointerId,q);
  if(e.pointerType!=='touch')souris=q;
  if(!g){if(E.trace?.pts.length||E.trace?.nb||E.mesure||E.outil==='separer')A.sale=true;return}
  if(g.type==='pince'){if(doigts.size<2)return;const [a,b]=[...doigts.values()],d=lg(sub(a,b)),m=mil(a,b);zoomer(g.d/(d||1));decaler(sub(m,g.m));g.d=d;g.m=m;return}
  // e.timeStamp : l'heure du clic lui-même, même si la page a pris du retard. Un double-clic rapide ou un peu tremblé ne déplace jamais le bâtiment.
  const seuil=(g.type==='deplacer'||g.touche)&&(g.second||e.timeStamp-g.t0<250)?14:g.type==='tourner'?1:4,d=sub(q,g.q);if(!g.bouge&&lg(sub(q,g.q0))<seuil)return;g.bouge=true;g.q=q;const libre=e.altKey,o=g.o;
  if(g.type==='glisser'||g.type==='fond'&&oeil.mode==='plan'){decaler(d);return}
  if(g.type==='fond'||g.type==='etiq'){if(oeil.mode==='face'){oeil.mode='3d';oeil.ortho=false;M.boutonsVue();M.maj()}oeil.az-=d[0]*.0065;oeil.pol=Math.max(.05,Math.min(1.5,oeil.pol-d[1]*.0055));A.sale=true;return}
  if(g.type==='monter'){const c=centre(g.pts),a=P(c,R.pied(o)),b=P(c,R.pied(o)+10),k=(a[1]-b[1])/10;o.n=Math.max(1,Math.min(20,g.n+Math.round((g.q0[1]-q[1])/(k||1)/o.h)));M.maj();return}
  const s=auSol(q,g.z);if(!s||!g.s)return;const v=sub(s,g.s);if(g.seul){tirerSeul(v);return}
  g.x??=[0,0]; // jusqu'où le geste est allé : contre la limite du terrain, l'objet ne suit plus la souris
  const aller=(faire,vers,glisse,droit)=>{g.x=M.projet.limiter(o,faire,g.x,vers,glisse,droit);M.maj()};
  if(g.type==='deplacer'){if(E.sel!==o.id)E.sel=o.id;const w=axe(),r=tour(v,-w),f=libre?v:tour([arr(r[0]),arr(r[1])],w);aller(x=>bouger(o,a=>add(a,x),g.pts,g.suite),f,true,true);return}
  const etire=p=>!!p&&valide(p)&&etirer(o,p,g.pts,g.suite);
  if(g.type==='coin'){const n=g.pts.length,a=g.pts[(g.i-1+n)%n],b=g.pts[(g.i+1)%n],c=accroche(add(g.pts[g.i],v),{w:angle(g.pts),p:[a,b],trace:o.src==='libre'},libre);aller(x=>etire(g.pts.map((a,j)=>j===g.i?add(a,x):a)),sub(c,g.pts[g.i]));return}
  if(g.type==='milieu'){ // le point suit la souris et devient un angle, entre deux nouveaux côtés
   const a=g.pts[g.i],b=g.pts[(g.i+1)%g.pts.length],c=accroche(add(mil(a,b),v),{w:angle(g.pts),p:[a,b],trace:o.src==='libre'},libre);
   M.nouvelAngle=g.i;aller(x=>etire(creerAngle(g.pts,g.i,add(mil(a,b),x))),sub(c,mil(a,b)));return;
  }
  if(g.type==='cote'){const n=g.pts.length,a=g.pts[g.i],b=g.pts[(g.i+1)%n],u=uni(sub(b,a)),k=dot(v,[u[1],-u[0]]);aller(x=>etire(propre(pousser(g.pts,g.i)(x[0]))),[libre?k:arr(k),0],false);return}
  if(g.type==='tourner'){ // sans cran ni arrondi, et toujours depuis le contour de départ : rien ne se déforme
   g.pivot??=o.kind==='bat'?pivot(o):centre(g.pts);const c=g.pivot,w=Math.atan2(s[1]-c[1],s[0]-c[0])-Math.atan2(g.s[1]-c[1],g.s[0]-c[0]);M.tourne=true;const T=2*Math.PI,vers=g.x[0]+(((w-g.x[0])%T+T*1.5)%T-T/2);aller(([w])=>bouger(o,a=>w?tour(a,w,c):a.slice(),g.pts,g.suite),[vers,0],false);return}
 });
 /* Un étage choisi seul : le côté, le coin ou le « + » suit la souris au centimètre, sans arrondi au demi-mètre. */
 function tirerSeul(v){
  const n=g.pts.length,i=g.i,a=g.pts[i],b=g.pts[(i+1)%n],cm=x=>Math.round(x*100)/100,{o,i:e}=g.seul;let p=null,cran=null;
  // À moins de 5 cm d'un étage voisin, ou de 2 pixels vu de loin, il se pose exactement dans l'alignement.
  const voisins=[e-1,e+1].filter(k=>M.projet.modifiables(o).includes(k)).map(k=>({i:k,c:M.projet.contourNiveau(o,k)})),pres=(p,q)=>lg(sub(p,q))<.0499||lg(sub(P(p,g.z),P(q,g.z)).slice(0,2))<2;
  const coin=q=>{cran=alignerCoin(q,voisins,pres);if(cran)cran.moi=[cran.q,cran.q];return cran?cran.q:q};
  if(g.type==='coin'){p=g.pts.slice();p[i]=coin(add(a,v.map(cm)))}
  else if(g.type==='milieu'){p=creerAngle(g.pts,i,coin(add(mil(a,b),v.map(cm))));if(p)M.nouvelAngle=i}
  else{const u=uni(sub(b,a)),d=cm(dot(v,[u[1],-u[0]]));cran=alignerCote(g.pts,i,d,voisins,pres);p=cran?.p||propre(pousser(g.pts,i)(d));if(cran)cran.moi=[a,b].map(x=>pied(x,...cran.sur).p)}
  if(!p)return;
  // Contre la limite du terrain, l'étage s'arrête avant d'arriver où la souris le tire.
  const m=mil(a,b),forme=g.type==='coin'?x=>g.pts.map((q,j)=>j===i?add(q,x):q):g.type==='milieu'?x=>creerAngle(g.pts,i,add(m,x)):x=>propre(pousser(g.pts,i)(x[0])),ici=g.type==='coin'?sub(p[i],a):g.type==='milieu'?sub(p[i+1],m):[cm(dot(v,[uni(sub(b,a))[1],-uni(sub(b,a))[0]])),0];
  let dit=null;g.x=M.projet.limiter(o,x=>{const f=x===ici?p:forme(x),r=f?M.tirerEtage(f):false;if(x===ici)dit=r;return r===null},g.x??=[0,0],ici,g.type!=='cote');const la=g.x===ici;
  M.aligne=la&&cran?{...cran,z:g.z,nom:R.nomNiveau(o,cran.i)}:null;M.maj();if(!la&&typeof dit==='string')document.getElementById('aide').textContent=dit;
 }
 /* Le point du tracé visé en q : exactement là, au centimètre. Il ne s'accroche qu'au premier point, pour fermer la forme. */
 function pointTrace(q){
  const s=auSol(q),t=E.trace.pts,n=t.length;if(!s)return null;
  if(n>2&&E.trace.kind!=='voirie'&&lg(sub(P(t[0],R.hauteur(t[0])+.2),q))<16)return t[0].slice();
  if(E.droits&&n===1&&E.trace.kind==='parking')return equerre(s,t[0],[Math.cos(axe()),Math.sin(axe())]); // une bande suit l'axe du terrain dès le premier trait
  const p=E.droits&&n>1?equerre(s,t[n-1],uni(sub(t[1],t[0]))):auCm(s);if(E.trace.kind==='terrain'||E.trace.nb)return p;
  const d=M.projet.pointDedans(p,['parking','voirie'].includes(E.trace.kind)?null:t[n-1],E.droits&&n>1);return d;
 }
 /* Appelé à chaque image : le trait sous la souris est toujours là où le point se posera, même après un zoom. */
 M.viserTrait=()=>{
  if(E.trace?.pts.length||E.trace?.nb)E.trace.cur=souris&&pointTrace(souris);
  if(E.mesure)E.mesure.b=souris&&pointMesure(souris);
  return souris;
 };
 function lacher(e){
  doigts.delete(e.pointerId);if(!g)return;if(g.type==='pince'){if(!doigts.size)g=null;return}const f=g,q=pos(e);g=null;
  M.aligne=null;M.tourne=false;if(f.bouge){M.nouvelAngle=null;if(f.o){if(f.seul)M.projet.simplifierEtage(f.seul.o,f.seul.i);valider();M.direRepris?.()}return}
  if(e.type==='pointercancel')return;
  if(f.type==='etiq'){ouvrir(f.a,f.x);return}
  const t=e.timeStamp,bat=f.touche?(f.o||f.c).id:null,k=bat!==null?'bat'+bat:f.type+f.i,dbl=dernier&&t-dernier.t<380&&dernier.k===k;dernier={t,k,q,bat:bat!==null};
  if(f.touche&&dbl&&!f.bouton&&E.outil==='choisir'){dernier=null;M.entrerEtage(f.touche,f.o||f.c);return}
  if(f.touche&&f.type==='fond')return; // un clic sur le bâtiment garde l'étage choisi
  if(f.seul){const p=f.pts,a=dbl&&f.type==='coin'&&p.length>3?p.filter((_,j)=>j!==f.i):f.type==='milieu'||dbl&&f.type==='cote'?creerAngle(p,f.i):null;if(a){const r=M.tirerEtage(a);if(r===null)M.projet.conclure('Cet étage sortirait du terrain. Rien n’a changé.');else if(r)document.getElementById('aide').textContent=r}return}
  if(dbl&&f.type==='coin'&&f.o.pts.length>3){supprimerCoin(f.o,f.i);return}
  if(f.type==='milieu'){couperAuMilieu(f.o,f.i);return}
  if(dbl&&f.type==='cote'){couperAuMilieu(f.o,f.i);return}
  if(f.type==='deplacer'){E.etage=null;E.sel=f.o.id;M.maj();return}
  if(f.type!=='fond'||f.bouton)return;
  if(E.outil==='choisir'){E.etage=null;E.sel=f.c?f.c.id:null;M.maj()}
  else if(E.outil==='parcelles'){const i=parcelleSous(q);if(i!==undefined)basculerParcelle(i)}
  else if(E.outil==='arbre'){const s=auSol(q);if(s)planter(s)}
  else if(E.outil==='mesurer'){const s=pointMesure(q);if(!s)return;if(E.mesure){E.S.mes.push({a:E.mesure.a,b:s,...(R.actif()?{r:true}:{})});E.mesure=null;valider()}else{E.mesure={a:s,b:null};M.bandeau();A.sale=true}}
  else if(E.outil==='couper'){const o=choisi();if(!o)return;const z=R.pied(o)+hautMur(o),s=auSol(q,z);let m=null;o.pts.forEach((a,i)=>{const b=o.pts[(i+1)%o.pts.length],k=pied(s,a,b),d=lg(sub(P(k.p,z),q));if(k.t>.02&&k.t<.98&&d<30&&(!m||d<m.d))m={d,i,l:k.t*lg(sub(b,a))}});if(m)couper(o,m.i,m.l)}
  else if(E.outil==='separer')M.cliquerSeparer(q);
  else if(E.trace?.kind==='parking'){const s=pointTrace(q),r=s&&M.projet.cliquerBande(s);M.bandeau();A.sale=true;if(r)document.getElementById('aide').textContent=r}
  else if(E.trace?.kind==='voirie'){
   // Un double-clic sur le dernier point termine la voie ; le premier clic l'a posé.
   const fin=E.trace.pts.at(-1);if(dbl&&fin&&E.trace.pts.length>1&&lg(sub(P(fin,R.hauteur(fin)+.2).slice(0,2),q))<14){M.finirTrace();return}
   const s=pointTrace(q);if(!s||fin&&lg(sub(s,fin))<.1)return;const r=M.projet.cliquerVoie(s);M.bandeau();A.sale=true;if(r)document.getElementById('aide').textContent=r}
  else if(E.trace){const s=pointTrace(q);if(!s)return;if(E.trace.pts.length>2&&lg(sub(s,E.trace.pts[0]))<.05){M.finirTrace();return}if(E.trace.pts.length&&lg(sub(s,E.trace.pts.at(-1)))<.1)return;E.trace.pts.push(s);M.bandeau();A.sale=true}
 }
 scene.addEventListener('pointerup',lacher);scene.addEventListener('pointercancel',lacher);
 scene.addEventListener('wheel',e=>{e.preventDefault();zoomer(Math.exp(Math.max(-120,Math.min(120,e.deltaY))*.0015))},{passive:false});
})();
