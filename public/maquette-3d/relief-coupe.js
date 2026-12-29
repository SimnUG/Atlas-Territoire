/* La coupe du terrain : un panneau en bas de la scène, à la même échelle en hauteur et en longueur. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=M.relief,{$,fr,oeil,V,A}=M,T=window.THREE,K=window.MaquetteCalculs;
 const G=window.MaquetteGeometrie,{add,sub,dot,cro,lg}=G,{hautMur,hautTout,hautSous}=K,{etat:E,choisi,terrains,bats,voisins}=M.projet,{alti}=M.ecrits;
 const RECUL=M.RECUL_COUPE=1.32,SENS=['pente','travers'];
 /* pos : place du trait dans chaque sens, de 0 à 1 ; null tant qu'elle n'est pas choisie. */
 const coupe={on:false,travers:false,pos:[null,null]},boite=document.createElement('section');boite.className='r-coupe';boite.hidden=true;boite.setAttribute('aria-label','Coupe du terrain');
 boite.innerHTML='<header><b>Coupe du terrain</b><div class="seg" role="group" aria-label="Sens de la coupe"><button id="r_pente">Dans la pente</button><button id="r_travers">En travers</button></div><label>Déplacer<input type="range" id="r_pos" min="0" max="100" step="0.5"></label><span id="r_lu"></span><span class="r-cles"><i class="k-enl"></i>Terre enlevée<i class="k-ajo"></i>Terre ajoutée</span><button id="r_fermer" aria-label="Fermer la coupe">Fermer</button></header><div id="r_dessin"></div>';
 $('scene').append(boite);for(const t of ['pointerdown','wheel'])boite.addEventListener(t,e=>e.stopPropagation());
 const fermer=()=>{coupe.on=false;coupe.pos=[null,null]};
 $('r_coupe').onclick=async()=>{if(coupe.on)fermer();else{if(!R.actif())await M.montrerRelief(true);coupe.on=R.actif()}M.maj()};
 $('r_fermer').onclick=()=>{fermer();M.maj();$('r_coupe').focus()};
 SENS.forEach((s,i)=>{$('r_'+s).onclick=()=>{coupe.travers=!!i;M.maj()}});
 $('r_pos').oninput=e=>{coupe.pos[+coupe.travers]=+e.target.value/100;M.maj()};

 /* ---------- le trait ---------- */
 /* Dans le sens de la pente, ou en travers. Il suit le côté du terrain le plus proche de la pente : la coupe est alors parallèle aux façades. */
 function axes(){
  const t=terrains(),g=R.plusGrand();if(!g)return null;const i=R.terrain(g.pts).dir,c=M.projet.axe();let d=[Math.cos(c),Math.sin(c)];
  if(Math.abs(dot(d,i))<Math.SQRT1_2)d=[-d[1],d[0]];if(dot(d,i)<0)d=[-d[0],-d[1]];if(coupe.travers)d=[-d[1],d[0]];
  const n=[-d[1],d[0]],p=t.flatMap(x=>x.pts),s=p.map(a=>dot(a,d)),w=p.map(a=>dot(a,n));return{d,n,s0:Math.min(...s),s1:Math.max(...s),w0:Math.min(...w)+.4,w1:Math.max(...w)-.4};
 }
 const DEBORD=9,ligne=(x,pos)=>{const k=x.w0+(x.w1-x.w0)*pos,o=[x.n[0]*k,x.n[1]*k];return{o,d:x.d,a:x.s0-DEBORD,b:x.s1+DEBORD,en:v=>add(o,x.d,v)}};
 /* À l'ouverture, le trait passe au milieu de la plus grande longueur du bâtiment choisi, ou du plus grand ; sans bâtiment, au milieu du terrain. */
 function depart(x){
  const l=bats(),c=choisi(),o=c?.kind==='bat'?c:l.reduce((a,b)=>!a||K.plancher(b)>K.plancher(a)?b:a,null);if(!o)return.5;
  const e=Array.from({length:101},(_,i)=>[i/100,morceaux(ligne(x,i/100),o.pts).reduce((s,m)=>s+m[1]-m[0],0)]),max=Math.max(...e.map(q=>q[1]));if(!max)return.5;
  const bons=e.filter(q=>q[1]>max*.98);return bons[bons.length>>1][0];
 }
 function trait(){
  const x=axes();if(!x)return null;const k=+coupe.travers,t=ligne(x,coupe.pos[k]??=depart(x)),connu=R.sol().connu;
  while(t.a<t.b&&!connu(t.en(t.a)))t.a+=.25;while(t.b>t.a&&!connu(t.en(t.b)))t.b-=.25;return t.b-t.a>1?t:null;
 }
 /* Morceaux du trait à l'intérieur d'un contour. */
 function morceaux(t,p){const x=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],e=sub(b,a),k=cro(t.d,e);if(Math.abs(k)<1e-9)return;const w=sub(a,t.o),u=cro(w,e)/k,v=cro(w,t.d)/k;if(v>=0&&v<1)x.push(u)});x.sort((a,b)=>a-b);const r=[];for(let i=0;i+1<x.length;i+=2)if(x[i+1]-x[i]>.05)r.push([Math.max(t.a,x[i]),Math.min(t.b,x[i+1])]);return r.filter(s=>s[1]>s[0])}

 /* ---------- le dessin ---------- */
 /* Les niveaux d'un bâtiment, du plus profond au plus haut : nom, hauteur, genre. */
 function niveaux(o,b){
  const l=K.sousSols(o).map((_,i)=>[R.nomNiveau(o,-1-i),hautSous(o),'sous',o.pts]).reverse();if(b.ajoute)l.push(['RDJ',b.hj,'rdj',K.auSol(o)]);
  for(let i=0;i<o.n;i++){const nom=R.nomNiveau(o,i);l.push([nom,i?o.h:o.h1,nom==='RDJ'?'rdj':'',K.etageDe(o,i)])}
  return l;
 }
 /* Les deux versants d'un toit en pente : leur contour, et leur hauteur en un point au-dessus des murs. */
 function versants(o){
  const {p,r0,r1,h}=K.faite(o);return[[p[0],p[1],r1,r0],[p[2],p[3],r0,r1]].map(q=>{const [a,b,c]=q,e=sub(b,a),l=cro(e,sub(c,a))||1;return{pts:q,h:x=>h*cro(e,sub(x,a))/l}});
 }
 /* Le dessus d'un toit à un versant par façade, le long du trait : [place, hauteur au-dessus des murs]. */
 function profil(o,t){
  const k=K.croupes(o.pts),r=[];
  for(const b of k.bandes)for(const u of morceaux(t,[b.a,b.b,b.c,b.d])){const e=sub(b.b,b.a),f=sub(b.c,b.d),w=lg(e)>lg(f)?e:f,l=lg(w)||1;for(const v of u)r.push([v,(b.d0+cro(w,sub(t.en(v),b.a))/l)*K.pentu(o)])}
  return r.sort((a,b)=>a[0]-b[0]);
 }
 let vue=null;
 function dessiner(t){
  const boiteD=$('r_dessin'),W=boiteD.clientWidth||900,H=boiteD.clientHeight||230,l=[];for(let v=t.a;v<t.b;v+=.5)l.push([v,R.alt(t.en(v))]);l.push([t.b,R.alt(t.en(t.b))]);
  const lesBats=bats().flatMap(o=>morceaux(t,K.silhouette(o)).map(m=>({o,m,b:R.batiment(o)}))),sols=l.map(q=>q[1]);
  const haut=Math.max(...sols,...lesBats.map(x=>x.b.sommet)),bas=Math.min(...sols,...lesBats.map(x=>x.o.z0?Infinity:x.b.fond))-1.2;
  const k=Math.max(.5,Math.min((W-74)/(t.b-t.a),(H-34)/(haut-bas+1))),gx=52+(W-74-(t.b-t.a)*k)/2,vide=Math.max(0,(H-34-(haut-bas+1)*k)/2),X=v=>gx+(v-t.a)*k,Y=z=>H-12-vide-(z-bas)*k,n=x=>x.toFixed(1);vue={t,k,gx,H,X};
  let mots='';const mot=(c,x,y,t)=>{mots+=`<text class="${c}" x="${n(x)}" y="${n(y)}">${t}</text>`};
  let s='<defs><pattern id="h_enl" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="h-enl" d="M0 0V6"/></pattern><pattern id="h_ajo" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path class="h-ajo" d="M0 0V6"/></pattern></defs>';
  const e=[1,2,5,10,20,50].find(e=>e*k>13)||100;for(let z=Math.ceil(bas/e)*e;z<=haut+.3;z+=e)s+=`<path class="c-niv" d="M${n(X(t.a))} ${n(Y(z))}H${n(X(t.b))}"/><text class="c-alt" x="${n(X(t.a)-7)}" y="${n(Y(z)+4)}">${fr(z,0)} m</text>`;
  for(const v of voisins().dessines)for(const [c] of v.ps){const x=R.voisin(v,c);if(x)for(const m of morceaux(t,c))s+=`<rect class="c-vois" x="${n(X(m[0]))}" y="${n(Y(x.haut))}" width="${n((m[1]-m[0])*k)}" height="${n(Math.max(0,(x.haut-Math.max(bas,x.bas-1))*k))}"/>`}
  const sol=(a,b)=>{const r=[[a,R.alt(t.en(a))]];for(const q of l)if(q[0]>a&&q[0]<b)r.push(q);r.push([b,R.alt(t.en(b))]);return r},trace=r=>r.map(q=>n(X(q[0]))+' '+n(Y(q[1]))).join('L');
  s+=`<path class="c-terre" d="M${trace(l)}L${n(X(t.b))} ${n(Y(bas))}L${n(X(t.a))} ${n(Y(bas))}Z"/>`;
  /* Sous un bâtiment : terre enlevée au-dessus du fond, ajoutée en dessous. */
  const terre=(m,f,g,c)=>{const q=sol(...m);return`<path fill="url(#${c})" d="M${trace(q.map(a=>[a[0],g(a[1],f)]))}L${n(X(m[1]))} ${n(Y(f))}L${n(X(m[0]))} ${n(Y(f))}Z"/>`};
  for(const {o,m,b} of lesBats){
   // Un étage qui a son contour se coupe selon le sien ; le toit part du dernier étage. dedans : les morceaux d'un contour qui sont dans le morceau m du trait.
   const propre=K.modifies(o).length>0,dedans=c=>propre?morceaux(t,c).filter(u=>u[1]>m[0]+.01&&u[0]<m[1]-.01):[m];
   const x=X(m[0]),w=(m[1]-m[0])*k,on=o.id===E.sel?' on':'';let z=o.z0?b.rdc+o.z0:b.fond;
   if(!o.z0)for(const g of dedans(K.auSol(o)))s+=terre(g,b.fond,Math.min,'h_ajo')+`<rect class="c-air" x="${n(X(g[0]))}" y="${n(Y(b.sommet))}" width="${n((g[1]-g[0])*k)}" height="${n((b.sommet-b.fond)*k)}"/>`;
   for(const [nom,h,genre,c] of niveaux(o,b)){const yh=Y(z+h);for(const g of dedans(c)){const x=X(g[0]),w=(g[1]-g[0])*k;s+=`<rect class="c-bat ${genre}${on}" x="${n(x)}" y="${n(yh)}" width="${n(w)}" height="${n(h*k)}"/>`;if(w>nom.length*7.5+6&&h*k>13)mot('c-nom',x+w/2,yh+h*k/2+4.5,nom)}z+=h}
   if(!o.z0)for(const g of dedans(K.auSol(o)))s+=terre(g,b.fond,Math.max,'h_enl');
   if(hautTout(o)<=hautMur(o)+.05)continue;
   const hauts=K.hauts(o),nommer=(i,u,y,h)=>{const nom=R.nomNiveau(o,o.n+i);if((u[1]-u[0])*k>nom.length*7.5+6&&h*k>13)mot('c-nom',X((u[0]+u[1])/2),Y(y+h/2)+4.5,nom)};
   if(o.toit==='attique'){hauts.forEach((c,i)=>{for(const p of G.morceaux(c))for(const u of morceaux(t,p)){s+=`<rect class="c-bat${on}" x="${n(X(u[0]))}" y="${n(Y(z+(i+1)*o.h))}" width="${n((u[1]-u[0])*k)}" height="${n(o.h*k)}"/>`;nommer(i,u,z+i*o.h,o.h)}});continue}
   const coupe=K.pans(o),haut=propre?{...o,pts:K.dernier(o),propres:null}:o; // le toit d'une partie séparée : les versants d'origine, coupés à la partie
   if(!coupe&&haut.pts.length!==4)for(const m of dedans(haut.pts)){const x=X(m[0]),w=(m[1]-m[0])*k,l=profil(haut,t).filter(q=>q[0]>=m[0]-.01&&q[0]<=m[1]+.01);if(l.length)s+=`<path class="c-bat${on}" d="M${n(x)} ${n(Y(z))}${l.map(q=>`L${n(X(q[0]))} ${n(Y(z+q[1]))}`).join('')}L${n(x+w)} ${n(Y(z))}Z"/>`}
   // Deux niveaux de combles ou plus : leur plancher, là où le toit laisse la place.
   if(hauts.length>1&&!K.toitBas(o))hauts.forEach((c,i)=>{for(const p of G.morceaux(c))for(const u of morceaux(t,p)){if(u[0]<m[0]-.01||u[1]>m[1]+.01)continue;if(i)mots+=`<path class="c-niv" d="M${n(X(u[0]))} ${n(Y(z+i*o.h))}H${n(X(u[1]))}"/>`;nommer(i,u,z+i*o.h,Math.min(o.h,K.hautToit(o)-i*o.h))}});
   if(coupe||haut.pts.length===4)for(const v of coupe?coupe.map(v=>({pts:v.pts,h:v.z})):versants(haut))for(const u of morceaux(t,v.pts))s+=`<path class="c-bat${on}" d="M${n(X(u[0]))} ${n(Y(z))}${u.map(v2=>`L${n(X(v2))} ${n(Y(z+v.h(t.en(v2))))}`).join('')}L${n(X(u[1]))} ${n(Y(z))}Z"/>`;
  }
  // Parkings, voies d'accès et talus : la terre ajoutée ou enlevée jusqu'au sol fini.
  let q=[];const poser=()=>{if(q.length>1){const plus=q.reduce((a,c)=>a+c[2]-c[1],0)>0,fin=q.map(c=>n(X(c[0]))+' '+n(Y(c[2])));s+=`<path fill="url(#${plus?'h_ajo':'h_enl'})" d="M${q.map(c=>n(X(c[0]))+' '+n(Y(c[1]))).join('L')}L${fin.slice().reverse().join('L')}Z"/><path class="c-fini" d="M${fin.join('L')}"/>`}q=[]};
  for(let v=t.a;v<=t.b;v+=.2){const a=t.en(v),f=R.fini(a);if(f===null){poser();continue}const z=R.alt(a);if(q.length&&(q.at(-1)[2]-q.at(-1)[1])*(f-z)<0){const der=q.at(-1);poser();q=[der]}q.push([v,z,f])}poser();
  for(const o of E.S.objs){const g=R.ouvrage(o);if(g)for(const m of M.projet.visible(o).pieces.flatMap(q=>morceaux(t,window.MaquetteCouches.relier(q)))){const y=v=>Y(g.z(t.en(v)));s+=`<path class="c-park" d="M${[0,.25,.5,.75,1].map(u=>{const v=m[0]+(m[1]-m[0])*u;return n(X(v))+' '+n(y(v))}).join('L')}"/>`;if((m[1]-m[0])*k>60)mot('c-petit',X((m[0]+m[1])/2),y((m[0]+m[1])/2)-7,o.kind==='parking'?'Parking':'Accès')}}
  s+=`<path class="c-sol" d="M${trace(l)}"/>`;
  for(const o of terrains())for(const m of morceaux(t,o.pts))for(const v of m)s+=`<path class="c-lim" d="M${n(X(v))} ${n(Y(haut)+2)}V${n(Y(bas))}"/>`;
  // Hauteurs depuis le vrai sol, de part et d'autre de chaque bâtiment coupé.
  // Contre l'autre partie du même bâtiment, pas de cote : elle passerait sur les noms de ses niveaux. Chaque partie garde celle de l'autre côté.
  const auMur=(o,v,c)=>MaquetteSeparer.voisines(o).some(w=>lesBats.some(x=>x.o===w.o&&x.m[0]<v+c*.3&&x.m[1]>v+c*.3));
  for(const {o,m,b} of lesBats)if(!o.z0)for(const [v,c] of [[m[0],-1],[m[1],1]]){const z=R.alt(t.en(v)),x=X(v)+c*11;if(x<gx||x>X(t.b)||auMur(o,v,c))continue;s+=`<path class="c-cote" d="M${n(x-3)} ${n(Y(b.sommet))}h6M${n(x)} ${n(Y(b.sommet))}V${n(Y(z))}M${n(x-3)} ${n(Y(z))}h6"/><text class="c-haut" text-anchor="${c<0?'end':'start'}" x="${n(x+c*5)}" y="${n(Y((b.sommet+z)/2)+4)}">${fr(b.sommet-z)} m</text>`}
  boiteD.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Coupe du terrain et des bâtiments">${s}${mots}<path id="r_fil" class="c-fil"/></svg>`;
  $('r_lu').textContent='Dénivelé : '+fr(Math.abs(l[0][1]-l.at(-1)[1]))+' m';
 }
 boite.addEventListener('pointermove',e=>{if(!vue||!e.target.closest('#r_dessin'))return;const v=vue.t.a+(e.clientX-$('r_dessin').getBoundingClientRect().left-vue.gx)/vue.k,f=$('r_fil');if(v<vue.t.a||v>vue.t.b){f.setAttribute('d','');return}f.setAttribute('d',`M${vue.X(v)} 6V${vue.H-12}`);$('r_lu').textContent='Sol à '+alti(R.alt(vue.t.en(v)))});
 $('r_dessin').addEventListener('pointerleave',()=>{if(coupe.on)M.majCoupe()});

 /* ---------- dans la scène ---------- */
 /* Un plan rose léger montre où passe la coupe. */
 M.planDeCoupe=()=>{
  const t=coupe.on&&R.actif()&&trait();if(!t)return;const a=t.en(t.a),b=t.en(t.b),bs=bats(),h=Math.max(17,...bs.map(o=>R.pied(o)+hautTout(o)+3)),l=M.reliefScene.suivre(a,b,q=>R.hauteur(q)+.25),v=[],en=x=>new T.Vector3(x.x,h,x.z);
  for(let i=0;i<l.length;i+=2)v.push(l[i],l[i+1],en(l[i+1]),l[i],en(l[i+1]),en(l[i]));
  const m=new T.Mesh(new T.BufferGeometry().setFromPoints(v),new T.MeshBasicMaterial({color:0x17784a,transparent:true,opacity:.1,side:T.DoubleSide,depthWrite:false}));A.groupe.add(m);
  const [p,q,r,s]=[[a,R.hauteur(a)],[b,R.hauteur(b)],[b,h],[a,h]].map(([x,z])=>V(x[0],x[1],z));M._.traits([...l,p,s,q,r,s,r],0x17784a);
 };
 let montree=false;
 M.majCoupe=()=>{
  const t=coupe.on&&R.actif()?trait():null,la=!!t;if(!R.actif())coupe.on=false;
  if(la!==montree){montree=la;oeil.d*=la?RECUL:1/RECUL} // la vue remonte et recule pour rester visible au-dessus de la coupe
  $('r_coupe').setAttribute('aria-pressed',la);boite.hidden=!la;$('scene').classList.toggle('avec-coupe',la);vue=null;
  if(la){const k=+coupe.travers;$('r_pos').value=coupe.pos[k]*100;SENS.forEach((s,i)=>$('r_'+s).setAttribute('aria-pressed',i===k));dessiner(t)}
  M.decalage=la?boite.offsetHeight+parseFloat(getComputedStyle(boite).bottom)-32:0;
 };
 new ResizeObserver(()=>{if(coupe.on)M.majCoupe()}).observe($('scene'));
})();
