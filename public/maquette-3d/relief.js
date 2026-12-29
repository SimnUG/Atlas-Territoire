/* Le relief (road book 8) : altitude du sol, pente, terrassement, rez-de-jardin, parkings et voies d'accès. Que des calculs, rien à l'écran.
 * Le dessin, les fiches, la coupe et le bilan lisent tous ces mêmes calculs. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {sub,add,lg,uni,aire,centre,dans,mil,dot,cro,angle}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./calculs'):root.MaquetteCalculs,V=node?require('./separer'):root.MaquetteSeparer,VO=node?require('./voies'):root.MaquetteVoies,CO=node?require('./couches'):root.MaquetteCouches;
 const borne=(x,a,b)=>Math.max(a,Math.min(b,x)),rond=z=>Math.round(z*20)/20,dessus=z=>Math.ceil(z*20-1e-6)/20,dessous=z=>Math.floor(z*20+1e-6)/20; // aux 5 cm

 /* ---------- les altitudes relevées ---------- */
 /* Une altitude par caractère, en centimètres au-dessus de la plus basse : quelques dizaines de kilo-octets par terrain. */
 const DEBUT=0x100,RIEN='#';
 function serrer(z){const l=z.filter(v=>v!==null),b=l.length?Math.min(...l):0;return{b,z:z.map(v=>v===null?RIEN:String.fromCharCode(DEBUT+Math.round((v-b)*100))).join('')}}
 const ouvrir=({b,z})=>Array.from(z,c=>c===RIEN?null:Math.round(b*100+c.charCodeAt(0)-DEBUT)/100);
 /* Réponse de /api/maquette-3d/relief → altitudes dans le plan de la maquette, sous leur forme enregistrée.
  * terrain : le rectangle demandé, en mètres. */
 function preparer(d,plan,terrain){
  const grille=g=>{const [x0,y0]=plan([g.ouest,g.sud]),[x1,y1]=plan([g.ouest+(g.nx-1)*g.dx,g.sud+(g.ny-1)*g.dy]);
   return{x0,y0,px:(x1-x0)/(g.nx-1),py:(y1-y0)/(g.ny-1),nx:g.nx,ny:g.ny,...serrer(g.z)}};
  return{grilles:[grille(d.fine),grille(d.large)],terrain,ecart:d.ecart,espace:!!d.espace};
 }
 const correcte=g=>g&&[g.x0,g.y0,g.px,g.py,g.b].every(Number.isFinite)&&g.px>0&&g.py>0&&g.nx>1&&g.ny>1&&typeof g.z==='string'&&g.z.length===g.nx*g.ny;

 /* ---------- altitude du sol ---------- */
 const cub=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))); // passe exactement par les altitudes relevées
 const RACCORD=5; // mètres sur lesquels la trame fine rejoint la trame large
 function surface({x0,y0,px,py,nx,ny,z:brut}){
  // Là où l'IGN n'a rien, le calcul s'appuie sur le dernier point connu de la ligne, mais rien n'y est dessiné ni affiché : voir connu().
  const z=brut.slice(),trous=brut.includes(null);
  if(trous){const l=brut.filter(v=>v!==null),bas=l.length?Math.min(...l):0;for(let k=0;k<z.length;k++)z[k]??=k%nx?z[k-1]:bas}
  const val=(i,j)=>z[(j<0?0:j>=ny?ny-1:j)*nx+(i<0?0:i>=nx?nx-1:i)],x1=x0+(nx-1)*px,y1=y0+(ny-1)*py;
  const place=(x,y)=>{const u=(borne(x,x0,x1)-x0)/px,v=(borne(y,y0,y1)-y0)/py,i=Math.min(nx-2,Math.floor(u)),j=Math.min(ny-2,Math.floor(v));return[i,j,u-i,v-j]};
  function alt(x,y){
   const [i,j,s,t]=place(x,y),l=k=>cub(val(i-1,j+k),val(i,j+k),val(i+1,j+k),val(i+2,j+k),s);
   return cub(l(-1),l(0),l(1),l(2),t);
  }
  const dehors=(x,y)=>x<x0-.01||x>x1+.01||y<y0-.01||y>y1+.01; // au-delà des points relevés, rien n'est connu
  const connu=(x,y)=>{if(dehors(x,y))return false;if(!trous)return true;const [i,j]=place(x,y);return[0,1].every(a=>[0,1].every(b=>brut[(j+b)*nx+i+a]!==null))};
  return{alt,connu,cadre:[x0,y0,x1,y1],mini:Math.min(...z)};
 }
 /* Le sol d'un terrain : la trame fine au milieu, la trame large autour. null si l'enregistrement est illisible. */
 function sol(r){
  if(!r?.grilles?.length||!r.grilles.every(g=>Array.isArray(g.z)||correcte(g)))return null;
  const l=r.grilles.map(g=>surface(Array.isArray(g.z)?g:{...g,z:ouvrir(g)})),fin=l[0],loin=l.at(-1),[a,b,c,d]=fin.cadre;
  const part=(x,y)=>l.length<2?1:borne(Math.min(x-a,c-x,y-b,d-y)/RACCORD,0,1);
  const alt=([x,y])=>{const k=part(x,y);return k===1?fin.alt(x,y):k===0?loin.alt(x,y):k*fin.alt(x,y)+(1-k)*loin.alt(x,y)};
  const connu=([x,y])=>{const k=part(x,y);return(!k||fin.connu(x,y))&&(k===1||loin.connu(x,y))};
  /* Le plan z = 0 de la scène : une altitude ronde, au milieu du terrain d'origine. Elle ne bouge plus, même si le terrain change. */
  return{alt,connu,cadre:loin.cadre,fin:fin.cadre,mini:Math.min(...l.map(s=>s.mini)),REF:Math.round(alt([0,0])),terrain:r.terrain||null,ecart:r.ecart,espace:r.espace};
 }
 /* Vrai si une altitude manque sous un des contours. */
 const manque=(s,contours)=>contours.some(p=>p.some(a=>!s.connu(a))||points(p,2).some(a=>!s.connu(a)));

 /* ---------- outils ---------- */
 const PAS=.5;
 /* Points au milieu de carrés réguliers, à l'intérieur d'un contour. */
 function points(p,pas=PAS){
  const x=p.map(a=>a[0]),y=p.map(a=>a[1]),r=[],x1=Math.max(...x),y1=Math.max(...y),x0=Math.min(...x);
  for(let j=Math.min(...y)+pas/2;j<y1;j+=pas)for(let i=x0+pas/2;i<x1;i+=pas)if(dans([i,j],p))r.push([i,j]);
  return r;
 }
 /* Plan incliné le plus proche des points : z = z0 + a·(x−cx) + b·(y−cy). */
 function incline(l){
  const n=l.length||1,m=k=>l.reduce((s,q)=>s+q[k],0)/n,cx=m(0),cy=m(1),z0=m(2);let xx=0,xy=0,yy=0,xz=0,yz=0;
  for(const [x,y,z] of l){const u=x-cx,v=y-cy,w=z-z0;xx+=u*u;xy+=u*v;yy+=v*v;xz+=u*w;yz+=v*w}
  const d=xx*yy-xy*xy||1;return{a:(xz*yy-yz*xy)/d,b:(yz*xx-xz*xy)/d};
 }
 const COTES=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'],vers=(x,y)=>COTES[Math.round(((Math.atan2(x,y)*180/Math.PI+360)%360)/45)%8];
 /* Point le plus proche sur un contour. */
 function bord(p,q){let m=null;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=borne(((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1),x=a[0]+dx*t,y=a[1]+dy*t,l=Math.hypot(q[0]-x,q[1]-y);if(!m||l<m.d)m={d:l,p:[x,y]}}return m}
 const boite=(p,m=0)=>{const x=p.map(a=>a[0]),y=p.map(a=>a[1]);return[Math.min(...x)-m,Math.min(...y)-m,Math.max(...x)+m,Math.max(...y)+m]};
 const memoire=(max=60)=>{const m=new Map();return(cle,faire)=>{if(!m.has(cle)){if(m.size>max)m.clear();m.set(cle,faire())}return m.get(cle)}};

 /* Ce que la maquette demande à l'IGN, en mètres : le rectangle du terrain, et celui qui va jusqu'au bout des bâtiments voisins affichés. */
 const AUTOUR=45;
 function cadres(contours,voisins){
  const terrain=boite(contours.flat()),v=voisins.flatMap(x=>x.ps.flatMap(p=>p[0])),t=boite(contours.flat(),AUTOUR),w=v.length?boite(v,3):t;
  return{terrain,tout:[Math.min(t[0],w[0]),Math.min(t[1],w[1]),Math.max(t[2],w[2]),Math.max(t[3],w[3])]};
 }

 const REGLE={h:2.5,long:10},LIMITES={h:[1,4],long:[1,200],hj:[2,6],alt:[-20,500]}; // quand un niveau s'appelle « RDJ », et ce que l'enregistrement accepte
 const TALUS=1.5,RAIDE=15; // 3 m de large pour 2 m de haut ; pente d'accès au-delà de laquelle Atlas prévient, en %

 /* ---------- le relief d'un projet ---------- */
 /* dessin : rend le dessin en cours ; autour : rend le sol, ou null ; places : les places d'un parking. */
 function creer({dessin,autour,places=C.places}){
  let garder=memoire(900),garderPts=memoire(40),servi=null,fige=null; // fige : ce qui a déjà été lu, le temps d'une image
  const S=()=>dessin(),objets=k=>S().objs.filter(o=>o.kind===k);
  /* Le sol en cours. Quand il change, rien de ce qui a été calculé avant ne reste. */
  const lesol=()=>{const s=autour();if(s!==servi){servi=s;garder=memoire(900);garderPts=memoire(40)}return s};
  /* Le relief est montré si la maquette le demande, et si toutes les altitudes sont là. */
  const complet=()=>{const s=lesol();if(!fige||fige.s!==s)return couvert(s);return fige.complet??=couvert(s)};
  const couvert=s=>!!s&&garder('complet'+JSON.stringify(objets('terrain').map(o=>o.pts)),()=>!manque(s,objets('terrain').map(o=>o.pts)));
  const actif=()=>!!S().relief&&complet();
  const alt=a=>lesol().alt(a),REF=()=>lesol().REF,hauteur=a=>actif()?alt(a)-REF():0;
  const semis=p=>garderPts(JSON.stringify(p),()=>points(p).map(q=>[...q,alt(q)]));
  /* Volumes à enlever et à ajouter pour amener le sol à fond(q), en m³. Le compte de carrés est ramené à la vraie surface. */
  function terrasser(p,fond,compter=()=>true){
   const l=semis(p),k=l.length?Math.abs(aire(p))/l.length:0;let d=0,r=0;
   for(const q of l){const e=q[2]-fond(q);if(!compter(q))continue;if(e>0)d+=e;else r-=e}
   return{deblai:d*k,remblai:r*k};
  }

  /* ---------- un terrain ---------- */
  const terrain=p=>garder('t'+JSON.stringify(p),()=>{
   const l=semis(p),z=p.map(alt).concat(l.map(q=>q[2])),f=incline(l);
   // Surface le long de la pente, pour information : la surface du cadastre se mesure à plat.
   let s=0;for(const [x,y] of l){const u=(alt([x+.25,y])-alt([x-.25,y]))/.5,v=(alt([x,y+.25])-alt([x,y-.25]))/.5;s+=Math.sqrt(1+u*u+v*v)}
   return{haut:Math.max(...z),bas:Math.min(...z),pente:Math.hypot(f.a,f.b)*100,descend:vers(-f.a,-f.b),dir:uni([-f.a,-f.b]),reelle:l.length?s/l.length*aire(p):aire(p)};
  });
  const plusGrand=()=>objets('terrain').reduce((a,b)=>!a||aire(b.pts)>aire(a.pts)?b:a,null);

  /* ---------- un bâtiment ---------- */
  const regle=()=>({...REGLE,...S().rdj});
  /* Le sol le long de chaque façade, tous les 50 cm au plus. */
  const pourtour=p=>p.map((a,i)=>{const b=p[(i+1)%p.length],L=lg(sub(b,a)),n=Math.max(2,Math.ceil(L/PAS));return{L,a,b,z:Array.from({length:n+1},(_,k)=>alt(add(a,sub(b,a),k/n)))}});
  /* Ce qui dépasse du sol pour un niveau posé à l'altitude bas, haut de h. */
  /* Le mur commun avec une autre partie du même bâtiment, c.commun, n'est ni dégagé ni enterré : il ne compte pas. */
  function degage(tour,bas,h,seuil){
   let long=0,min=h,max=0;const cotes=tour.map(c=>{
    const e=c.z.map(z=>borne(bas+h-z,0,h)),n=e.length-1,colle=k=>!!c.commun?.some(([a,b])=>c.L*k/n>a-.02&&c.L*k/n<b+.02),vus=c.commun?e.filter((_,k)=>!colle(k)):e;let l=0;
    for(let k=0;k<n;k++)if((e[k]+e[k+1])/2>=seuil-.005&&!colle(k+.5))l+=c.L/n;
    min=Math.min(min,...vus);max=Math.max(max,...vus);long+=l;return{e,long:l};
   });
   return{long,min,max,cotes};
  }
  /* Où se pose un bâtiment, ce qui en dépasse, son niveau bas et sa terre. fond : le plancher du niveau le plus bas, sous-sols compris. */
  /* pose0 : le contour du niveau posé au sol, qui peut avoir le sien (road book 9). */
  function batiment(o){
   const g=V.groupe(o),pose0=C.auSol(o),r=regle(),sous=C.sousSols(o).length*C.hautSous(o),colles=V.voisines(o).filter(v=>!v.o.z0).map(v=>C.auSol(v.o)),gele=!g&&o.coupe&&o.coupe.cle===cleCoupe(o)?o.coupe:null;return garder('b'+JSON.stringify([...(colles.length||gele?[colles,gele]:[]),...(g?[C.auSol(g)]:[]),pose0,o.n,o.h1,o.h,o.hj,C.cleToit(o),o.pente,o.alt,o.sansRdj,o.z0,sous,r]),()=>{
    const tour=pourtour(pose0).map(c=>{const l=colles.flatMap(p=>V.contre(c.a,c.b,p));return l.length?{...c,commun:l}:c}),z=tour.flatMap(c=>c.z),haut=Math.max(...z),bas=Math.min(...z),tout=g&&batiment(g),auto=tout?tout.auto:dessus(haut),rdc=o.alt??auto,hj=o.hj??o.h;
    const ok=(d,h)=>d.long>=r.long-.01&&d.min<h/2; // assez dégagé d'un côté, enterré au moins à moitié d'un autre
    const duTout=(d,k)=>tout?{...d,long:tout[k].long,min:tout[k].min,max:tout[k].max}:d,sousLui=duTout(degage(tour,rdc-hj,hj,r.h),'dessous'),premier=duTout(degage(tour,rdc,o.h1,r.h),'premier'),pose=!o.z0; // « Le même bâtiment » : le RDJ se décide sur l'ensemble des façades
    const possible=pose&&(gele?gele.ajoute:ok(sousLui,hj)),ajoute=possible&&!o.sansRdj,enterre=pose&&(gele?gele.lui||gele.sousSol:premier.min<o.h1/2),lui=enterre&&(gele?gele.lui:ok(premier,o.h1));
    const plancher=ajoute?rdc-hj:rdc,fond=plancher-sous,sommet=rdc+o.z0+C.hautTout(o),l=semis(pose0);
    return{tour,haut,bas,auto,milieu:l.reduce((a,q)=>a+q[2],0)/(l.length||1),rdc,hj,dessous:sousLui,premier,possible,ajoute,lui,sousSol:enterre&&!lui,plancher,fond,sommet,
     depuisHaut:sommet-haut,depuisBas:sommet-bas,vide:pose?Math.max(0,fond-bas):0,...(pose?terrasser(pose0,()=>fond):{deblai:0,remblai:0})};
   });
  }
  /* À la coupe, rien ne bouge : chaque partie garde le RDJ et les noms de niveaux du bâtiment d'origine, o.coupe, tant que sa place, son altitude et ses hauteurs ne changent pas. */
  const cleCoupe=o=>JSON.stringify([C.auSol(o).map(p=>p.map(x=>Math.round(x*100))),o.alt??null,o.z0,o.h1,o.hj??o.h,regle()]);
  /* L'altitude du rez-de-chaussée d'un bâtiment, sans rien calculer d'autre. 0 en terrain plat. */
  const base=o=>{if(!actif())return 0;if(o.alt!==undefined)return o.alt;const {pts}=V.unite(o);return garder('a'+JSON.stringify(pts),()=>dessus(Math.max(...pourtour(pts).flatMap(c=>c.z))))};
  /* Ce que dit une hauteur dégagée : façade dégagée, en partie enterrée ou enterrée. */
  const teinte=e=>e>=regle().h-.005?'degage':e>.15?'partie':'enterre';
  /* Noms des niveaux du bâtiment, du bas vers le haut, sans le RDJ ajouté dessous. null : les noms habituels. */
  const noms=o=>{if(o.z0||!actif())return null;const b=batiment(o);return b.lui||b.sousSol?[b.lui?'RDJ':'Sous-sol','RDC']:null};
  /* Nom d'un niveau par son numéro : 0 et plus pour les étages, C.RDJ pour le RDJ ajouté, -1 et moins pour les sous-sols. */
  function nomNiveau(o,i){
   const n=noms(o);if(i===C.RDJ)return'RDJ';
   if(i<0){const l=C.sousSols(o);return n?.[0]==='Sous-sol'&&l.length===1?'Sous-sol −1':l[-1-i].nom} // deux niveaux ne portent pas le même nom
   return n&&i<o.n?n[i]??'R+'+(i-1):C.etages(o)[i].nom;
  }
  /* Le RDJ ajouté sous le rez-de-chaussée, ou null. */
  const touche=o=>o.kind==='bat'&&!o.z0&&actif(),rdj=o=>{if(!touche(o))return null;const b=batiment(o);return b.ajoute?{h:b.hj,compte:!!o.rdjCompte}:null};
  /* Ce que les plans 2D ont à savoir de la pente sous un bâtiment. sol(q) : hauteur du vrai sol, ou du parking qui l'a remplacé, vue du rez-de-chaussée. null en terrain plat ou en hauteur. */
  const pente=o=>{if(!touche(o))return null;let k=null;return{rdj:rdj(o),sol:q=>figer(()=>(fini(q)??alt(q))-batiment(o).rdc,k??=fige||lire())}};
  /* La terre devant un niveau, façade par façade, tous les 50 cm au plus : e, hauteur de mur dégagée. null si le niveau n'a rien à voir avec le sol. */
  const devant=(o,i)=>{if(!touche(o)||i<=-1||i>=o.n)return null;const b=batiment(o),h=i===C.RDJ?b.hj:i?o.h:o.h1;return{h,tour:b.tour,cotes:(i===C.RDJ?b.dessous:i?degage(b.tour,b.rdc+o.h1+(i-1)*o.h,h,regle().h):b.premier).cotes}};
  /* Une ouverture est enterrée quand la terre monte devant elle, au-dessus de son bas. k : côté du bâtiment ; d, l : place et largeur le long du côté ; bas : hauteur au-dessus du plancher. */
  const JOUR=.15;
  function enterree(o,i,k,d,l,bas){
   if(!touche(o)||i<=-1)return false;const b=batiment(o),z=(i===C.RDJ?b.rdc-b.hj:i?b.rdc+o.h1+(i-1)*o.h:b.rdc)+bas+JOUR,c=b.tour[k],u=uni(sub(c.b,c.a));
   return[-.5,-.25,0,.25,.5].some(s=>alt(add(c.a,u,borne(d+l*s,0,c.L)))>z);
  }

  /* ---------- parkings et voies d'accès ---------- */
  /* Un parking est toujours plat, au milieu de la pente tant que son altitude n'est pas choisie. */
  const niveau=o=>garder('n'+JSON.stringify(o.pts),()=>{const z=pourtour(o.pts).flatMap(c=>c.z),l=semis(o.pts);return{haut:dessus(Math.max(...z)),bas:dessous(Math.min(...z)),milieu:rond(l.reduce((a,q)=>a+q[2],0)/(l.length||1))}});
  const altParking=o=>o.alt??niveau(o).milieu;
  /* Ce qui change la forme de la terre autour d'un parking. Un volume posé en hauteur ne touche pas le sol. */
  const poses=()=>objets('bat').filter(o=>!o.z0);
  const emprise=x=>x.kind==='bat'?C.auSol(x):x.pts;
  /* L'ordre des couches, du dessous vers le dessus. Un espace vert, ou une voie sans parking, suit le vrai sol : posé au-dessus d'un ouvrage, il le lui rend. */
  const couches=()=>fige?fige.couches??=CO.ordre(S()):CO.ordre(S());
  const posesDessus=()=>{const l=couches(),i=l.findIndex(o=>o.kind!=='vert');return i<0?[]:l.slice(i).filter(o=>o.kind==='vert').map(o=>[o.id,o.pts])};
  const lire=()=>({s:lesol(),cle:JSON.stringify([CO.ordre(S()).filter(o=>o.kind!=='vert').map(o=>o.id),posesDessus(),objets('terrain').map(o=>o.pts),poses().map(C.auSol),objets('parking').map(o=>[o.id,o.pts,o.alt,o.mur,o.range,o.envers]),objets('voirie').map(o=>[o.id,o.pts,o.mur,o.milieu]),S().places])});
  /* Le temps d'une image ou d'un calcul, rien ne bouge : l'entourage n'est lu qu'une fois. */
  const entourage=()=>(fige??lire()).cle,figer=(f,lu=fige)=>{const avant=fige;fige=lu??lire();try{return f()}finally{fige=avant}};
  /* De l'altitude P, à plat devant l'entrée e, jusqu'au vrai sol au bout le plus loin. s0 et s1 : les deux bouts ; le_long(a) : où est un point entre eux ; en(s) : l'inverse. */
  function rampe(P,e,s0,s1,le_long,en){
   e=borne(e,s0,s1);const bas=s1-e<e-s0,f=bas?s0:s1,depart=borne(e+(bas?-2.5:2.5),s0,s1),L=Math.abs(f-depart),zf=alt(en(f)),plat=L<1;
   return{pente:plat?0:Math.abs(P-zf)/L*100,L,z:a=>{const t=plat?0:borne((le_long(a)-depart)/(f-depart),0,1);return P+(zf-P)*t}};
  }
  /* Voie qui touche un parking : à son niveau devant l'allée, puis en rampe droite jusqu'au vrai sol. null si elle n'en touche aucun.
   * Rien à voir avec les rampes des sous-sols, dans rampes.js. */
  const raccord=o=>garder('r'+JSON.stringify([o.pts,o.milieu])+entourage(),()=>{
   let k=null;for(const p of objets('parking')){const d=Math.min(...o.pts.map(a=>bord(p.pts,a).d),...p.pts.map(a=>bord(o.pts,a).d));if(d<.6&&(!k||d<k.d))k={d,p}}
   if(!k)return null;if(o.milieu){ // la pente se calcule le long de la voie, virages compris
    const m=o.milieu,ou=VO.reperer(m,o.largeur),s1=VO.longueur(m),c=centre(k.p.pts),t=ou(c),ax=uni(sub(m[t.i+1],m[t.i])),place=places(k.p).cases[0];let e=t.s;
    if(place){const [,b,h,d]=place,v=uni(sub(h,b));if(Math.abs(dot(uni(sub(h,d)),ax))<.5)e=ou(add(mil(h,d),v,2.5)).s}
    return{P:altParking(k.p),...rampe(altParking(k.p),e,0,s1,q=>ou(q).s,s=>VO.au(m,s))};
   }
   const P=altParking(k.p),w=angle(o.pts),ax=[Math.cos(w),Math.sin(w)],n=[-ax[1],ax[0]],s=o.pts.map(a=>dot(a,ax)),s0=Math.min(...s),s1=Math.max(...s),c=centre(o.pts),en=v=>add(add([0,0],ax,v),n,dot(c,n));
   const place=places(k.p).cases[0];let e=dot(centre(k.p.pts),ax);
   if(place){const [,b,h,d]=place,v=uni(sub(h,b)),u=uni(sub(h,d));if(Math.abs(dot(u,ax))<.5)e=dot(add(mil(h,d),v,2.5),ax)}
   return{P,...rampe(P,e,s0,s1,a=>dot(a,ax),en)};
  });
  /* Surface finie d'un parking ou d'une voie raccordée, en altitude. null pour les autres objets. */
  const finie=o=>{if(!fige)return dalle(o);const m=fige.dalles??=new Map();if(!m.has(o))m.set(o,dalle(o));return m.get(o)};
  const dalle=o=>{if(o.kind==='parking'){const z=altParking(o);return()=>z}return o.kind==='voirie'?raccord(o)?.z||null:null};
  /* Là où deux objets se recouvrent, la terre n'est comptée qu'une fois : au bâtiment, puis à la couche du dessus. */
  const place=o=>o.kind==='bat'?Infinity:couches().findIndex(x=>x.id===o.id),avant=(a,b)=>{const x=place(a),y=place(b);return x===y?a.id-b.id:y-x};
  const ouvrages=()=>S().objs.filter(finie);
  function ouvrage(o){
   if(!actif()||o.kind!=='parking'&&o.kind!=='voirie')return null;
   return garder('o'+o.id+entourage(),()=>{
    const z=finie(o);if(!z)return null;
    const sens=q=>aire(q)>0?q:q.slice().reverse(),p=sens(o.pts),sols=objets('terrain').map(t=>t.pts);
    const autres=[...poses(),...ouvrages()].filter(x=>x.id!==o.id).sort(avant),rendu=couches().slice(place(o)+1).filter(x=>!finie(x)).map(x=>x.pts),contours=[...autres.map(emprise),...rendu];
    const caches=[...couches().slice(place(o)+1).map(x=>x.pts)],couvert=q=>caches.some(x=>dans(q,x)); // ce que les couches du dessus cachent
    const chezSoi=!sols.length||p.every(a=>sols.some(t=>dans(a,t)||bord(t,a).d<.3)),permis=q=>!contours.some(x=>dans(q,x))&&(!chezSoi||!sols.length||sols.some(t=>dans(q,t)));
    /* Des rayons partent du bord, vers l'extérieur : le talus s'arrête au vrai sol, ou contre une limite, un bâtiment, un parking ou une voie, avec alors un mur. */
    const rayons=[],lancer=(a,w,part,milieu=a)=>{const h=z(a);let d=0,mur=0;const q=x=>add(a,w,x);
     if(h>alt(a)+.02){if(o.mur)mur=h-alt(a);else for(;;){const x=d+.1,r=q(x);if(!permis(r)){mur=Math.max(0,h-d/TALUS-alt(q(d)));break}d=x;if(h-d/TALUS<=alt(r))break;if(d>30)break}}
     else if(h<alt(a)-.02)mur=alt(a)-h;
     // contre : hauteur du parking ou de la voie qui touche ce bord.
     const x=autres.find(x=>dans(add(a,w,.3),emprise(x))),colle=!!x,contre=x&&x.kind!=='bat'?finie(x)(a):null;rayons.push({a,w,h,d,pied:q(d),zp:h-d/TALUS,mur,part,colle,contre,creuse:h<alt(a)-.02,cache:couvert(milieu)})};
    p.forEach((a,i)=>{const b=p[(i+1)%p.length],c=p[(i+2)%p.length],L=lg(sub(b,a)),u=uni(sub(b,a)),w=[u[1],-u[0]],n=Math.max(1,Math.ceil(L/.5));
     const t0=Array.from({length:n+1},(_,k)=>L*k/n),pas=caches.length?[...t0,...CO.dehors([a,b],caches).flat().map(q=>lg(sub(q,a)))].sort((x,y)=>x-y).filter((x,i,l)=>!i||x-l[i-1]>1e-4):t0; // un rayon de plus là où une couche du dessus commence
     pas.forEach((x,k)=>{const y=pas[k+1]??x;lancer(add(a,u,x),w,y-x,add(a,u,(x+y)/2))});
     const v=uni(sub(c,b)),t=Math.atan2(cro(u,v),dot(u,v));if(t>.05)for(let k=1;k<6;k++){const r=t*k/6,x=Math.cos(r),y=Math.sin(r);lancer(b,[w[0]*x-w[1]*y,w[0]*y+w[1]*x],0)}});
    const dessusDeLui=[...autres.filter(x=>avant(x,o)<0).map(emprise),...rendu],v=terrasser(p,z,q=>!dessusDeLui.some(x=>dans(q,x)));let talus=0;
    if(!o.mur){const m=Math.max(0,...rayons.filter(r=>!r.cache).map(r=>r.d))+.5,e=.25;
     if(m>.5){const [x0,y0,x1,y1]=boite(p,m);
      // Entre deux ouvrages proches, la terre appartient à celui dont le talus est le plus haut.
      const voisins=ouvrages().filter(x=>x.id!==o.id&&!x.mur).map(x=>({p:x.pts,z:finie(x),d:avant(x,o)<0,b:boite(x.pts,30)}));
      for(let j=y0+e/2;j<y1;j+=e)for(let i=x0+e/2;i<x1;i+=e){
       const q=[i,j];if(dans(q,p))continue;const g=bord(p,q);if(g.d>m||caches.length&&couvert(g.p))continue;const f=z(g.p)-g.d/TALUS,h=f-alt(q);if(h<=0||!permis(q))continue;
       if(voisins.some(x=>{if(i<x.b[0]||i>x.b[2]||j<x.b[1]||j>x.b[3])return false;const b=bord(x.p,q),k=x.z(b.p)-b.d/TALUS;return k>f+1e-9||Math.abs(k-f)<=1e-9&&x.d}))continue;
       talus+=h*e*e;
      }}}
    const vus=rayons.filter(r=>!r.cache),murs=vus.filter(r=>r.mur>.3&&!r.colle);
    return{z,rayons,deblai:v.deblai,remblai:v.remblai+talus,talus,haut:Math.max(0,...vus.map(r=>r.h-alt(r.a))),creux:Math.max(0,...vus.map(r=>alt(r.a)-r.h)),large:Math.max(0,...vus.map(r=>r.d)),murLong:murs.reduce((a,r)=>a+r.part,0),murHaut:Math.max(0,...murs.map(r=>r.mur)),permis,p,cachee:couvert};
   });
  }
  /* Les marches entre un ouvrage et les couches posées dessus, quand elles sont plus basses ou suivent le vrai sol : [a, b, hauteurs de l'ouvrage, hauteurs du dessus]. */
  function marches(o){
   const g=ouvrage(o),l=couches(),r=[];if(!g)return r;
   l.slice(place(o)+1).forEach((x,i,t)=>{
    const f=ouvrage(x),haut=t.slice(i+1).map(y=>y.pts);
    x.pts.forEach((a,k)=>{const b=x.pts[(k+1)%x.pts.length];for(const [c,d] of CO.dehors([a,b],haut)){const n=Math.max(1,Math.ceil(lg(sub(d,c))/.5));
     for(let j=0;j<n;j++){const s=[j,j+1].map(v=>add(c,sub(d,c),v/n)),m=mil(...s);if(!dans(m,g.p)||bord(g.p,m).d<.02||t.slice(0,i).some(y=>dans(m,y.pts)))continue;const zo=s.map(g.z),zx=s.map(f?f.z:alt);if(f&&zx[0]+zx[1]>=zo[0]+zo[1]||Math.max(...zo.map((v,e)=>Math.abs(v-zx[e])))<.06)continue;r.push([...s,zo,zx])}}});
   });
   return r;
  }
  /* Altitude finie en un point, avec les parkings, les voies raccordées et leurs talus. null là où le sol ne change pas. */
  function fini(q){
   let r=null;
   for(const o of couches().toReversed())if(dans(q,o.pts)){const g=ouvrage(o);if(g)return g.z(q);if(couches().slice(0,couches().indexOf(o)).some(x=>dans(q,x.pts)&&ouvrage(x)))return null} // la couche du dessus décide
   for(const o of ouvrages().sort(avant)){
    const g=ouvrage(o);
    if(o.mur)continue;const b=bord(g.p,q);if(g.cachee(b.p))continue;if(b.d>g.large+.5)continue;const h=g.z(b.p)-b.d/TALUS;if(h>alt(q)&&g.permis(q)&&(r===null||h>r))r=h;
   }
   return r;
  }

  /* Un bâtiment voisin, contour par contour : il monte jusqu'à l'altitude relevée de sa gouttière. Sans elle, il est posé sur le sol avec sa hauteur. null : hauteur inconnue. */
  const voisin=(v,c)=>v.h?garder('v'+JSON.stringify([c,v.h,v.toit]),()=>{const z=c.map(alt),bas=Math.min(...z),pose=z.reduce((a,b)=>a+b,0)/z.length;return{bas,haut:v.toit!==undefined&&v.toit>bas+.5?v.toit:pose+v.h}}):null;

  /* ---------- où est posé un objet, dans la scène ---------- */
  const auPied=(o,a)=>!actif()?0:(finie(o)?.(a)??alt(a))-REF();
  /* Hauteur de ce qui porte les pas en un point : le parking, la voie ou le talus, sinon le vrai sol. */
  const surface=q=>!actif()?0:(fini(q)??alt(q))-REF();
  /* Bas d'un bâtiment, ou hauteur du sol au milieu des autres objets. */
  const pied=o=>!actif()?o.z0||0:o.kind==='bat'?batiment(o).rdc-REF()+o.z0:o.kind==='arbre'?surface(o.pts[0]):auPied(o,centre(o.pts));
  /* Volumes de tout le projet : bâtiments, parkings et voies raccordées. */
  const total=()=>figer(()=>{const t={deblai:0,remblai:0};for(const o of S().objs){const b=o.kind==='bat'?batiment(o):ouvrage(o);if(b){t.deblai+=b.deblai;t.remblai+=b.remblai}}return t});

  return{sol:lesol,actif,complet,alt,hauteur,REF,terrain,plusGrand,regle,pourtour,batiment,base,cleCoupe,teinte,noms,nomNiveau,rdj,pente,devant,enterree,niveau,altParking,raccord,ouvrage,marches,fini,voisin,pied,auPied,surface,figer,total};
 }

 const api={creer,preparer,cadres,sol,manque,serrer,ouvrir,incline,points,bord,vers,rond,REGLE,LIMITES,TALUS,RAIDE};
 if(node)module.exports=api;
 else root.MaquetteRelief=api;
})(typeof window==='undefined'?globalThis:window);
