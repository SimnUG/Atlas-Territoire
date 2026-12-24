/* Le parking couvert : places, rampes et poteaux d'un sous-sol ou d'un rez-de-chaussée. Aucun lien avec l'écran.
 * Repère du niveau, en mètres, comme pour les murs. Une place : milieu p, largeur l, longueur L, angle rot en degrés ; son avant regarde vers +y.
 * epi : ce que la place penche par rapport à sa rangée. Une rampe monte vers +y ; elle est rangée dans le niveau d'où elle part. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,C=node?require('./plan-calculs'):root.PlanCalculs;
 const {add,sub,dot,cro,lg,uni,tour,aire,dans,pied}=G,{PLACE,ARRONDI}=K,{EPAIS,sens,long}=C;
 const PMR={large:3.3,long:5},RAMPE={l:3.5,pente:15,forte:18},POTEAU=.3,PORTE=3.5,GRILLE=2.5,PART_PMR=.05;
 /* Les pièces qui sont du stationnement, d'après leur nom. Les autres pièces fermées comptent dans la surface de plancher au rez-de-chaussée. */
 const PARKING=/^(parking|stationnement|garage|box)/i,estParking=t=>!t||PARKING.test(t.nom);
 const COMMUNS=/^(hall|palier|escalier|ascenseur|gaine|local)/i,estCommun=t=>t.log==='commun'||t.log===null&&COMMUNS.test(t.nom);
 const NOYAU=/^(escalier|ascenseur)/i,DEBOUT=['escalier','escalierm','ascenseur'];
 const parking=()=>({murs:[],ouvertures:[],pieces:[],meubles:[],balcons:[],logements:[],usage:'parking',places:[],rampes:[],poteaux:[]});

 /* ---------- formes ---------- */
 const rad=e=>(e.rot+(e.epi||0))*Math.PI/180;
 const coins=e=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(e.p,tour([a*e.l/2,b*e.L/2],rad(e))));
 /* Longueur d'une rampe : hauteur à franchir divisée par la pente, aux 10 cm au-dessus. */
 const longueurRampe=(h,pente)=>Math.ceil(h/pente*1000-1e-6)/10;
 /* Deux formes convexes se recouvrent-elles de plus de jeu ? Deux places voisines se touchent sans se recouvrir. */
 function touche(A,B,jeu=ARRONDI){
  for(const p of [A,B])for(let i=0;i<p.length;i++){
   const u=uni(sub(p[(i+1)%p.length],p[i])),n=[-u[1],u[0]];let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
   for(const q of A){const d=dot(q,n);if(d<a0)a0=d;if(d>a1)a1=d}for(const q of B){const d=dot(q,n);if(d<b0)b0=d;if(d>b1)b1=d}
   if(Math.min(a1,b1)-Math.max(a0,b0)<=jeu)return false;
  }
  return true;
 }
 /* Une forme avec le rond qui l'entoure : la plupart des comparaisons s'arrêtent là. */
 const boite=(p,plus={})=>{const c=p.reduce((s,q)=>add(s,q,1/p.length),[0,0]);return{p,c,r:Math.max(...p.map(q=>lg(sub(q,c)))),...plus}};
 const heurte=(a,b,jeu)=>lg(sub(a.c,b.c))<a.r+b.r&&touche(a.p,b.p,jeu);
 /* La circulation à garder devant une place. cote : 1 devant, -1 derrière. En épi, elle se compte depuis le coin le plus avancé. */
 function devant(e,allee,cote=1){
  const c=coins(e),[a,b]=cote>0?[c[3],c[2]]:[c[0],c[1]],w=e.rot*Math.PI/180,v=[-Math.sin(w)*cote,Math.cos(w)*cote],h=Math.max(dot(a,v),dot(b,v))+allee;
  return[a,b,add(b,v,h-dot(b,v)),add(a,v,h-dot(a,v))];
 }

 /* ---------- compter ---------- */
 /* Ce qui empêche une place de tenir : murs, poteaux, rampes, escaliers et ascenseurs. */
 function obstacles(x,lu,rampes=[]){
  return[...lu.murs.map(m=>boite(C.bande(m,lu.murs),{quoi:m.type==='facade'&&m.id[0]==='f'?'la façade':'un mur',mur:m})),
   ...(x.poteaux||[]).map(e=>boite(coins(e),{quoi:'un poteau'})),...rampes.map(e=>boite(coins(e),{quoi:'une rampe'})),
   ...x.meubles.filter(m=>DEBOUT.includes(m.type)).map(m=>boite(C.coins(m),{quoi:m.type==='ascenseur'?'l’ascenseur':'l’escalier'}))];
 }
 /* Chaque place d'un niveau, par son numéro : ok, la raison si elle ne compte pas, et sansAllee si rien ne permet d'y entrer. */
 function controler(x,contour,lu,rampes,allee=PLACE.allee){
  const l=(x.places||[]).map(e=>({e,...boite(coins(e))})),o=obstacles(x,lu,rampes),r=new Map();
  const libre=(z,moi)=>dans(z.c,contour)&&!o.some(b=>heurte(z,b))&&!l.some(b=>b!==moi&&heurte(z,b));
  for(const b of l){
   const sort=b.p.some(q=>!dans(add(q,uni(sub(b.c,q)),2*ARRONDI),contour)),mur=!sort&&o.find(z=>heurte(b,z)),raison=sort?'Elle dépasse du niveau.':mur?'Elle touche '+mur.quoi+'.':l.some(z=>z!==b&&heurte(b,z))?'Elle touche une autre place.':null;
   r.set(b.e.id,{ok:!raison,raison,sansAllee:!raison&&![1,-1].some(k=>libre(boite(devant(b.e,allee,k)),b))});
  }
  return r;
 }
 /* Places et surfaces d'un niveau de parking. Il ne compte ni en surface de plancher, ni en surface habitable (road book 9).
  * ferme : ses pièces fermées, hall, escalier, caves ou locaux, pour information. */
 function mesurer(x,contour,lu,rampes){
  const c=controler(x,contour,lu,rampes,0),bonnes=(x.places||[]).filter(e=>c.get(e.id).ok),som=f=>lu.pieces.filter(f).reduce((s,p)=>s+p.s,0);
  return{places:bonnes.length,pmr:bonnes.filter(e=>e.pmr).length,couvert:som(p=>estParking(p.t)),ferme:som(p=>!estParking(p.t))};
 }

 /* ---------- garder une partie d'un niveau ---------- */
 const pieceEn=(lu,q)=>lu.pieces.find(p=>{let n=false;for(const c of p.net)if(dans(q,c))n=aire(c)>0;return n&&!p.net.some(c=>aire(c)<0&&dans(q,c))});
 /* Un nouveau niveau de parking où il ne reste que les pièces choisies, avec leurs murs, leurs portes et leurs équipements. */
 function extraire(niv,contour,garder,meubles=()=>true){
  const r=parking();if(!niv.murs.length&&!niv.meubles.length)return r;
  const lu=C.lire(niv,contour),choisies=new Set(lu.pieces.filter(p=>p.t&&garder(p.t))),courts=[],de=q=>{const p=pieceEn(lu,q);return choisies.has(p)?p:null};
  const cotes=(m,t)=>{const u=sens(m),n=[-u[1],u[0]],q=add(m.a,u,t),e=EPAIS[m.type]/2+.05;return[de(add(q,n,e)),de(add(q,n,-e))]},vers=[];
  for(const m of niv.murs){
   const L=long(m),u=sens(m),ts=[0,L];
   for(const x of lu.murs){
    if(x===m)continue;for(const q of [x.a,x.b])if(C.surMur(q,m))ts.push(dot(sub(q,m.a),u));
    const v=sub(x.b,x.a),k=cro(u,v);if(Math.abs(k)>1e-6){const w=sub(x.a,m.a),t=cro(w,v)/k,s=cro(w,u)/k;if(s>-.01&&s<1.01)ts.push(t)}
   }
   const s=[...new Set(ts.map(t=>Math.max(0,Math.min(L,t))))].sort((a,b)=>a-b),bouts=[];
   // Un morceau de quelques centimètres, au droit d'un autre mur, suit son voisin : l'angle reste fermé.
   const garde=s.slice(1).map((t,i)=>t-s[i]<.25?null:cotes(m,(t+s[i])/2).some(Boolean)),voisin=(i,p)=>{while(garde[i]===null)i+=p;return garde[i]};
   if(garde.every(k=>k===null)){courts.push(m);continue}
   garde.forEach((k,i)=>{if(!(k??((voisin(i,-1)??true)&&(voisin(i,1)??true)&&(voisin(i,-1)||voisin(i,1)))))return;const d=bouts.at(-1);if(d&&s[i]-d[1]<.06)d[1]=s[i+1];else bouts.push([s[i],s[i+1]])});
   bouts.forEach(([a,b],i)=>{
    const id=i?m.id+'k'+i:m.id;r.murs.push({...m,id,a:add(m.a,u,a),b:add(m.a,u,b)});
    for(const o of niv.ouvertures)if(o.mur===m.id&&o.d-o.l/2>a-.01&&o.d+o.l/2<b+.01){
     const [p,q]=cotes(m,o.d),n={...o,mur:id,d:o.d-a};if(p&&q)r.ouvertures.push(n);else if(o.type!=='ouvert')vers.push({n,p:p||q,q:add(m.a,u,o.d)});
     if(p&&q)joindre(p,q);
    }
   });
  }
  // Un raccord de quelques centimètres reste s'il touche un mur gardé.
  const gardes=r.murs.slice();for(const m of courts)if(gardes.some(x=>C.surMur(m.a,x)||C.surMur(m.b,x)))r.murs.push({...m,a:m.a.slice(),b:m.b.slice()});
  // Les logements partis, une seule porte par groupe de pièces donne sur le parking : la plus proche de l'escalier ou de l'ascenseur.
  function joindre(p,q){const a=racine(p),b=racine(q);if(a!==b)a.chef=b}
  function racine(p){while(p.chef)p=p.chef;return p}
  const noyau=[...choisies].filter(p=>NOYAU.test(p.t.nom)).map(p=>p.c),loin=q=>Math.min(1e3,...noyau.map(c=>lg(sub(c,q)))),par=new Map();
  for(const v of vers){const k=racine(v.p),m=par.get(k);if(!m||loin(v.q)<loin(m.q)-.01)par.set(k,v)}
  for(const v of par.values())r.ouvertures.push(v.n);for(const p of choisies)delete p.chef;
  const f=new Map(C.facades(contour).map(m=>[m.id,m]));
  for(const o of niv.ouvertures)if(f.has(o.mur)&&cotes(f.get(o.mur),o.d).some(Boolean))r.ouvertures.push({...o});
  r.meubles=niv.meubles.filter(m=>DEBOUT.includes(m.type)||meubles(m)&&de(m.p)).map(m=>({...m,p:m.p.slice()}));
  r.pieces=[...choisies].map(p=>({...p.t,p:p.c.slice()}));
  return nommer(r,contour);
 }
 /* Nommer « Parking » ce qui n'a pas de nom. */
 function nommer(x,contour){
  let k=0;const libre=()=>{let i;do i='pk'+(++k);while(x.pieces.some(p=>p.id===i));return i};
  for(const p of C.lire(x,contour).pieces)if(!p.t)x.pieces.push({id:libre(),p:p.c.slice(),nom:'Parking',log:null});
  return x;
 }
 /* Un sous-sol neuf : l'escalier et l'ascenseur du rez-de-chaussée, à la même place. Vide si le rez-de-chaussée est vide. */
 const enSousSol=(rdc,contour)=>{const x=extraire(rdc,contour,t=>NOYAU.test(t.nom),()=>false);x.ouvertures=x.ouvertures.filter(o=>o.mur[0]!=='f');return x};

 /* ---------- le rez-de-chaussée ---------- */
 const BORD=.6,ECART=1.5; // mur gardé à chaque angle, et entre deux ouvertures grillagées
 /* Parties d'une façade derrière lesquelles se trouve le parking, sans ce qui y est déjà ouvert. libre(d) : vrai si la façade sort de terre à cet endroit. */
 function pansLibres(x,lu,m,libre=()=>true){
  const u=sens(m),n=[-u[1],u[0]],L=long(m),pris=x.ouvertures.filter(o=>o.mur===m.id),l=[];let de=null;
  const ok=t=>t>=BORD&&t<=L-BORD&&libre(t)&&pris.every(o=>Math.abs(o.d-t)>o.l/2+BORD)&&(p=>!p||estParking(p.t))(pieceEn(lu,add(add(m.a,u,t),n,.3)));
  for(let t=0;t<=L+.1;t+=.1){const o=ok(t);if(o&&de===null)de=t;if(!o&&de!==null){if(t-.1-de>=1.2)l.push([de,t-.1]);de=null}}
  return l;
 }
 const auSegment=(q,[a,b])=>{const f=pied(q,a,b);return lg(sub(q,add(a,sub(b,a),Math.max(0,Math.min(1,f.t)))))};
 /* Où poser la porte de parking : au plus près de l'accès voiture, sinon de la rue. cibles : côtés [a, b], dans le repère du plan. */
 function placerPorte(x,contour,lu,cibles=[],libre=()=>true){
  let m=null;
  for(const f of C.facades(contour)){
   const u=sens(f),n=[u[1],-u[0]];
   for(const [a,b] of pansLibres(x,lu,f,d=>libre(f.id,d,.04))){
    if(b-a<PORTE)continue;const milieu=(a+b)/2;
    for(let d=a+PORTE/2;d<=b-PORTE/2+1e-6;d+=.25){
     const q=add(add(f.a,u,d),n,EPAIS.facade/2),s=cibles.length?Math.min(...cibles.map(c=>auSegment(q,c)+(Math.max(dot(sub(c[0],q),n),dot(sub(c[1],q),n))<0?50:0))):-(b-a),note=s+Math.abs(d-milieu)*.002;
     if(!m||note<m.note-1e-9)m={note,mur:f.id,d};
    }
   }
  }
  return m&&{type:'parking',mur:m.mur,d:Math.round(m.d*20)/20,l:PORTE,cote:1,charn:0};
 }
 const neufId=(l,k)=>{let i=0,s;do s=k+(++i);while(l.some(e=>e.id===s));return s};
 /* Des ouvertures grillagées régulières partout où le parking touche la façade. */
 function grillager(x,contour,lu,libre=()=>true){
  for(const f of C.facades(contour))for(const [a,b] of pansLibres(x,lu,f,d=>libre(f.id,d,.9))){
   const n=Math.max(1,Math.floor((b-a+ECART)/(GRILLE+ECART)+1e-6)),l=Math.min(GRILLE,b-a),pas=(b-a)/n;
   for(let i=0;i<n;i++)x.ouvertures.push({id:neufId(x.ouvertures,'gr'),type:'grille',mur:f.id,d:Math.round((a+pas*(i+.5))*1e3)/1e3,l:Math.round(l*100)/100,cote:1,charn:0});
  }
 }
 /* Le rez-de-chaussée en parking : l'escalier, l'ascenseur, le hall et les locaux communs restent. cibles : voir placerPorte.
  * libre(mur, d, bas) : dans la pente, ni porte ni grille derrière la terre. */
 function enParking(niv,contour,cibles,libre){
  const x=extraire(niv,contour,estCommun),lu=C.lire(x,contour),p=placerPorte(x,contour,lu,cibles,libre);
  if(!x.pieces.length)nommer(x,contour);
  if(p)x.ouvertures.push({id:neufId(x.ouvertures,'gr'),...p});grillager(x,contour,lu,libre);return x;
 }

 /* ---------- ranger des places ---------- */
 /* Autant de places que possible de a vers b, l'avant tourné du côté indiqué : 1 à gauche de la ligne, -1 à droite. */
 function rangee(a,b,cote,dim=PLACE,epi=0){
  const u=uni(sub(b,a)),w=Math.atan2(u[1],u[0])+(cote<0?Math.PI:0),e=epi*Math.PI/180,c=Math.cos(e),s=Math.abs(Math.sin(e)),v=[-u[1]*cote,u[0]*cote],l=[];
  const pas=dim.large/c,large=dim.large*c+dim.long*s,prof=dim.long*c+dim.large*s,n=Math.max(0,Math.floor((lg(sub(b,a))-large+ARRONDI)/pas)+1);
  for(let i=0;i<n;i++)l.push({p:add(add(a,u,large/2+pas*i),v,prof/2),rot:(w*180/Math.PI+360)%360,l:dim.large,L:dim.long,...(epi?{epi}:{})});
  return l;
 }
 /* ---------- modeler ---------- */
 /* Directions d'une rangée : le long, et vers l'avant des places. */
 const axes=e=>{const w=e.rot*Math.PI/180,u=[Math.cos(w),Math.sin(w)];return{u,v:[-u[1],u[0]]}};
 /* Demi-largeur et demi-profondeur prises par une place le long de sa rangée. */
 const prise=e=>{const w=(e.epi||0)*Math.PI/180,c=Math.cos(w),s=Math.abs(Math.sin(w));return[(e.l*c+e.L*s)/2,(e.L*c+e.l*s)/2]};
 /* D'une place à sa voisine, le long de la rangée, quand elles se touchent et que leurs dos sont alignés. En épi, deux largeurs différentes se décalent. */
 const pas=(a,b)=>{const w=(a.epi||0)*Math.PI/180;return((a.l+b.l)/2-(prise(b)[1]-prise(a)[1])*Math.sin(w))/Math.cos(w)};
 /* Ranger des places l'une contre l'autre, en épi ou droites. Le dos de la rangée et son premier coin ne bougent pas. */
 function pencher(places,epi){
  if(!places.length)return[];const {u,v}=axes(places[0]),l=places.slice().sort((a,b)=>dot(a.p,u)-dot(b.p,u));let avant=null;
  const debut=dot(l[0].p,u)-prise(l[0])[0],dos=Math.min(...l.map(e=>dot(e.p,v)-prise(e)[1]));let x=0;
  return l.map((e,i)=>{const {epi:_,...r}=e,n={...r,...(epi?{epi}:{})},[a,b]=prise(n);x=i?x+pas(avant,n):debut+a;avant=n;return{...n,p:add(add([0,0],u,x),v,dos+b)}});
 }
 const memeSens=(a,b)=>Math.abs(((a-b)%360+540)%360-180)<.5;
 /* Les places réunies par rangées : même direction, même épi, même dos, et voisines l'une de l'autre. */
 function rangees(places){
  const r=[];
  for(const e of places){
   const {u,v}=axes(e),dos=dot(e.p,v)-prise(e)[1];
   const d=r.filter(g=>g.some(f=>memeSens(f.rot,e.rot)&&(f.epi||0)===(e.epi||0)&&Math.abs(dot(f.p,v)-prise(f)[1]-dos)<.1&&(d=>Math.abs(d-pas(e,f))<.12||Math.abs(-d-pas(f,e))<.12)(dot(sub(f.p,e.p),u))));
   const g=[e,...d.flat()];for(const x of d)r.splice(r.indexOf(x),1);r.push(g);
  }
  return r;
 }
 /* Donner à des places les dimensions du projet, rangée par rangée. Une place PMR garde sa largeur ; sa longueur ne descend pas sous 5 m. */
 const aLaTaille=(e,dim)=>e.pmr?{...e,l:PMR.large,L:Math.max(PMR.long,dim.long)}:{...e,l:dim.large,L:dim.long};
 /* Changer la taille de places, rangée par rangée : f rend la place changée. Le dos et le premier coin ne bougent pas, les voisines restent côte à côte. */
 const retailler=(places,f)=>rangees(places).flatMap(g=>{const {u,v}=axes(g[0]);return pencher(g.map(e=>{const n=f(e),a=prise(n),b=prise(e);return{...n,p:add(add(e.p,u,a[0]-b[0]),v,a[1]-b[1])}}),g[0].epi||0)});
 const redimensionner=(places,dim)=>retailler(places,e=>aLaTaille(e,dim));
 /* Changer une place d'une rangée : elle seule si elle tient, sinon la rangée se décale. Rend les places qui changent, dans la solution où le plus de places comptent. */
 function changerPlace(e,f,x,contour,lu,rampes=[]){
  const g=rangees(x.places).find(l=>l.includes(e)),{u}=axes(e),seule=retailler([e],f),d=2*(prise(seule[0])[0]-prise(e)[0]),rang=retailler(g,q=>q===e?f(q):q),glisser=(l,k)=>l.map(q=>({...q,p:add(q.p,u,k)}));
  const essais=[seule,glisser(seule,-d),glisser(seule,-d/2),rang,glisser(rang,-d)];let m=null;
  for(const l of essais){const n=new Map(l.map(q=>[q.id,q])),r=controler({...x,places:x.places.map(q=>n.get(q.id)||q)},contour,lu,rampes,0),ok=[...r.values()].filter(q=>q.ok).length;if(!m||ok>m.ok)m={ok,l}}
  return m.l;
 }
 /* Où poser la copie d'éléments : à côté, de l'autre côté, devant ou derrière, là où tout tient ; sinon juste à côté. Rend le déplacement. */
 function decalage(l,x,contour,lu,rampes=[],allee=PLACE.allee){
  const {u,v}=axes(l[0]),et=d=>{const k=l.flatMap(coins).map(q=>dot(q,d));return Math.max(...k)-Math.min(...k)},pas=l[0].l<1?1:0,a=l.length===1&&l[0].epi?l[0].l/Math.cos(l[0].epi*Math.PI/180):et(u)+pas,b=et(v)+pas,des=x.places.length;
  const o=obstacles({...x,places:[]},lu,rampes),autres=x.places.map(coins);
  for(const d of [[a,0],[-a,0],[0,b],[0,-b],[0,b+allee],[0,-b-allee]]){
   const q=add(add([0,0],u,d[0]),v,d[1]);if(l.every(e=>{const c=coins({...e,p:add(e.p,q)});return c.every(z=>dans(z,contour))&&!o.some(z=>touche(z.p,c))&&!(des&&autres.some(z=>touche(z,c)))}))return q;
  }
  return add([0,0],u,a);
 }
 /* Tourner des éléments ensemble autour de leur milieu, de w degrés. */
 function tournerLot(l,w,c=l.reduce((s,e)=>add(s,e.p,1/l.length),[0,0])){return l.map(e=>({...e,p:add(c,tour(sub(e.p,c),w*Math.PI/180)),rot:((e.rot+w)%360+360)%360}))}

 /* ---------- l'aimant ---------- */
 /* Ce contre quoi un élément s'aligne : murs, poteaux, places et rampes, sauf ceux que l'on déplace. */
 function formes(x,lu,rampes=[],sauf=new Set()){
  const g=(l,plus)=>(l||[]).filter(e=>!sauf.has(e.id)).map(e=>({p:coins(e),e,...plus}));
  return[...lu.murs.map(m=>({p:C.bande(m,lu.murs),mur:m})),...g(x.poteaux,{file:true}),...g(x.places,{voisin:true}),...g(rampes,{voisin:true})];
 }
 /* Amener un élément contre ce qui est tout près, à moins de t mètres : contre une face, ou dans l'alignement d'un voisin. Rend sa place et les lignes à montrer. */
 function aimanter(e,autres,t){
  const {u,v}=axes(e);
  // En épi, une voisine de même direction se touche en biais.
  if(e.epi)for(const {e:f} of autres)if(f?.epi===e.epi&&memeSens(f.rot,e.rot))for(const s of [1,-1]){
   const q=add(add(f.p,u,s>0?pas(f,e):-pas(e,f)),v,prise(e)[1]-prise(f)[1]);if(lg(sub(q,e.p))<t)return{p:q,guides:[]};
  }
  const c=coins(e),et=(p,d)=>{const k=p.map(q=>dot(q,d));return[Math.min(...k),Math.max(...k)]},E={u:et(c,u),v:et(c,v)},m={};
  for(const f of autres){
   const p=aire(f.p)>0?f.p:f.p.slice().reverse();
   p.forEach((a,i)=>{
    const b=p[(i+1)%p.length],l=lg(sub(b,a));if(l<.05)return;const d=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[d[1],-d[0]];
    for(const [k,axe,long] of [['v',v,u],['u',u,v]]){
     if(Math.abs(cro(d,long))>.02)continue;
     const y=dot(a,axe),dehors=dot(n,axe),s=[dot(a,long),dot(b,long)].sort((q,r)=>q-r),L=k==='v'?E.u:E.v,ecart=Math.max(s[0]-L[1],L[0]-s[1]),pas=[];
     if(ecart<-.05)pas.push([y-E[k][dehors>0?0:1],0]); // contre la face
     else if(f.voisin&&ecart<.6||f.file&&e.l===f.e.l)pas.push([y-E[k][dehors>0?1:0],.02]); // dans l'alignement
     for(const [q,malus] of pas)if(Math.abs(q)<=t&&(!m[k]||Math.abs(q)+malus<m[k].note))m[k]={note:Math.abs(q)+malus,q,y,axe,long,s:[Math.min(s[0],L[0]),Math.max(s[1],L[1])]};
    }
   });
  }
  let q=e.p;const guides=[];for(const g of Object.values(m)){q=add(q,g.axe,g.q);guides.push([add(add([0,0],g.axe,g.y),g.long,g.s[0]),add(add([0,0],g.axe,g.y),g.long,g.s[1])])}
  return{p:q,guides};
 }

 /* ---------- poser avec les outils ---------- */
 const angle=u=>(Math.atan2(u[1],u[0])*180/Math.PI+360)%360;
 /* Le mur le plus proche d'un point, du côté de ce point, à moins de portee mètres de sa face : direction, normale vers le point et face. */
 function murProche(q,lu,portee){
  let r=null;
  for(const m of lu.murs){
   const u=sens(m),w=sub(q,m.a),t=dot(w,u),s=cro(u,w)>=0?1:-1,n=[-u[1]*s,u[0]*s],e=EPAIS[m.type]/2,d=Math.abs(cro(u,w))-e;
   if(t<-.1||t>long(m)+.1||d>portee||d<-e)continue;if(!r||d<r.d)r={d,m,u,n,t,face:add(m.a,n,e)};
  }
  return r;
 }
 /* Une place au point q : à côté d'une voisine, le dos à un mur, ou là où l'on clique. taille : {l, L, pmr}. */
 function poserPlace(q,taille,x,lu,rampes=[]){
  const autres=formes(x,lu,rampes);let e=null,m=null;
  for(const f of x.places){
   const {u,v}=axes(f),w=sub(q,f.p),a=dot(w,u),b=dot(w,v),d=lg(w);if(Math.abs(b)>f.L*.7||Math.abs(a)>f.l/2+taille.l*1.1||m&&m.d<=d)continue;
   const s=a<0?-1:1,n={...taille,rot:f.rot,...(f.epi?{epi:f.epi}:{})};n.p=add(add(f.p,u,s>0?pas(f,n):-pas(n,f)),v,prise(n)[1]-prise(f)[1]);
   if(!x.places.some(g=>touche(coins(g),coins(n))))m={d,n};
  }
  if(m)return m.n;
  const mur=murProche(q,lu,taille.L*.8);
  if(mur){e={...taille,p:add(add(mur.face,mur.u,mur.t),mur.n,taille.L/2),rot:(angle(mur.n)+270)%360};return{...e,p:aimanter(e,autres,taille.l*.55).p}}
  e={...taille,p:q.slice(),rot:0};return{...e,p:aimanter(e,autres,.5).p};
 }
 /* Une rangée de a vers b : le long d'un mur s'il y en a un, sinon du côté où le plus de places comptent. Rend les places qui tiennent, sans numéro, et la ligne suivie. */
 function tracerRangee(a,b,x,contour,lu,rampes=[],dim=PLACE){
  if(lg(sub(b,a))<.5)return{places:[],ligne:null};let d=uni(sub(b,a)),cotes=[1,-1],ligne=[a,b];
  const mur=murProche(a,lu,1.2),k=mur?dot(d,mur.u):0;
  if(Math.abs(k)>.94){const u=mur.u,t=q=>add(mur.face,u,dot(sub(q,mur.face),u));ligne=[t(a),t(b)];cotes=[cro(uni(sub(ligne[1],ligne[0])),mur.n)>0?1:-1]}
  else{ // rester dans une direction du bâtiment
   const l=directions(contour).flatMap(w=>[0,1,2,3].map(i=>[Math.cos(w+i*Math.PI/2),Math.sin(w+i*Math.PI/2)])),u=l.reduce((s,v)=>dot(v,d)>dot(s,d)?v:s);if(dot(u,d)>.97)ligne=[a,add(a,u,dot(sub(b,a),u))];
  }
  const autres=formes(x,lu,rampes),essai=c=>{
   let l=rangee(ligne[0],ligne[1],c,dim);if(!l.length)return{l:[],n:0};
   const v=sub(aimanter(l[0],autres,.7).p,l[0].p);l=l.map(e=>({...e,p:add(e.p,v)}));
   const r=controler({...x,places:[...x.places,...l.map((e,i)=>({...e,id:'?'+i}))]},contour,lu,rampes,dim.allee),ok=l.filter((_,i)=>r.get('?'+i).ok);return{l:ok,n:ok.length-l.filter((_,i)=>r.get('?'+i).ok&&r.get('?'+i).sansAllee).length*.01};
  };
  const m=cotes.map(essai).reduce((s,e)=>e.n>s.n+1e-9?e:s);return{places:m.l,ligne};
 }
 /* Une rampe au point q, dans la direction du bâtiment où elle gêne le moins : dedans si elle y tient. */
 function poserRampe(q,taille,x,contour,lu,rampes=[]){
  const w=directions(contour)[0]||0,o=obstacles(x,lu,rampes);let m=null;
  for(let i=0;i<4;i++){
   const e={...taille,p:q.slice(),rot:((w*180/Math.PI+90*i)%360+360)%360},c=boite(coins(e)),note=c.p.filter(a=>dans(a,contour)).length*2-o.filter(b=>heurte(c,b)).length;if(!m||note>m.note)m={note,e};
  }
  return{...m.e,p:aimanter(m.e,formes(x,lu,rampes),.5).p};
 }

 /* ---------- remplir de places ---------- */
 const PASSAGE=1.2,CASE=.5,ESSAIS=6; // demi-largeur libre pour passer en voiture ; finesse de la recherche du chemin ; rangements menés jusqu'au bout
 /* Directions du bâtiment, à 90° près, de la plus présente à la moins présente. */
 function directions(contour){
  const l=[];contour.forEach((a,i)=>{const v=sub(contour[(i+1)%contour.length],a),w=((Math.atan2(v[1],v[0])%(Math.PI/2))+Math.PI/2)%(Math.PI/2),d=l.find(x=>Math.min(Math.abs(x.w-w),Math.PI/2-Math.abs(x.w-w))<.02);if(d)d.n+=lg(v);else l.push({w,n:lg(v)})});
  const t=l.reduce((s,x)=>s+x.n,0);return l.sort((a,b)=>b.n-a.n).filter((x,i)=>!i||x.n>t*.12).slice(0,3).map(x=>x.w);
 }
 /* Une zone vue dans une direction : quels morceaux d'une bande horizontale sont libres. */
 function vue(nets,durs,w){
  const t=p=>p.map(q=>tour(q,-w)),N=nets.map(t),bords=N.flatMap(p=>p.map((a,i)=>[a,p[(i+1)%p.length]])),D=durs.map(t),ys=N.flat().map(q=>q[1]),xs=N.flat().map(q=>q[0]);
  const interieur=q=>{let n=0;for(const p of N)if(dans(q,p))n+=aire(p)>0?1:-1;return n>0};
  /* Étendue en x d'une forme convexe dans la bande [b, h]. */
  function etendue(p,b,h){
   let m=1e9,M=-1e9;for(let i=0;i<p.length;i++){const a=p[i],c=p[(i+1)%p.length];if(Math.max(a[1],c[1])<=b||Math.min(a[1],c[1])>=h)continue;const x=y=>a[1]===c[1]?a[0]:a[0]+(c[0]-a[0])*(y-a[1])/(c[1]-a[1]);
    for(const v of a[1]===c[1]?[a[0],c[0]]:[x(Math.max(b,Math.min(h,a[1]))),x(Math.max(b,Math.min(h,c[1])))]){if(v<m)m=v;if(v>M)M=v}}
   return m<=M?[m,M]:null;
  }
  /* plus : autres formes, déjà dans cette vue. */
  function libres(y0,y1,plus=[]){
   const b=y0+ARRONDI,h=y1-ARRONDI,pris=[];for(const e of bords){const r=etendue(e,b,h);if(r)pris.push(r)}for(const p of D){const r=etendue(p,b,h);if(r)pris.push(r)}for(const p of plus){const r=etendue(p,b,h);if(r)pris.push(r)}
   pris.sort((a,c)=>a[0]-c[0]);const l=[];let g=null;
   for(const [m,M] of pris){if(g!==null&&m-g>1&&interieur([(g+m)/2,(b+h)/2]))l.push([g,m]);g=g===null?M:Math.max(g,M)}
   return l;
  }
  const niveaux=[...new Set([...N,...D].flat().map(q=>Math.round(q[1]*1e3)/1e3))];
  return{t,libres,niveaux,y0:Math.min(...ys),y1:Math.max(...ys),x0:Math.min(...xs),x1:Math.max(...xs),w};
 }
 /* Places de largeur l dans des morceaux libres. */
 const debuts=(morceaux,l)=>morceaux.flatMap(([a,b])=>Array.from({length:Math.max(0,Math.floor((b-a+ARRONDI)/l))},(_,i)=>a+i*l));
 const croiser=(A,B)=>{const l=[];for(const [a,b] of A)for(const [c,d] of B){const g=Math.max(a,c),h=Math.min(b,d);if(h-g>1)l.push([g,h])}return l};

 /* Des allées parallèles, bordées de places d'un ou des deux côtés : le meilleur empilement, d'un bord à l'autre de la zone. couloir : bande [x0, x1] gardée libre. */
 function empiler(V,dim,couloir){
  const {long:L,allee:A,large:l}=dim,bloc=couloir?[[[couloir[0],V.y0-1],[couloir[1],V.y0-1],[couloir[1],V.y1+1],[couloir[0],V.y1+1]]]:[],compte=new Map();
  const rang=(y0,y1)=>{const k=Math.round(y0*1e3)+'/'+Math.round(y1*1e3);if(!compte.has(k))compte.set(k,debuts(V.libres(y0,y1,bloc),l));return compte.get(k)};
  const ys=new Set();for(let y=V.y0;y<=V.y1;y+=.25)ys.add(Math.round(y*1e3)/1e3);for(const y of V.niveaux)for(const d of [0,L,A,-A,L+A,-L-A])ys.add(Math.round((y+d)*1e3)/1e3);
  const choix=[];
  for(const a of ys){
   if(a<V.y0-.01||a+A>V.y1+.01)continue;const bas=a-L>=V.y0-ARRONDI?rang(a-L,a+A):[],haut=a+A+L<=V.y1+ARRONDI?rang(a,a+A+L):[];
   if(bas.length)choix.push({b:a-L,h:a+A,n:bas.length,a,bas,haut:[]});if(haut.length)choix.push({b:a,h:a+A+L,n:haut.length,a,bas:[],haut});if(bas.length&&haut.length)choix.push({b:a-L,h:a+A+L,n:bas.length+haut.length,a,bas,haut});
  }
  choix.sort((x,y)=>x.h-y.h);const fait=[];// meilleur total en s'arrêtant à chaque hauteur
  for(let i=0;i<choix.length;i++){const c=choix[i];let g=0,d=i-1,j=-1;while(g<=d){const m=(g+d)>>1;if(choix[m].h<=c.b+ARRONDI){j=m;g=m+1}else d=m-1}
   const avec=c.n+(j<0?0:fait[j].n),sans=i?fait[i-1].n:0;fait.push(avec>sans?{n:avec,c,j}:{n:sans,suite:i-1})}
  const r=[];for(let i=choix.length-1;i>=0;){const f=fait[i];if(!f.c){i=f.suite;continue}r.push(f.c);i=f.j}
  // Une rangée par suite de places qui se touchent.
  const couper=(xs,y,s)=>{const l=[];for(const x of xs){const d=l.at(-1);if(d&&x-d.x.at(-1)<=dim.large+ARRONDI)d.x.push(x);else l.push({x:[x],y,s})}return l};
  return r.flatMap(c=>[...couper(c.bas,c.a-L,1),...couper(c.haut,c.a+A,-1)]);
 }
 /* D'une vue au plan du niveau. s : 1 si l'avant de la place regarde vers le haut de la vue. */
 const poser=(V,dim,{x:xs,y,s})=>xs.map(x=>({p:tour([x+dim.large/2,y+dim.long/2],V.w),rot:((V.w*180/Math.PI+(s>0?0:180))%360+360)%360,l:dim.large,L:dim.long}));
 /* Ajouter une rangée sans couper le chemin d'une place déjà rangée, au besoin sans ses bouts. null si c'est impossible. */
 function ajouter(places,plus,atteindre){
  for(const lot of [plus,plus.slice(1),plus.slice(0,-1),plus.slice(1,-1)]){
   if(!lot.length)continue;const l=atteindre([...places,...lot]);if(l.length>places.length&&places.every(e=>l.includes(e)))return l;
  }
  return null;
 }
 /* Où une voiture peut passer, sur une grille : base ferme les murs et les obstacles, puis atteindre rend les places que l'on rejoint depuis les entrées.
  * Sans entrée, ce sont celles de la plus grande circulation. */
 function chemins(nets,durs,entrees,allee){
  const pts=nets.flat(),x0=Math.min(...pts.map(q=>q[0])),y0=Math.min(...pts.map(q=>q[1])),nx=Math.ceil((Math.max(...pts.map(q=>q[0]))-x0)/CASE),ny=Math.ceil((Math.max(...pts.map(q=>q[1]))-y0)/CASE),base=new Uint8Array(nx*ny);
  const centre=(i,j)=>[x0+(i+.5)*CASE,y0+(j+.5)*CASE],borne=(v,n)=>Math.max(0,Math.min(n-1,v));
  /* Fermer les cases à moins de PASSAGE d'un contour, et dedans s'il est plein. */
  function fermer(g,p,plein){
   const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),e=PASSAGE,e2=e*e,n=p.length,tours=plein?n:n-1,i1=borne(Math.floor((Math.max(...xs)+e-x0)/CASE),nx),j1=borne(Math.floor((Math.max(...ys)+e-y0)/CASE),ny);
   for(let i=borne(Math.floor((Math.min(...xs)-e-x0)/CASE),nx);i<=i1;i++)for(let j=borne(Math.floor((Math.min(...ys)-e-y0)/CASE),ny);j<=j1;j++){
    if(g[j*nx+i])continue;const x=x0+(i+.5)*CASE,y=y0+(j+.5)*CASE;let pris=false;
    for(let k=0;k<tours&&!pris;k++){
     const a=p[k],b=p[(k+1)%n],ux=b[0]-a[0],uy=b[1]-a[1],vx=x-a[0],vy=y-a[1],t=Math.max(0,Math.min(1,(vx*ux+vy*uy)/(ux*ux+uy*uy||1))),dx=vx-ux*t,dy=vy-uy*t;pris=dx*dx+dy*dy<e2;
    }
    if(pris||plein&&dans([x,y],p))g[j*nx+i]=1;
   }
  }
  for(const p of nets)p.forEach((a,i)=>fermer(base,[a,p[(i+1)%p.length]],false));for(const p of durs)fermer(base,p,true);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(!base[j*nx+i]){const q=centre(i,j);let n=0;for(const p of nets)if(dans(q,p))n+=aire(p)>0?1:-1;if(n<=0)base[j*nx+i]=1}
  function atteindre(places){
   if(!places.length)return places;const g=base.slice(),zone=new Int32Array(nx*ny),pile=new Int32Array(nx*ny);for(const e of places)fermer(g,coins(e),true);let z=0;
   for(let k=0;k<g.length;k++){
    if(g[k]||zone[k])continue;z++;let n=0;pile[n++]=k;zone[k]=z;const aller=d=>{if(!g[d]&&!zone[d]){zone[d]=z;pile[n++]=d}};
    while(n){const c=pile[--n],i=c%nx;if(i)aller(c-1);if(i<nx-1)aller(c+1);if(c>=nx)aller(c-nx);if(c+nx<g.length)aller(c+nx)}
   }
   /* La circulation la plus proche d'un point. */
   const pres=(q,portee)=>{
    let m=0,d=portee*portee;const r=Math.ceil(portee/CASE),ci=Math.floor((q[0]-x0)/CASE),cj=Math.floor((q[1]-y0)/CASE);
    for(let i=Math.max(0,ci-r);i<=Math.min(nx-1,ci+r);i++)for(let j=Math.max(0,cj-r);j<=Math.min(ny-1,cj+r);j++){const w=zone[j*nx+i];if(!w)continue;const x=x0+(i+.5)*CASE-q[0],y=y0+(j+.5)*CASE-q[1],e=x*x+y*y;if(e<d){d=e;m=w}}
    return m;
   };
   const zs=places.map(e=>pres(add(e.p,[-Math.sin(rad(e)),Math.cos(rad(e))],e.L/2+allee/2),1)),sures=new Set(entrees.map(q=>pres(q,2)).filter(Boolean));
   if(!sures.size){const n=new Map();for(const k of zs)if(k)n.set(k,(n.get(k)||0)+1);const m=[...n].sort((a,b)=>b[1]-a[1])[0];if(m)sures.add(m[0])}
   return places.filter((_,i)=>sures.has(zs[i]));
  }
  return atteindre;
 }
 /* Ajouter les rangées qui tiennent encore, la plus longue d'abord, sans gêner les places déjà rangées ni couper leur chemin. reserve : bandes à garder libres. */
 function completer(vues,dim,places,atteindre,reserve=[]){
  const {long:L,allee:A,large:l}=dim,refus=new Set();let r=places;
  for(let tours=0;tours<16;tours++){
   const corps=r.map(coins),allees=[...r.map(e=>devant(e,A)),...reserve],choix=[];
   vues.forEach((V,k)=>{
    const c=corps.map(V.t),tout=[...c,...allees.map(V.t)],ys=new Set();for(let y=V.y0;y<=V.y1;y+=.5)ys.add(y);for(const y of V.niveaux){ys.add(y);ys.add(y-L);ys.add(y-L-A);ys.add(y+A)}for(const p of c)for(const q of [p[0],p[2]]){ys.add(q[1]);ys.add(q[1]-L)}
    for(const y of ys){
     if(y<V.y0-ARRONDI||y+L>V.y1+ARRONDI)continue;const libre=V.libres(y,y+L,tout);if(!libre.some(([a,b])=>b-a>=l-ARRONDI))continue;
     for(const s of [1,-1]){
      const [f0,f1]=s>0?[y+L,y+L+A]:[y-A,y],cle=k+'/'+s+'/'+Math.round(y*100);if(refus.has(cle)||f0<V.y0-ARRONDI||f1>V.y1+ARRONDI)continue;
      const x=debuts(croiser(libre,V.libres(f0,f1,c)),l);if(!x.length)continue;
      // À nombre égal, une rangée adossée à un mur ou à d'autres places laisse plus de place au reste.
      const dos=V.libres(...(s>0?[y-.3,y]:[y+L,y+L+.3]),c),adosse=x.filter(v=>!dos.some(([a,b])=>a<v+l/2&&b>v+l/2)).length;choix.push({V,x,y,s,cle,note:x.length+adosse/x.length*.9});
     }
    }
   });
   let mieux=null;
   for(const m of choix.sort((a,b)=>b.note-a.note).slice(0,10)){mieux=ajouter(r,poser(m.V,dim,m),atteindre);if(mieux)break;refus.add(m.cle)}
   if(!mieux)break;r=mieux;
  }
  return r;
 }
 /* Ce qu'il faut garder libre en plus des obstacles : le bas ou le haut des rampes, l'entrée des portes. Rend aussi les points d'arrivée des voitures. */
 function abords(x,lu,{propres=[],dessous=[]},allee){
  const libres=[],entrees=[],bout=(e,s)=>{const w=rad(e),v=[-Math.sin(w)*s,Math.cos(w)*s],u=[Math.cos(w),Math.sin(w)],m=add(e.p,v,e.L/2);libres.push([add(m,u,-e.l/2),add(m,u,e.l/2),add(add(m,u,e.l/2),v,allee),add(add(m,u,-e.l/2),v,allee)]);return add(m,v,allee/2)};
  for(const e of propres)entrees.push(bout(e,-1));for(const e of dessous)bout(e,1); // on arrive par le bas d'une rampe qui part d'ici, et par le haut de celle qui vient d'en dessous
  for(const o of x.ouvertures){
   if(o.type!=='porte'&&o.type!=='parking'&&o.type!=='coulissante')continue;const m=lu.murs.find(w=>w.id===o.mur);if(!m)continue;
   const u=sens(m),n=[-u[1],u[0]],q=add(m.a,u,o.d),p=o.type==='parking'?allee:1.2;
   for(const s of m.id[0]==='f'?[1]:[1,-1]){const a=add(q,u,-o.l/2),b=add(q,u,o.l/2);libres.push([a,b,add(b,n,p*s),add(a,n,p*s)]);if(o.type==='parking')entrees.push(add(q,n,EPAIS[m.type]/2+allee/2))}
  }
  return{libres,entrees};
 }
 /* Remplir un niveau. Rend les places, sans numéro. Plusieurs sens sont essayés ; celui qui donne le plus de places est gardé.
  * rampes : {propres, dessous}. fixes : places à ne pas toucher, comme les places PMR. */
 function remplir(x,contour,lu,rampes={},dim=PLACE,fixes=[]){
  const vide={...x,places:fixes},toutes=[...(rampes.propres||[]),...(rampes.dessous||[])],{libres,entrees}=abords(x,lu,rampes,dim.allee),r=[];
  const durs=[...obstacles(vide,lu,toutes).filter(o=>!o.mur).map(o=>o.p),...libres,...fixes.map(coins),...fixes.map(e=>devant(e,dim.allee))],bloque=[...obstacles(vide,lu,toutes).filter(o=>!o.mur).map(o=>o.p),...fixes.map(coins)];
  for(const p of lu.pieces){
   if(!estParking(p.t)||p.s<dim.large*dim.long)continue;
   const vues=directions(contour).flatMap(w=>[w,w+Math.PI/2]).map(w=>vue(p.net,durs,w)),ici=entrees.filter(q=>pieceEn(lu,q)===p),atteindre=chemins(p.net,bloque,ici,dim.allee),essais=[],A=dim.allee;
   vues.forEach((V,k)=>{
    const paire=vues.filter((_,i)=>i>>1===k>>1),essayer=c=>{
     const reserve=c?[[[c[0],V.y0],[c[1],V.y0],[c[1],V.y1],[c[0],V.y1]].map(q=>tour(q,V.w))]:[];let l=[];
     for(const g of empiler(V,dim,c).sort((a,b)=>b.x.length-a.x.length))l=ajouter(l,poser(V,dim,g),atteindre)||l;essais.push({paire,l,reserve});
    };
    essayer(null);if(V.x1-V.x0<=2*A)return;
    // Une bande libre en travers relie les allées entre elles : à un bout, au milieu, ou en face d'une entrée.
    const xs=[V.x0,V.x1-A,(V.x0+V.x1-A)/2,V.x0+dim.long,V.x1-A-dim.long,...ici.map(q=>tour(q,-V.w)[0]-A/2)];
    for(const c of new Set(xs.map(v=>Math.round(Math.max(V.x0,Math.min(V.x1-A,v))*100)/100)))essayer([c,c+A]);
   });
   let bon=[];
   for(const e of [...vues.filter((_,i)=>i%2===0).map((_,i)=>({paire:vues.slice(2*i,2*i+2),l:[],reserve:[]})),...essais.sort((a,b)=>b.l.length-a.l.length).slice(0,ESSAIS)]){const l=completer(e.paire,dim,e.l,atteindre,e.reserve);if(l.length>bon.length)bon=l}
   r.push(...bon);
  }
  // Dernière vérification, avec les règles du comptage : une place qui ne compterait pas n'est jamais proposée.
  const essai={...x,places:[...fixes,...r].map((e,i)=>({...e,id:'e'+i}))},c=controler(essai,contour,lu,toutes,dim.allee);
  return r.filter((_,i)=>c.get('e'+(fixes.length+i)).ok);
 }

 const api={PMR,RAMPE,POTEAU,PORTE,GRILLE,PART_PMR,DEBOUT,estParking,estCommun,parking,coins,longueurRampe,touche,devant,controler,mesurer,pieceEn,extraire,nommer,enSousSol,enParking,grillager,placerPorte,pansLibres,rangee,pencher,rangees,redimensionner,retailler,changerPlace,decalage,aLaTaille,tournerLot,formes,aimanter,poserPlace,tracerRangee,poserRampe,directions,remplir};
 if(node)module.exports=api;
 else root.PlanParking=api;
})(typeof window==='undefined'?globalThis:window);
