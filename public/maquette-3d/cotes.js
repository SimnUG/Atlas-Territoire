/* Cotes et poignées, dessinées par-dessus la scène, et saisie d'une cote. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,fr,esc,scene,A,oeil,V,vue}=M,T=window.THREE;
 const {add,sub,dot,cro,lg,uni,mil,centre,aire,angle,dans,pied,COTE_MIN,reperes}=window.MaquetteGeometrie;
 const {hautMur,hautTout,distances,fixerHauteur,fixerDistance,orientation}=window.MaquetteCalculs;
 const {lire}=window.MaquetteProjet;
 const {etat:E,choisi,terrains,bats,valider}=M.projet;
 /* M.nouvelAngle : côté dont on est en train de tirer le point ; ses deux moitiés n'en montrent pas encore. */
 M.nouvelAngle=null;
 /* M.tourne : vrai pendant une rotation, l'angle s'affiche. M.aligne : l'alignement trouvé en tirant un étage seul : {sur, moi : deux bouts de façade, z, nom}. */
 M.tourne=false;M.aligne=null;
 /* M.actions : ce que fait un clic sur chaque étiquette dessinée. */
 M.actions=[];

 const vec=T?new T.Vector3():null;
 const R=M.relief;
 const P=(a,z=0)=>{vec.copy(V(a[0],a[1],z)).project(vue());return[(vec.x+1)/2*A.larg,(1-vec.y)/2*A.haut,vec.z<1]};
 /* Hauteur d'un point du contour d'un objet : un bâtiment a la sienne, le reste suit le sol. */
 const Z=(o,a,z)=>o.kind==='bat'||!R.actif()?z:R.auPied(o,a)+.12;
 /* Pendant ces gestes, un clic vise la scène : les étiquettes le laissent passer. */
 M.traverse=()=>['tracer','arbre','parcelles','couper','separer'].includes(E.outil)||!!E.mesure;
 function dessiner(){
  const souris=M.viserTrait?.(),traverse=M.traverse(),mesurer=E.outil==='mesurer';
  let s='',e='';const actions=M.actions=[];const occ=[];
  /* Une étiquette prend la première place libre. Loin de sa cote, un trait fin l'y relie. fuir : elle s'écarte de la souris. */
  const lab=(x,y,t,c,f,fuir)=>{
   if(x<-40||y<-20||x>A.larg+40||y>A.haut+20)return;
   const w=t.length*4+10,places=[[0,0],[0,-25],[0,25],[0,-50],[0,50],[w*2,0],[-w*2,0],[0,75],[0,-75],...[25,-25,50,-50].flatMap(d=>[w,-w,w*2,-w*2].map(c=>[c,d]))];
   const gene=fuir&&souris?[...occ,[...souris,20,20]]:occ,k=places.findIndex(([i,j])=>!gene.some(o=>Math.abs(o[0]-x-i)<o[2]+w&&Math.abs(o[1]-y-j)<o[3]+12));
   if(k>8)s+=`<path class="rappel${c==='r'?' r':''}" d="M${x} ${y}L${x+places[k][0]} ${y+places[k][1]}"/>`;
   if(k>0){x+=places[k][0];y+=places[k][1]}
   occ.push([x,y,w,12]);e+=`<button type="button" class="${c}${f?'':' fixe'}${traverse||mesurer&&f?.suppr===undefined?' passe':''}" data-l="${actions.length}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${esc(t)}</button>`;actions.push(f)};
  const cote=(a,b,k,t,c,f,min=30)=>{const d=sub(b,a),L=lg(d);if(L<min)return;const u=uni(d),n=[-u[1]*k,u[0]*k],a2=add(a,n,1),b2=add(b,n,1),tk=uni(add(u,uni(n)));
   s+=`<path class="cote ${c}" d="M${a.slice(0,2)}L${a2}M${b.slice(0,2)}L${b2}M${a2}L${b2}M${add(a2,tk,-5)}L${add(a2,tk,5)}M${add(b2,tk,-5)}L${add(b2,tk,5)}"/>`;const m=mil(a2,b2);lab(m[0],m[1],t,c,f)};
  const cotesDe=(o,z,c,dist,edit)=>o.pts.forEach((a,i)=>{const b=o.pts[(i+1)%o.pts.length],pa=P(a,Z(o,a,z)),pb=P(b,Z(o,b,z));if(!pa[2]||!pb[2])return;const u=uni(sub(b,a)),m=mil(a,b),zm=Z(o,m,z),pm=P(m,zm),pn=P(add(m,[u[1],-u[0]],2),zm),d=sub(pb,pa),k=cro(d,sub(pn,pm))>=0?1:-1,L=lg(sub(b,a));if(oeil.mode==='face'&&dot([u[1],-u[0]],[Math.sin(oeil.az),-Math.cos(oeil.az)])<.1)return;const ec=1+.55*Math.abs(d[1])/(lg(d)||1);
   cote(pa,pb,dist*k*ec,fr(L)+' m',c,edit?{v:L,f:x=>seul?M.longueurEtage(i,x):M.projet.fixerLongueur(o,i,x)??true}:null)});
  /* Un étage choisi seul : ses cotes et ses poignées, à sa hauteur. */
  const vrai=choisi(),seul=M.projet.etage(),o=seul?{...vrai,pts:M.contourEtage()}:vrai,tout=$('c_tout').checked,pris=E.outil==='choisir'||E.outil==='couper',poignees=$('c_poi').checked||E.outil==='couper';
  /* Poignées de l'objet choisi, calculées d'abord : les étiquettes les évitent.
   * En vue « Façade », le contour est vu par la tranche : comme pour un terrain, les côtés gardent la seule barrette. */
  let zt=0,coins=[],milieux=[],points=[],barres=[],monter=null,tourner=null;
  if(o&&o.kind!=='arbre'&&pris)zt=seul?M.hautEtage(vrai,seul.i):R.pied(o)+hautMur(o);
  if(o&&o.kind!=='arbre'&&pris&&poignees){
   coins=o.pts.map(a=>P(a,Z(o,a,zt)));milieux=o.pts.map((a,i)=>{const m=mil(a,o.pts[(i+1)%o.pts.length]);return P(m,Z(o,m,zt))});
   const c=centre(o.pts);
   if(o.kind==='bat'&&!seul&&oeil.mode!=='plan')monter=P(c,R.pied(o)+hautTout(o)+2.5);
   if(o.kind!=='terrain'&&!seul&&oeil.mode!=='face')tourner=P(add(c,(w=>[Math.cos(w),Math.sin(w)])(angle(o.pts)+Math.PI/2),Math.max(...o.pts.map(a=>lg(sub(a,c))))+4),zt);
   if(o.kind==='terrain'||oeil.mode==='face')barres=milieux.map((m,i)=>lg(sub(coins[(i+1)%coins.length],coins[i]))>46?m:null);
   else{
    ({points,barres}=reperes(coins.map(a=>a.slice(0,2)),milieux.map(a=>a.slice(0,2)),[monter,tourner].filter(Boolean).map(a=>[a[0],a[1],14])));
    // Côté trop court pour être coupé en deux, ou angle en cours de création.
    const k=M.nouvelAngle;points=points.map((p,i)=>k!==null&&(i===k||i===k+1)||lg(sub(o.pts[(i+1)%o.pts.length],o.pts[i]))<2*COTE_MIN-1e-6?null:p);
   }
   for(const p of coins)occ.push([p[0],p[1],7,7]);for(const p of points)if(p)occ.push([p[0],p[1],10,10]);for(const p of barres)if(p)occ.push([p[0],p[1],11,9]);
   if(monter)occ.push([monter[0],monter[1],15,15]);
  }
  if($('c_ter').checked||tout)terrains().forEach(t=>{if(t!==o)cotesDe(t,0,'t',-20,false)});
  if(tout)E.S.objs.forEach(b=>{if(b!==vrai&&b.kind!=='arbre'&&b.kind!=='terrain')cotesDe(b,R.pied(b)+hautMur(b),'t',18,false)});
  if(o&&o.kind!=='arbre'&&pris){
   if($('c_bat').checked||tout)cotesDe(o,zt,'',30,true);
   if(o.kind==='bat'&&!seul&&($('c_bat').checked||tout)&&oeil.mode!=='plan'){
    if(R.actif()&&!o.z0){ // hauteurs depuis le vrai sol, au coin le plus à gauche et au coin le plus à droite
     const haut=R.pied(o)+hautTout(o),l=o.pts.map(a=>[a,P(a,R.hauteur(a))]).sort((a,b)=>a[1][0]-b[1][0]);
     for(const [q,k] of [[l[0][0],-34],[l.at(-1)[0],34]])cote(P(q,R.hauteur(q)),P(q,haut),k,fr(haut-R.hauteur(q))+' m','',null)}
    else{const H=hautTout(o),q=o.pts.map(a=>[a,P(a,R.pied(o))]).sort((a,b)=>b[1][0]-a[1][0])[0][0],b=P(q,R.pied(o)),h=P(q,R.pied(o)+H);
    cote(b,h,34,fr(H)+' m','',{v:H,f:x=>fixerHauteur(o,x)})}}
   if($('c_rec').checked&&o.kind==='bat')for(const r of distances(vrai,terrains(),bats())){const a=P(r.a,R.hauteur(r.a)+.1),b=P(r.b,R.hauteur(r.b)+.1);s+=`<path class="cote r" d="M${a.slice(0,2)}L${b.slice(0,2)}"/><circle cx="${a[0]}" cy="${a[1]}" r="3" fill="var(--rose)"/><circle cx="${b[0]}" cy="${b[1]}" r="3" fill="var(--rose)"/>`;if(lg(sub(a,b))>16){const m=mil(a,b),d=lg(sub(r.b,r.a));lab(m[0],m[1],fr(d)+' m','r',seul?null:{v:d,f:x=>fixerDistance(o,r,x)})}}
   barres.forEach((m,i)=>{if(!m)return;const pa=coins[i],pb=coins[(i+1)%coins.length],t=Math.atan2(pb[1]-pa[1],pb[0]-pa[0])*57.3;s+=`<g data-h="cote" data-i="${i}" transform="translate(${m[0]} ${m[1]}) rotate(${t})"><circle class="zone" r="16"/><rect class="pt" x="-11" y="-4.500" width="22" height="9" rx="4.500"/></g>`});
   points.forEach((m,i)=>{if(m)s+=`<g data-h="milieu" data-i="${i}" transform="translate(${m[0]} ${m[1]})"><circle class="zone" r="16"/><circle class="pt" r="7.500"/><path class="plus" d="M-3.500 0H3.500M0-3.500V3.500"/></g>`});
   coins.forEach((p,i)=>{s+=`<g data-h="coin" data-i="${i}" transform="translate(${p[0]} ${p[1]})"><circle class="zone" r="15"/><rect class="pt" x="-5.500" y="-5.500" width="11" height="11"/></g>`});
   if(tourner){const a=P(centre(o.pts),zt),b=tourner;s+=`<path class="cote" stroke-dasharray="2 4" d="M${a.slice(0,2)}L${b.slice(0,2)}"/><g data-h="tourner" transform="translate(${b[0]} ${b[1]})"><circle class="pt" r="13"/><path d="M-5 2A5.500 5.500 0 1 1 1 5.500M-8 0l3 3 3-3" fill="none" stroke="var(--encre)" stroke-width="1.800"/></g>`;if(M.tourne)lab(b[0],b[1]-30,fr(orientation(vrai),1)+'°','r',null)}
   if(monter){const b=monter;s+=`<g data-h="monter" transform="translate(${b[0]} ${b[1]})" style="cursor:ns-resize"><circle class="pt" r="14"/><path d="M0-8V8M-4-4l4-4 4 4M-4 4l4 4 4-4" fill="none" stroke="var(--encre)" stroke-width="1.800"/></g>`}
  }
  E.S.mes.forEach((m,i)=>{const [x,y]=[m.a,m.b].map(p=>[p[0],p[1],hauteurMesure(m,p)]),a=P(x,x[2]),b=P(y,y[2]),d=Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]);s+=`<path class="cote" style="stroke-width:2" d="M${a.slice(0,2)}L${b.slice(0,2)}"/><circle cx="${a[0]}" cy="${a[1]}" r="4" fill="var(--encre)"/><circle cx="${b[0]}" cy="${b[1]}" r="4" fill="var(--encre)"/>`;const c=mil(a,b);lab(c[0],c[1],fr(d)+' m','',{suppr:i})});
  if(E.mesure){const a=P(E.mesure.a,E.mesure.a[2]);s+=`<circle cx="${a[0]}" cy="${a[1]}" r="5" fill="var(--plein)"/>`;if(E.mesure.b){const b=P(E.mesure.b,E.mesure.b[2]);s+=`<path class="cote r" d="M${a.slice(0,2)}L${b.slice(0,2)}"/>`;const L=Math.hypot(E.mesure.a[0]-E.mesure.b[0],E.mesure.a[1]-E.mesure.b[1],E.mesure.a[2]-E.mesure.b[2]);if(L>.05)lab(...mil(a,b),fr(L)+' m','r',null,true)}}
  if(E.trace?.kind==='parking')s+=M.dessinBande?.(lab)||'';
  else if(E.trace?.kind==='voirie')s+=M.dessinVoie?.(lab)||'';
  else if(E.trace){const h=a=>P(a,R.hauteur(a)+.2),q=E.trace.pts.map(h),c=E.trace.cur&&h(E.trace.cur);if(q.length){if(c&&E.droits&&q.length>1)s+=guide(E.trace.pts.at(-1),E.trace.cur,h);s+=`<path d="M${[...q,...(c?[c]:[])].map(a=>a.slice(0,2)).join('L')}" fill="${q.length>1?'#b83e1c22':'none'}" stroke="var(--plein)" stroke-width="2.500"/>`;q.forEach((a,i)=>s+=`<circle class="pt" cx="${a[0]}" cy="${a[1]}" r="${i?5:8}"/>`);
    const t=[...E.trace.pts,...(E.trace.cur?[E.trace.cur]:[])];t.slice(1).forEach((b,i)=>{const m=h(mil(t[i],b)),L=lg(sub(b,t[i]));if(L>.3)lab(m[0],m[1]-16,fr(L)+' m','r',null,i===E.trace.pts.length-1)})}}
  s+=M.dessinSeparer?.(souris,lab)||'';
  if(M.aligne){ // une seule ligne fine, le long des deux façades
   const {sur,moi,z,nom}=M.aligne,u=uni(sub(...(lg(sub(sur[1],sur[0]))>.02?[sur[1],sur[0]]:[[1,0],[0,0]]))),l=[...sur,...moi].sort((a,b)=>dot(a,u)-dot(b,u)),a=P(add(l[0],u,-1.5),z),b=P(add(l.at(-1),u,1.5),z),m=P(mil(...moi),z);
   s+=`<path class="aligne" d="M${a.slice(0,2)}L${b.slice(0,2)}"/>`;lab(m[0],m[1]-22,'Aligné sur '+nom,'r',null,true);
  }
  // Le nom « RDJ » sur la façade dégagée la plus visible du bâtiment choisi.
  if(o?.kind==='bat'&&!o.z0&&R.actif()&&!M.perspective){
   const b=R.batiment(vrai),bas=b.ajoute?b.dessous:b.lui?b.premier:null,sens=aire(vrai.pts)<0?-1:1;let m=null;
   if(bas)b.tour.forEach((c,i)=>{const u=uni(sub(c.b,c.a)),v=sens*dot([u[1],-u[0]],[Math.sin(oeil.az),-Math.cos(oeil.az)])*bas.cotes[i].long;if(v>.5&&(!m||v>m.v))m={v,c}});
   if(m){const q=P(mil(m.c.a,m.c.b),(b.ajoute?b.plancher:b.rdc)-R.REF()+(b.ajoute?b.hj:o.h1)*.55);lab(q[0],q[1],'RDJ','rdj',null)}
  }
  M.etiquettesRelief?.(lab);
  $('dessin').innerHTML=s;$('etiq').innerHTML=e;
 }

 /* « Angles droits » : la ligne fine que suit le trait, de a vers b et au-delà. */
 function guide(a,b,h){
  const u=uni(sub(b,a)),pas=oeil.d/12;if(lg(sub(b,a))<.01)return'';
  const bras=k=>{const l=[];for(let i=1;i<=16;i++){const q=h(add(a,u,k*i*pas));if(!q[2])break;l.push(q.slice(0,2))}return l};
  return`<path class="equerre" d="M${[...bras(-1).reverse(),h(a).slice(0,2),...bras(1)].join('L')}"/>`;
 }

 /* Une mesure garde sa place quand on passe de « Terrain plat » à « Relief » : au sol, ou à la même hauteur sur son bâtiment. r : prise en relief. */
 function hauteurMesure(m,p){
  if(!!m.r===R.actif()||!R.sol())return p[2];
  const b=bats().find(o=>!o.z0&&(dans(p,o.pts)||o.pts.some((a,i)=>{const c=o.pts[(i+1)%o.pts.length],k=pied(p,a,c);return k.t>-.01&&k.t<1.01&&lg(sub(p,k.p))<.1}))),sol=(b?R.batiment(b).rdc:R.alt(p))-R.REF();
  return p[2]+(m.r?-sol:sol);
 }

 /* Point « + » ou barrette à moins de 16 px : il passe avant l'étiquette de cote qui le frôle. */
 const poigneeSous=q=>[...$('dessin').querySelectorAll('[data-h=milieu],[data-h=cote]')].find(e=>{const m=e.transform.baseVal.getItem(0).matrix;return Math.hypot(m.e-q[0],m.f-q[1])<=16});

 /* ---------- saisie d'une cote ---------- */
 let saisie=null;
 function ouvrir(a,x){if(!a)return;if(a.suppr!==undefined){E.S.mes.splice(a.suppr,1);valider();return}
  const i=document.createElement('input');i.id='saisie';i.inputMode='decimal';i.autocomplete='off';i.setAttribute('aria-label','Nouvelle cote en mètres');i.value=fr(a.v);i.style.left=Math.max(50,Math.min(A.larg-50,x[0]))+'px';i.style.top=x[1]+'px';saisie={i,a};scene.append(i);i.focus();i.select();
  i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')fermerSaisie(true);if(e.key==='Escape')fermerSaisie(false)};i.onblur=()=>fermerSaisie(true)}
 function fermerSaisie(ok){if(!saisie)return;const {i,a}=saisie;saisie=null;const v=lire(i.value);i.onblur=null;i.remove();if(ok&&v!==null&&Math.abs(v-a.v)>.004){const r=a.f(v);if(r===false||typeof r==='string'){M.maj();$('aide').textContent=r||'Cette valeur n\'est pas possible avec cette forme.';return}if(M.projet.conclure())M.direRepris?.()}}
 $('etiq').addEventListener('click',e=>{if(e.detail===0){const b=e.target.closest('[data-l]');if(b)ouvrir(M.actions[+b.dataset.l],[parseFloat(b.style.left),parseFloat(b.style.top)])}});

 Object.assign(M,{P,dessiner,poigneeSous,ouvrir,fermerSaisie});
})();
