/* Les plans 2D d'une maquette : variantes, bâtiments, niveaux et historique. Aucun lien avec l'écran.
 * Un plan par niveau, d'un bâtiment, dans une variante. Le bâtiment 3D commande le contour, le plan l'intérieur.
 * Les sous-sols sont rangés à part, dans ss, du plus haut au plus profond : les numéros des autres niveaux ne changent jamais.
 * Partout, le niveau -1 est le premier sous-sol. Un niveau en parking porte usage:'parking'.
 * Le rez-de-jardin ajouté dans la pente (road book 8) est lui aussi rangé à part, dans rdj, au numéro K.RDJ : entre le rez-de-chaussée et le premier sous-sol. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,C=node?require('./plan-calculs'):root.PlanCalculs,S=node?require('./parking'):root.PlanParking,V=node?require('./separer'):root.MaquetteSeparer;
 const {cle:cleDe,groupe,unites,former,unite:uniteDe}=V;
 const {add,sub,lg,tour,morceaux,unContour,surface}=G;
 const RETOURS=80,FORMAT=1,TYPES=['T1','T2','T3','T4','T5'];
 const LISTES=['murs','ouvertures','pieces','meubles','balcons','logements'],PARKING=['places','rampes','poteaux']; // les trois dernières : seulement dans un niveau en parking
 const vide=()=>Object.fromEntries(LISTES.map(k=>[k,[]])),copie=x=>JSON.parse(JSON.stringify(x));
 const memes=(a,b)=>a.length===b.length&&a.every((p,i)=>lg(sub(p,b[i]))<.005),pareil=(a,b)=>{const x=morceaux(a),y=morceaux(b);return x.length===y.length&&x.every((p,i)=>memes(p,y[i]))};

 /* ---------- le bâtiment vu par ses plans ---------- */
 /* Repère du plan : le premier coin du bâtiment, et la direction de son côté A. */
 const repere=o=>({o:o.pts[0].slice(),w:Math.atan2(o.pts[1][1]-o.pts[0][1],o.pts[1][0]-o.pts[0][0])});
 const local=(o,r=repere(o))=>o.pts.map(p=>tour(sub(p,r.o),-r.w));
 const niveaux=o=>K.etages(o);
 const aHaut=o=>niveaux(o).length-o.n; // nombre d'attiques ou de niveaux de combles, au-dessus des étages courants
 const contour=(o,i)=>{const p=local(o);if(o.parts){const c=K.reunis(o)[i].c;if(c===o.pts)return p;const r=repere(o);return unContour(morceaux(c).map(m=>m.map(a=>tour(sub(a,r.o),-r.w))))}return i>=o.n?K.hauts(o,p)[i-o.n]||K.dernier(o,p):K.etageDe(o,i,p)};
 /* Le contour du bâtiment, quand le rez-de-chaussée a le sien : les sous-sols gardent celui-là. Rangé dans p.sol seulement s'il est différent. */
 const socle=o=>{const p=local(o);return pareil(contour(o,0),p)?{}:{sol:p}},baseDe=p=>p.sol||p.contours[0];
 /* Où est rangé un niveau mis de côté : un étage par son numéro, un attique ou des combles par leur rang. */
 const cleHaut=k=>k?'haut'+(k+1):'haut';
 const enParking=n=>n?.usage==='parking',dessine=n=>n.murs.length>0||enParking(n);
 /* Un sous-sol où quelque chose est dessiné. */
 const occupe=n=>['murs','ouvertures','meubles',...PARKING].some(k=>n[k]?.length);
 /* Ce qui mérite d'être gardé dans un rez-de-jardin : un dessin, un réglage, ou la version mise de côté. */
 const utile=n=>!!n&&(dessine(n)||occupe(n)||n.balcons.length>0||n.pieces.some(p=>p.log||p.nom!=='Pièce')||!!(n.gran||n.essai||n.autre));
 /* Un niveau par son numéro : 0 et plus pour les étages, K.RDJ pour le rez-de-jardin ajouté, -1 et moins pour les sous-sols. Ces derniers ont tous le contour du bâtiment. */
 const estSous=i=>i<=-1,lireNiv=(p,i)=>i===K.RDJ?p.rdj:i<0?p.ss?.[-1-i]:p.niv[i],mettreNiv=(p,i,n)=>{if(i===K.RDJ)p.rdj=n;else if(i<0)p.ss[-1-i]=n;else p.niv[i]=n},contourDe=(p,i)=>i<=-1?baseDe(p):p.contours[Math.max(0,i)];
 /* Numéro d'un logement : 001, 002… au rez-de-chaussée, 101 au R+1, J01 au rez-de-jardin ajouté. */
 const nommer=(i,k)=>i===K.RDJ?'J'+String(k).padStart(2,'0'):String(i*100+k).padStart(3,'0');
 const rangDe=(i,nom)=>{const m=i===K.RDJ?/^(J)(\d\d)$/.exec(nom):/^(\d+)(\d\d)$/.exec(nom);return m&&(i===K.RDJ||+m[1]===i)?+m[2]:null};
 /* Donner à des logements composés ailleurs les numéros de leur niveau. */
 const renumeroter=(n,de,vers)=>{for(const l of n.logements){const k=rangDe(de,l.nom);if(k!==null)l.nom=nommer(vers,k)}};
 /* Passer un rez-de-chaussée du parking aux logements, ou l'inverse. L'autre version reste rangée dans « autre » : elle revient telle quelle. */
 function basculer(n,neuf){const {autre,suspendu,...x}=n;return{...(autre||neuf()),autre:x}}

 /* Le plan d'un bâtiment neuf : tous ses niveaux sont vides. */
 const neuf=o=>({r:repere(o),n:o.n,haut:aHaut(o),niv:niveaux(o).map(vide),contours:niveaux(o).map((_,i)=>contour(o,i)),...socle(o),reserve:{},...(K.sousSols(o).length?{ss:K.sousSols(o).map(S.parking)}:{})});
 /* Le même plan, une fois que le bâtiment a changé en 3D. p reste intact : revenir en arrière en 3D ne perd rien.
  * change : vrai si un niveau dessiné a dû suivre la façade. */
 function suivre(p,o){
  const r=repere(o),haut=aHaut(o),ns=K.sousSols(o).length,ss=p.ss||[];
  // Un volume posé en hauteur n'a pas de rez-de-chaussée : son parking est mis de côté, et revient quand il est reposé au sol.
  const leve=o.z0>0?enParking(p.niv[0]):!!p.niv[0].suspendu;
  if(!leve&&ss.length===ns&&p.n===o.n&&p.haut===haut&&lg(sub(r.o,p.r.o))<1e-9&&Math.abs(r.w-p.r.w)<1e-12&&p.contours.every((c,i)=>pareil(c,contour(o,i)))&&pareil(baseDe(p),local(o)))return{p,change:false,dits:[]}; // rien n'a bougé
  const {sol,...ancien}=p,dits=[],q={...ancien,...socle(o),r,n:o.n,haut,reserve:{...p.reserve}};let etages=p.niv.map((x,i)=>({x,c:p.contours[i]}));
  if(p.n!==o.n||p.haut!==haut){
   // Un étage retiré est mis de côté : il revient s'il est remis. L'attique reste l'attique.
   etages.forEach((e,i)=>{const k=i>=p.n?cleHaut(i-p.n):String(i);if(dessine(e.x)||e.x.gran||e.x.essai||e.x.autre)q.reserve[k]=e;else delete q.reserve[k]});
   etages=niveaux(o).map((_,i)=>{const k=i>=o.n?cleHaut(i-o.n):String(i),e=q.reserve[k];delete q.reserve[k];return e||{x:vide(),c:null}});
  }
  // Où se trouve l'ancien contour dans le nouveau repère : le bâtiment a pu bouger, tourner et changer de forme.
  if(leve){const n=basculer(etages[0].x,vide);etages[0]={...etages[0],x:o.z0>0?{...n,suspendu:true}:n}}
  const base=baseDe(p),bas=local(o),place=(w,d)=>base.reduce((s,a)=>s+lg(sub(add(tour(add(tour(a,w),d),r.w),r.o),add(tour(a,p.r.w),p.r.o))),0)/base.length;
  const t=pareil(base,bas)?{w:0,d:[0,0]}:C.recaler(base,bas,place),fixe=!t.w&&!lg(t.d),seul=pareil(base,bas);let change=false;
  const amener=(x,c,n,i=null)=>{
   if(!c)return x;if(x.autre){const autre=amener(x.autre,c,n);if(autre!==x.autre)x={...x,autre}}
   const avant=fixe?c:unContour(morceaux(c).map(m=>m.map(a=>add(tour(a,t.w),t.d))));if(pareil(avant,n)&&fixe)return x;
   if(!dessine(x)&&!x.pieces.length)return x;
   if((enParking(x)?occupe(x):dessine(x))&&!pareil(avant,n))change=true;
   const y=fixe?x:C.deplacer(x,t.w,t.d);if(pareil(avant,n))return y;const z=C.adapter(y,avant,n);
   // L'escalier dessert les autres niveaux : quand son étage recule, il garde sa place, et la fiche dit qu'il dépasse.
   if(i!==null)for(const m of y.meubles)if(ESCALIERS.includes(m.type)&&(seul||!dansEtage(m,avant))&&!z.meubles.some(e=>e.id===m.id))z.meubles.push(m);
   if(seul&&i!==null&&dessine(x))noterPertes(dits,i,y,avant,z,n);
   return{...z,...(x.gran?{gran:x.gran}:{}),...(x.autre?{autre:x.autre}:{})};
  };
  q.niv=etages.map(({x,c},i)=>amener(x,c,contour(o,i),i));
  q.contours=q.niv.map((_,i)=>contour(o,i));
  // Le rez-de-jardin suit la façade comme les autres, même quand la pente ne le montre plus.
  if(p.rdj)q.rdj=amener(p.rdj,p.contours[0],q.contours[0]);
  // Un sous-sol retiré est mis de côté, comme un étage. Un sous-sol neuf reprend l'escalier et l'ascenseur du rez-de-chaussée.
  ss.forEach((x,i)=>{if(i>=ns){if(occupe(x))q.reserve['s'+i]={x,c:base};else delete q.reserve['s'+i]}});
  q.ss=Array.from({length:ns},(_,i)=>{
   if(ss[i])return amener(ss[i],base,bas);
   const e=q.reserve['s'+i];delete q.reserve['s'+i];return e?amener(e.x,e.c,bas):S.enSousSol(q.niv[0],bas);
  });
  if(!ns)delete q.ss;
  return{p:q,change,dits};
 }
 const dansEtage=(m,c)=>C.coins(m,.9).every(q=>G.dedans(q,c));
 /* Ce qu'un étage a perdu en changeant seul de contour (road book 9) : rien ne s'en va sans le dire. Un logement coupé garde la trace de sa surface d'avant.
  * Range dans dits : {i, escalier, coupes : [{nom, avant, reste}], retires : [nom], murs, ouvertures, balcons, meubles, places}. */
 function noterPertes(dits,i,avant,ca,apres,cb){
  const nb=k=>{const r=new Set((apres[k]||[]).map(e=>e.id));return(avant[k]||[]).filter(e=>!r.has(e.id))},lu=C.lire(avant,ca),lv=C.lire(apres,cb),meubles=nb('meubles'),coupes=[],retires=[];
  if(!enParking(avant))for(const l of avant.logements){
   const s=C.logement(l,avant,lu).s,n=apres.logements.find(e=>e.id===l.id),t=n?C.logement(n,apres,lv).s:0;
   if(t<.05&&s>.05){retires.push(l.nom);apres.logements=apres.logements.filter(e=>e!==n);continue}
   if(s-t>.05){n.coupe={avant:l.coupe?.avant||s,reste:t,etage:true};coupes.push({nom:l.nom,avant:n.coupe.avant,reste:t})}
  }
  const d={i,escalier:apres.meubles.some(m=>ESCALIERS.includes(m.type)&&!dansEtage(m,cb)),coupes,retires,murs:nb('murs').length,ouvertures:nb('ouvertures').length,balcons:nb('balcons').length,meubles:meubles.length,places:nb('places').length};
  if(d.escalier||coupes.length||retires.length||['murs','ouvertures','balcons','meubles','places'].some(k=>d[k]))dits.push(d);
 }

 /* ---------- un bâtiment séparé (road book 9) ---------- */
 /* Les morceaux des façades du niveau i qui touchent une autre partie du bâtiment : ni fenêtre, ni porte, ni balcon n'y tiennent.
  * Rend [{mur, t0, t1, a, b}], en mètres le long de l'axe de chaque façade. c : le contour du niveau ; hj : hauteur du rez-de-jardin. */
 function murees(o,i,c,hj=0){
  if(estSous(i)||!V.voisines(o).length)return[];const l=K.mitoyens(o,local(o)),z=i===K.RDJ?-hj:i?o.h1+(i-1)*o.h:0,bords=morceaux(c).flatMap(p=>p.map((a,k)=>[a,p[(k+1)%p.length]]));
  return C.facades(c).flatMap(m=>{const [a,b]=bords[+m.id.slice(1)],u=C.sens(m),L=C.long(m),x=G.dot(sub(a,m.a),u);
   return K.bouches(K.caches(l,a,b),a,b,z).map(([t0,t1])=>[Math.max(0,t0+x),Math.min(L,t1+x)]).filter(([t0,t1])=>t1-t0>.05).map(([t0,t1])=>({mur:m.id,t0,t1,a:add(m.a,u,t0),b:add(m.a,u,t1)}))});
 }
 /* Vrai si cette ouverture ou ce balcon est, même en partie, contre une autre partie du bâtiment. */
 const muree=(l,q)=>l.some(x=>x.mur===q.mur&&q.d+q.l/2>x.t0+.02&&q.d-q.l/2<x.t1-.02);
 const ESCALIERS=['escalier','escalierm'],dansMorceau=G.dedans;
 /* Le plan p coupé pour la partie q du bâtiment. Le trait devient un mur séparatif ; ce qui est de l'autre côté reste dans l'autre partie. */
 function decouper(p,q){
  const r=repere(q),w=p.r.w-r.w,d=tour(sub(p.r.o,r.o),-r.w),amener=c=>unContour(morceaux(c).map(m=>m.map(a=>add(tour(a,w),d)))),ici=local(q);
  const couper=(x,avant,apres)=>{
   const {autre,...reste}=x,a=amener(avant),y=C.deplacer(reste,w,d),plein=LISTES.some(k=>x[k].length)||PARKING.some(k=>x[k]?.length),n=plein?C.adapter(y,a,apres,true):y;
   for(const k of ['places','poteaux'])if(n[k])n[k]=n[k].filter(e=>dansMorceau(e.p,apres));
   // Une rampe sort du bâtiment : elle va à la partie d'où elle part.
   if(n.rampes)n.rampes=n.rampes.filter(e=>dansMorceau(e.p,apres)||!dansMorceau(e.p,a)&&proche(e.p,apres)<=proche(e.p,a)+.05);
   if(n.logements.length){
    const lu=C.lire(n,apres),tout=C.lire(y,a);
    n.logements=n.logements.filter(l=>n.pieces.some(e=>e.log===l.id)||n.balcons.some(e=>e.log===l.id)).map(({coupe,...l})=>{const s=C.logement(l,n,lu),s0=C.logement(l,y,tout),entier=s.ps.length+s.hors.length+s.bal.length===s0.ps.length+s0.hors.length+s0.bal.length;return s0.s-s.s>(entier?1:.05)?{...l,coupe:{avant:s0.s,reste:s.s}}:coupe?{...l,coupe}:l});
   }
   return{...n,...(autre?{autre:couper(autre,avant,apres)}:{})};
  };
  const lesSols=socle(q),rez=contour(q,0),contours=niveaux(q).map((_,i)=>contour(q,i)),niv=contours.map((c,i)=>p.niv[i]?couper(p.niv[i],p.contours[i],c):vide()),reserve={};
  for(const [k,e] of Object.entries(p.reserve||{})){const c=coupeA(amener(e.c),ici);if(c)reserve[k]={x:couper(e.x,e.c,c),c}}
  return{r,n:q.n,haut:aHaut(q),niv,contours,...lesSols,reserve,...(p.ss?{ss:p.ss.map(x=>couper(x,baseDe(p),ici))}:{}),...(p.rdj?{rdj:couper(p.rdj,p.contours[0],rez)}:{})};
 }
 const proche=(q,c)=>Math.min(...morceaux(c).flatMap(m=>m.map((a,i)=>{const b=m[(i+1)%m.length],f=G.pied(q,a,b);return lg(sub(q,add(a,sub(b,a),Math.max(0,Math.min(1,f.t)))))})));
 const coupeA=(c,ici)=>{const l=V.commun(morceaux(c),[ici]);return l.length?unContour(l):null};
 /* Ce qui était sur le trait et n'a trouvé place d'aucun côté. p : le plan entier ; parts : ses deux morceaux. */
 function perdus(p,parts){
  const t={escaliers:0,ouvertures:0,balcons:0,meubles:0,places:0};
  const voir=(x,l)=>{const manque=k=>(x[k]||[]).filter(e=>!l.some(n=>n[k]?.some(z=>z.id===e.id)));for(const m of manque('meubles'))t[ESCALIERS.includes(m.type)?'escaliers':'meubles']++;for(const k of ['ouvertures','balcons','places'])t[k]+=manque(k).length};
  p.niv.forEach((x,i)=>voir(x,parts.map(q=>q.niv[i]).filter(Boolean)));(p.ss||[]).forEach((x,i)=>voir(x,parts.map(q=>q.ss[i])));if(p.rdj)voir(p.rdj,parts.map(q=>q.rdj));return t;
 }

 /* Les plans de plusieurs parties, l : [{p, o}], réunis en un seul pour le bâtiment u : un mur prend la place de l'ancienne limite. */
 function fusionner(l,u){
  const r=repere(u),cs=niveaux(u).map((_,i)=>contour(u,i)),base=local(u),n={r,n:u.n,haut:aHaut(u),contours:cs,...socle(u),reserve:{}};
  const poses=l.map(({p,o})=>{const w=p.r.w-r.w,d=tour(sub(p.r.o,r.o),-r.w);return{p,o,w,d,amener:c=>unContour(morceaux(c).map(m=>m.map(a=>add(tour(a,w),d))))}});
  const assembler=(xs,c)=>{
   const park=xs.every(e=>enParking(e.x)),res=park?S.parking():vide(),neuves=C.facades(c),bords=morceaux(c);
   // Les anciennes limites, d'une façade à l'autre.
   const limites=[];xs.forEach((a,i)=>xs.slice(i+1).forEach(b=>{for(const m of morceaux(a.c))m.forEach((q,k)=>{const e=m[(k+1)%m.length],v=G.uni(sub(e,q));for(const t of morceaux(b.c))for(const [t0,t1] of V.contre(q,e,t)){const ici=t=>add(q,v,t),court=t=>bords.some(z=>z.some((x,j)=>{const y=z[(j+1)%z.length],f=G.pied(ici(t),x,y);return f.t>-.001&&f.t<1.001&&lg(sub(f.p,ici(t)))<.01}))?.15:0,x=t0+court(t0),y=t1-court(t1);if(y-x>.1)limites.push({id:'limite'+limites.length,type:'mur',a:ici(x),b:ici(y),q,v,t0,t1})}})}));
   xs.forEach(({x,c:mien},j)=>{
    const {autre,gran,essai,usage,...reste}=x,y=copie(reste),fa=C.facades(mien),de=i=>i&&i!=='commun'?'p'+j+i:i;
    // Un mur qui s'arrêtait à la façade commune va jusqu'à la limite.
    for(const m of y.murs){const t=C.sens(m),bouts=[m.a,m.b];['a','b'].forEach((k,z)=>{const q=bouts[z],f=fa.find(f=>C.surMur(q,f)&&Math.abs(G.cro(C.sens(f),t))>.2);if(!f)return;const s=C.sens(f),ext=[s[1],-s[0]],e=.15/G.dot(t,ext);if(!limites.some(g=>{const w=G.dot(sub(add(q,t,e),g.q),g.v);return Math.abs(G.cro(g.v,sub(add(q,t,e),g.q)))<.03&&w>g.t0-.01&&w<g.t1+.01}))return;m[k]=add(q,t,e);if(k==='a')for(const o of y.ouvertures)if(o.mur===m.id)o.d-=e})}
    const placer=o=>{
     if(o.mur[0]!=='f')return{...o,mur:de(o.mur)};const f=fa[+o.mur.slice(1)];if(!f)return null;const q=add(f.a,C.sens(f),o.d),g=neuves.find(g=>C.surMur(q,g,.05)&&G.dot(C.sens(g),C.sens(f))>.98)||limites.find(g=>C.surMur(q,g,.3));
     return g?{...o,mur:g.id,d:G.dot(sub(q,g.a),C.sens(g))}:null;
    };
    res.murs.push(...y.murs.map(m=>({...m,id:de(m.id)})));
    res.ouvertures.push(...y.ouvertures.map(placer).filter(Boolean).map(o=>({...o,id:de(o.id)})));res.balcons.push(...y.balcons.map(placer).filter(o=>o&&o.mur[0]==='f').map(o=>({...o,id:de(o.id),log:de(o.log)})));
    res.pieces.push(...y.pieces.map(p=>({...p,id:de(p.id),log:de(p.log)})));res.meubles.push(...y.meubles.map(m=>({...m,id:de(m.id)})));
    for(const {coupe,...e} of y.logements)res.logements.push({...e,id:de(e.id),nom:res.logements.some(z=>z.nom===e.nom)?libre(res,e.nom):e.nom});
    if(park)for(const k of PARKING)res[k].push(...(y[k]||[]).map(e=>({...e,id:de(e.id)})));
   });
   res.murs.push(...limites.map(({id,type,a,b})=>({id,type,a,b})));return res;
  };
  const libre=(res,nom)=>{const m=/^(\D*)(\d+)(\d\d)$/.exec(nom);if(!m)return nom+' bis';let k=1;while(res.logements.some(z=>z.nom===m[1]+m[2]+String(k).padStart(2,'0')))k++;return m[1]+m[2]+String(k).padStart(2,'0')};
  const amenes=lire=>poses.flatMap(t=>{const e=lire(t.p);return e?[{x:C.deplacer(e.x,t.w,t.d),c:t.amener(e.c)}]:[]});
  n.niv=cs.map((c,i)=>assembler(amenes(p=>p.niv[i]&&{x:p.niv[i],c:p.contours[i]}),c));
  const ns=K.sousSols(u).length;if(ns)n.ss=Array.from({length:ns},(_,i)=>assembler(amenes(p=>p.ss?.[i]&&{x:p.ss[i],c:baseDe(p)}),base)).map(x=>enParking(x)?x:S.parking());
  if(poses.some(t=>t.p.rdj))n.rdj=assembler(amenes(p=>p.rdj&&{x:p.rdj,c:p.contours[0]}),cs[0]);
  return n;
 }
 /* Vrai si quelque chose est dessiné, ou mis de côté, dans ce plan. */
 const rempli=p=>p.niv.some(n=>dessine(n)||n.autre)||Object.keys(p.reserve).length>0||!!p.ss?.some(occupe)||!!p.rdj&&utile({...p.rdj,gran:null,essai:null});

 /* Vrai s'il contient la moindre chose, même sans mur : des fenêtres seules, un meuble. */
 const garni=p=>rempli(p)||p.niv.some(n=>LISTES.some(k=>n[k].length>0));

 /* batiments : fonction qui rend les bâtiments du terrain ; surChange : à appeler pour enregistrer.
  * pente(o) : ce que le relief dit d'un bâtiment, {rdj : {h, compte} ou null, sol(q) : hauteur du vrai sol au point q, vue du rez-de-chaussée}, ou null en terrain plat.
  * compter(o, v) : compter ou non le rez-de-jardin du bâtiment dans les surfaces. */
 function creer({batiments,surChange=()=>true,reglage=null,pente=()=>null,compter=()=>{}}){
  let V=[],active=null,nid=1;const vues=new WeakMap(),lectures=new WeakMap();
  const id=x=>x+'n'+(nid++);
  const nomLibre=()=>{let i=0;const n=()=>'Variante '+String.fromCharCode(65+i%26)+(i>25?Math.floor(i/26):'');while(V.some(v=>v.nom===n()))i++;return n()};
  const debuter=()=>{V=[];nid=1;active={id:id('v'),nom:nomLibre(),plans:new Map()};V.push(active)};
  debuter();

  /* ---------- suivre le bâtiment 3D ---------- */
  const cle=o=>JSON.stringify([o.pts,o.n,o.parts?K.reunis(o).map(e=>e.c):K.cleToit(o),o.z0>0,K.sousSols(o).length]);
  /* Le plan d'un bâtiment tel qu'il est aujourd'hui en 3D, sans toucher à celui laissé en 2D. */
  function vue(v,o){
   const g=groupe(o);if(g)return morceau(v,g,o);
   const p=v.plans.get(cleDe(o));if(!p)return null;
   const m=vues.get(p),k=cle(o);if(m?.k===k)return m.r;
   const r=suivre(p,o);vues.set(p,{k,r});return r;
  }
  /* La part d'une partie dans le plan de son bâtiment réuni : c'est elle que la 3D dessine. */
  const parties=new WeakMap();
  function morceau(v,g,o){
   const r=vue(v,g);if(!r)return null;const {niv,ss,rdj,contours}=r.p,k=JSON.stringify([o.pts,o.n,K.cleToit(o),niv,ss,rdj,contours]),l=parties.get(r.p)||new Map(),m=l.get(o.id);if(m?.k===k)return m.r;
   const x={p:decouper(r.p,o),change:r.change};l.set(o.id,{k,r:x});parties.set(r.p,l);return x;
  }
  /* Le plan gardé d'un bâtiment, ou de l'ensemble dont il est une partie, sans le recaler. */
  const garde=(o,v=active)=>v.plans.get(cleDe(uniteDe(o)));

  /* ---------- d'un choix à l'autre, « Le même bâtiment » ou « Deux cages d'escalier » ---------- */
  /* Un plan qui manque se tire de ceux qu'on a : coupé dans celui d'un ensemble plus grand, ou réuni à partir de ceux des parties. null si rien n'est dessiné. */
  function deriver(v,u){
   if(u.souche===undefined)return null;const ici=new Map(batiments().map(o=>[String(cleDe(o)),o])),moi=String(cleDe(u)).split('+');
   const l=[...v.plans].map(([k,p])=>({p,s:String(k).split('+')})).filter(e=>e.s.every(k=>ici.has(k))&&rempli(e.p)),voir=e=>{const o=former(e.s.map(k=>ici.get(k)));return{o,p:suivre(e.p,o).p}};
   const grand=l.filter(e=>e.s.length>moi.length&&moi.every(k=>e.s.includes(k))).sort((a,b)=>a.s.length-b.s.length)[0];if(grand)return decouper(voir(grand).p,u);
   const pris=new Set(),bouts=[];for(const e of l.filter(e=>e.s.length<moi.length&&e.s.every(k=>moi.includes(k))).sort((a,b)=>b.s.length-a.s.length))if(!e.s.some(k=>pris.has(k))){bouts.push(voir(e));for(const k of e.s)pris.add(k)}
   return bouts.length?fusionner(bouts,u):null;
  }
  const poserPlan=(v,k,p)=>v.plans.set(k,Object.assign(p,{hist:[],futur:[]}));
  /* Après un changement de choix : chaque bâtiment séparé retrouve son plan, ou en reçoit un tiré des autres. */
  function relayer(){for(const v of V)for(const u of unites(batiments()))if(!v.plans.has(cleDe(u))){const p=deriver(v,u);if(p)poserPlan(v,cleDe(u),p)}}
  /* Le bâtiment réuni u n'existe plus tel quel : chacun de ceux qui restent, l, garde sa part du plan. */
  function partager(u,l){for(const v of V){const p=v.plans.has(cleDe(u))&&vue(v,u).p;if(p)for(const x of l)poserPlan(v,cleDe(x),decouper(p,x))}}

  /* ---------- le rez-de-jardin ajouté dans la pente ---------- */
  const leRdj=o=>pente(o)?.rdj||null;
  /* Les niveaux du plan p, du plus profond au plus haut ; et le niveau juste au-dessous ou au-dessus d'un autre. */
  const numeros=(p,o)=>[...(p.ss||[]).map((_,i)=>-1-i).reverse(),...(leRdj(o)?[K.RDJ]:[]),...p.niv.keys()];
  const dessous=(o,i)=>i===K.RDJ?-1:i===0&&leRdj(o)?K.RDJ:i-1,dessus=(o,i)=>i===K.RDJ?0:i===-1&&leRdj(o)?K.RDJ:i+1;
  /* Entrer en 2D : les plans prennent la forme actuelle des bâtiments. Un rez-de-jardin sans plan en reçoit un, vide. */
  function brancher(){
   suivreTous();for(const v of V)for(const o of unites(batiments()))if(leRdj(o))v.plans.get(cleDe(o)).rdj??=vide();
  }
  function suivreTous(){
   for(const v of V)for(const o of unites(batiments())){
    const k=cleDe(o);if(!v.plans.has(k)){poserPlan(v,k,deriver(v,o)||neuf(o));continue}
    const p=v.plans.get(k),r=vue(v,o),etages=p.n!==o.n||p.haut!==r.p.haut||(p.ss||[]).length!==(r.p.ss||[]).length||p.niv[0].usage!==r.p.niv[0].usage;if(r.p===p)continue;
    // Un historique d'un autre contour ne s'applique plus.
    v.plans.set(k,Object.assign(r.p,r.change||etages?{hist:[],futur:[]}:{},{change:r.change||p.change||false,dits:[...(p.dits||[]).filter(d=>!r.dits.some(e=>e.i===d.i)),...r.dits]}));
   }
  }
  const lire=(x,c)=>{const k=JSON.stringify([x.murs,x.pieces,c]),m=lectures.get(x);if(m?.k===k)return m.r;const r=C.lire(x,c);lectures.set(x,{k,r});return r};
  /* Garder une lecture que l'écran vient de compléter, pour ne pas la refaire. */
  const retenir=(x,c,r)=>{lectures.set(x,{k:JSON.stringify([x.murs,x.pieces,c]),r})};

  /* ---------- totaux ---------- */
  /* SHAB, logements et niveaux d'une variante, tous bâtiments réunis. Seuls les niveaux dessinés comptent, et pas les logements d'un niveau en parking. */
  function total(v){
   const t={s:0,b:0,n:0,faits:0,niveaux:0,parType:{}};
   for(const o of unites(batiments())){
    const j=leRdj(o);t.niveaux+=niveaux(o).length+(j?1:0);const p=vue(v,o)?.p;if(!p)continue;
    [...(j&&p.rdj?[K.RDJ]:[]),...p.niv.keys()].forEach(i=>{const x=lireNiv(p,i);if(!dessine(x))return;t.faits++;if(enParking(x))return;const lu=lire(x,contourDe(p,i));for(const l of x.logements){const b=C.logement(l,x,lu);t.n++;t.s+=b.s;t.b+=b.b;t.parType[b.type]=(t.parType[b.type]||0)+1}});
   }
   t.types=Object.keys(t.parType).sort().map(k=>t.parType[k]+' '+k).join(', ');return t;
  }
  const commence=()=>V.length>1||V.some(v=>[...v.plans.values()].some(rempli));

  /* ---------- niveaux en parking ---------- */
  /* Hauteur d'un niveau sous le rez-de-chaussée, et celle de son plancher vu du rez-de-chaussée. */
  const hautDe=(o,i)=>i===K.RDJ?leRdj(o)?.h||0:K.hautSous(o),fond=(o,i)=>i>=0?0:-(leRdj(o)?.h||0)+(i===K.RDJ?0:i*K.hautSous(o));
  /* Une rampe qui part du niveau i, avec sa hauteur H et sa longueur L. Elle monte d'un niveau.
   * Dans la pente, quand son haut sort du bâtiment, elle monte jusqu'au vrai sol : sa longueur et la hauteur du sol à son bout dépendent l'une de l'autre. */
  const RAMPE_MINI=.3;
  function monter(p,i,o,e){
   const w=e.rot*Math.PI/180,v=[-Math.sin(w),Math.cos(w)],bout=h=>add(e.p,v,S.longueurRampe(h,e.pente)/2);let h=hautDe(o,i);
   const z=i>-2&&pente(o);if(z&&!G.dans(bout(h),p.contours[0])){const f=fond(o,i);for(let k=0;k<40;k++){const n=Math.max(RAMPE_MINI,z.sol(add(tour(bout(h),p.r.w),p.r.o))-f);if(Math.abs(n-h)<.005)break;h+=(n-h)*(k<8?1:.5)}}
   return{...e,H:h,L:S.longueurRampe(h,e.pente)};
  }
  /* Les rampes vues sur un niveau : celles qui en partent, et celles qui montent du niveau d'en dessous. */
  function rampes(p,i,o){const l=j=>(lireNiv(p,j)?.rampes||[]).map(e=>monter(p,j,o,e));return{propres:i<0?l(i):[],dessous:l(dessous(o,i))}}
  const mesures=new WeakMap();
  /* Places et surfaces d'un niveau en parking, gardées tant qu'il ne change pas. */
  function mesurer(p,i,o){
   const x=lireNiv(p,i),c=contourDe(p,i),r=rampes(p,i,o),k=JSON.stringify([x.murs,x.pieces,x.meubles,x.places,x.poteaux,r,c]),m=mesures.get(x);if(m?.k===k)return m.r;
   const v=S.mesurer(x,c,lire(x,c),[...r.propres,...r.dessous]);mesures.set(x,{k,r:v});return v;
  }
  /* Chaque place d'un niveau : comptée ou non, et pourquoi. */
  function etats(p,i,o,allee){const x=lireNiv(p,i),c=contourDe(p,i),r=rampes(p,i,o);return S.controler(x,c,lire(x,c),[...r.propres,...r.dessous],allee)}
  /* Ce que les surfaces et les places du projet doivent savoir d'un bâtiment. null : ni niveau en parking, ni rez-de-jardin ajouté. */
  function info(v,o){
   const g=groupe(o);if(g)return partInfo(v,g,o);
   const n=K.sousSols(o).length,q=v.plans.get(cleDe(o)),avant=q?.niv[0],j=leRdj(o),rdj=parking=>j?{rdj:{compte:j.compte,logements:q?.rdj?.logements.length||0,parking}}:{};
   // Sans sous-sol ni parking au niveau bas, rien à lire : adapter le plan à chaque changement de forme serait long pour rien.
   if(!n&&!(enParking(avant)||avant?.suspendu)&&!(j&&enParking(q?.rdj)))return j?{rdc:null,ss:[],...rdj(null)}:null;
   const p=vue(v,o)?.p||neuf(o);if(!n&&!j&&!enParking(p.niv[0]))return null;
   return{rdc:enParking(p.niv[0])?mesurer(p,0,o):null,ss:p.ss?p.ss.map((_,i)=>mesurer(p,-1-i,o)):[],...rdj(j&&enParking(p.rdj)?mesurer(p,K.RDJ,o):null)};
  }
  /* La part d'une partie dans les parkings de son bâtiment réuni : chaque place compte là où est son milieu, et les surfaces selon l'emprise. La somme des parts est le tout. */
  function partInfo(v,g,o){
   const i=info(v,g);if(!i)return null;const p=vue(v,g)?.p||neuf(g),r=repere(g),cs=g.parts.map(q=>q.pts.map(a=>tour(sub(a,r.o),-r.w))),moi=g.parts.findIndex(q=>q.id===o.id),aires=cs.map(surface),part=aires[moi]/aires.reduce((a,b)=>a+b,0);
   const aQui=q=>{const j=cs.findIndex(c=>G.dans(q,c));return j>=0?j:cs.map((c,j)=>[proche(q,c),j]).sort((a,b)=>a[0]-b[0])[0][1]};
   const ma=(m,k)=>{if(!m)return m;const x=lireNiv(p,k),bon=etats(p,k,g,0),l=x.places.filter(e=>bon.get(e.id).ok&&aQui(e.p)===moi);return{places:l.length,pmr:l.filter(e=>e.pmr).length,couvert:m.couvert*part,ferme:m.ferme*part}};
   return{...i,rdc:ma(i.rdc,0),ss:i.ss.map((m,k)=>ma(m,-1-k)),...(i.rdj?{rdj:{...i.rdj,parking:ma(i.rdj.parking,K.RDJ)}}:{})};
  }
  /* Cocher ou décocher « RDC en parking couvert », ou la même case du rez-de-jardin. cibles : où passe la voiture, pour poser la porte de parking.
   * libre(mur, d, bas) : vrai si la façade est hors de terre à cet endroit, à cette hauteur au-dessus du plancher. */
  function rdcParking(p,oui,cibles,{niveau=0,libre}={}){
   const n=lireNiv(p,niveau);if(enParking(n)===oui)return false;
   mettreNiv(p,niveau,basculer(n,oui?()=>S.enParking(n,p.contours[0],cibles,libre):vide));return true;
  }

  /* Couper les plans du bâtiment o pour ses parties, dans chaque variante. u : le bâtiment réuni dont il faisait partie, ou lui ; l : ce que cela devient.
   * Rien n'est perdu : les plans d'origine restent gardés pour « Annuler », et une version pour « Le même bâtiment », celle d'avant la coupe.
   * Rend ce qui était sur le trait dans la variante active, et autres : vrai si d'autres variantes ont aussi perdu quelque chose. */
  function separer(o,parts,u=o,l=parts){
   const r={escaliers:0,ouvertures:0,balcons:0,meubles:0,places:0,autres:false},moi=String(cleDe(o)),num=k=>parseInt(k,10);
   for(const v of V){
    const p=vue(v,u)?.p;
    for(const [k,q] of [...v.plans]){const s=String(k).split('+');if(!s.includes(moi))continue;const x=k===cleDe(u)?p:q,{hist,futur,change,dits,...reste}=x;if(garni(x))poserPlan(v,[...s.filter(z=>z!==moi),...parts.map(q=>String(cleDe(q)))].sort((a,b)=>num(a)-num(b)).join('+'),copie(reste))}
    if(!p)continue;const c=l.map(q=>decouper(p,q)),t=perdus(p,c);l.forEach((q,i)=>poserPlan(v,cleDe(q),c[i]));
    if(v===active)Object.assign(r,t);else if(Object.values(t).some(Boolean))r.autres=true;
   }
   return r;
  }
  /* Deux plans ont le même contenu, au millimètre près : l'enregistrement arrondit les nombres. */
  const egaux=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<1e-3:Array.isArray(a)?Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>egaux(x,b[i])):a&&b&&typeof a==='object'&&typeof b==='object'?[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>egaux(a[k],b[k])):a===b;
  const contenu=p=>[p.niv,p.ss?.some(occupe)?p.ss:null,utile(p.rdj)?p.rdj:null],memePlan=(a,b)=>egaux(contenu(a),contenu(b));
  /* L'inverse de « Séparer » (road book 11) : les plans des parties p et q reviennent au bâtiment entier x, dans chaque variante.
   * Quand ils n'ont pas changé depuis la coupe, le plan d'avant revient à l'identique. Sinon, ils sont réunis.
   * version : appelée si x a déjà un autre plan, gardé pour « Annuler ». Elle donne à x un nouveau nom de plan.
   * Rend ce qui n'a pas trouvé place dans la variante active : {logements : [noms], escaliers, ouvertures, balcons, meubles, places}, et autres. */
  function reunir(p,q,x,version){
   const cp=String(cleDe(p)),cq=String(cleDe(q)),num=k=>parseInt(k,10),joindre=l=>l.sort((a,b)=>num(a)-num(b)).join('+'),u=groupe(p),ensemble=u?.parts.some(o=>o.id===q.id)?u:null,r={logements:[],escaliers:0,ouvertures:0,balcons:0,meubles:0,places:0,autres:false};
   const l=V.map(v=>{
    if(ensemble){const e=vue(v,ensemble)?.p,g=v.plans.get(cleDe(ensemble));if(!e)return{v,n:null,de:[]};return{v,n:ensemble.parts.length===2?suivre(g,x).p:decouper(e,x),de:[]}}
    const a=vue(v,p)?.p,b=vue(v,q)?.p,entier=v.plans.get(joindre([cp,cq]))||v.plans.get(cleDe(x));
    if(entier){const e=suivre(entier,former([p,q])).p;if((a?memePlan(decouper(e,p),a):!garni(e))&&(b?memePlan(decouper(e,q),b):!garni(e)))return{v,n:suivre(entier,x).p,de:[]}}
    const de=[[a,p],[b,q]].filter(([p])=>p&&garni(p)).map(([p,o])=>({p,o}));return{v,n:de.length?fusionner(de,x):null,de:de.map(e=>e.p)};
   });
   const vide0=e=>!e||!garni(e);
   if(version&&l.some(({v,n})=>{const e=v.plans.get(cleDe(x));return e&&!(vide0(e)&&vide0(n))&&!(n&&memePlan(e,n))}))version();
   for(const {v,n,de} of l){
    const e=v.plans.get(cleDe(x));if(n&&!(e&&memePlan(e,n)))poserPlan(v,cleDe(x),copie(n));else if(!n&&e&&garni(e))v.plans.delete(cleDe(x));
    for(const [k,g] of [...v.plans]){const s=String(k).split('+');if(!s.includes(cp)||!s.includes(cq)||s.length<3)continue;const autre=joindre([...s.filter(z=>z!==cp&&z!==cq),String(cleDe(x))]),{hist,futur,change,dits,...reste}=g;if(!v.plans.has(autre))poserPlan(v,autre,copie(reste))}
    if(!n||!de.length)continue;
    // Ce que les parties avaient, moins ce que le bâtiment réuni a gardé.
    const tout=p=>[...p.niv,...(p.ss||[]),...(p.rdj?[p.rdj]:[])],nb=(ps,f)=>ps.flatMap(tout).reduce((s,x)=>s+f(x),0),manque=f=>Math.max(0,nb(de,f)-nb([n],f));
    const t={logements:de.flatMap(p=>p.niv.slice(n.niv.length).flatMap(x=>x.logements.map(l=>l.nom))),escaliers:manque(x=>x.meubles.filter(m=>ESCALIERS.includes(m.type)).length),meubles:manque(x=>x.meubles.filter(m=>!ESCALIERS.includes(m.type)).length),ouvertures:manque(x=>x.ouvertures.length),balcons:manque(x=>x.balcons.length),places:manque(x=>x.places?.length||0)};
    if(v===active)Object.assign(r,t);else if(t.logements.length||Object.values(t).some(x=>x>0))r.autres=true;
   }
   return r;
  }
  /* Ce que contient un plan, toutes variantes comprises. */
  const empreinte=k=>JSON.stringify(V.map(v=>{const p=v.plans.get(k);return p&&[v.id,p.contours,p.niv,p.ss,p.rdj,...(p.sol?[p.sol]:[])]}));

  /* ---------- historique d'un bâtiment dans une variante ---------- */
  const photo=p=>{const sans=({essai,...n})=>n,niv=p.niv.map(sans);return JSON.stringify(p.ss||p.rdj?{niv,...(p.ss?{ss:p.ss}:{}),...(p.rdj?{rdj:sans(p.rdj)}:{})}:niv)};
  /* o : le bâtiment du plan. Le premier logement dessiné au rez-de-jardin le fait compter dans les surfaces ; « Annuler » rend les deux. */
  const loge=n=>!!n&&!enParking(n)&&n.logements.length>0;
  function noter(p,avant,o){
   if(avant===null||avant===photo(p))return false;
   const j=o&&leRdj(o),coche=j&&!j.compte&&loge(p.rdj)&&!loge(JSON.parse(avant).rdj);
   p.hist.push(coche?{photo:avant,compte:false}:avant);if(p.hist.length>RETOURS)p.hist.shift();p.futur=[];p.change=false;if(coche)compter(o,true);return true;
  }
  /* Un réglage du projet changé depuis ce plan, comme les dimensions des places : « Annuler » le rend aussi. reglage : {lire, ecrire}. */
  function changerReglage(p,f){const avant=reglage.lire();f();if(avant===reglage.lire())return false;p.hist.push({reglage:avant});if(p.hist.length>RETOURS)p.hist.shift();p.futur=[];return true}
  function aller(p,de,vers,o){
   if(!p[de].length)return false;const t=p[de].pop();
   if(t.reglage!==undefined){p[vers].push({reglage:reglage.lire()});reglage.ecrire(t.reglage)}
   else if(t.photo){p[vers].push({photo:photo(p),compte:!!o.rdjCompte});remettre(p,t.photo);compter(o,t.compte)}
   else{p[vers].push(photo(p));remettre(p,t)}
   return true;
  }
  /* Remettre une photo. Les réglages saisis et pas encore appliqués ne font pas partie de l'historique : ils restent. */
  function remettre(p,t){
   const avant=p.niv,bas=p.rdj,d=JSON.parse(t),essai=(n,de)=>{const e=[de,de?.autre].find(x=>x&&enParking(x)===enParking(n))?.essai;if(e)n.essai=e};
   p.niv=d.niv||d;if(d.ss)p.ss=d.ss;p.niv.forEach((n,i)=>essai(n,avant[i]));if(d.rdj)essai(p.rdj=d.rdj,bas);
  }

  /* ---------- actions ---------- */
  /* Premier numéro libre d'un niveau. */
  function numero(n,etage){let k=1;while(n.logements.some(l=>l.nom===nommer(etage,k)))k++;return nommer(etage,k)}
  /* Copier un niveau vers un autre du même bâtiment. Rend vrai si quelque chose dépassait et a été coupé. */
  function copier(p,de,vers){
   const a=contourDe(p,de),b=contourDe(p,vers),x=lireNiv(p,de),memes=pareil(a,b),n=memes?copie(x):C.adapter(x,a,b),{autre}=lireNiv(p,vers);
   delete n.essai;delete n.autre;if(autre)n.autre=autre; // la version mise de côté du niveau remplacé reste
   renumeroter(n,de,vers);
   if(!memes&&n.gran)delete n.gran;
   mettreNiv(p,vers,n);return!memes&&surface(b)<surface(a)-.01;
  }
  function creerVariante(copier){
   const v={id:id('v'),nom:nomLibre(),plans:new Map()};
   if(copier)for(const [k,p] of active.plans)v.plans.set(k,{...copie({...p,hist:[],futur:[]})});
   V.push(v);active=v;brancher();return v;
  }
  const trouver=i=>V.find(v=>v.id===i);
  function activer(v){active=v;brancher()}
  const renommer=(v,n)=>{const t=String(n).trim().slice(0,60);if(t)v.nom=t;return!!t};
  /* La dernière variante ne se supprime pas. */
  function supprimer(v){if(V.length<2)return false;V.splice(V.indexOf(v),1);if(v===active)active=V[0];brancher();return true}

  /* ---------- enregistrement ---------- */
  const net=x=>typeof x==='number'?Math.round(x*1e4)/1e4:Array.isArray(x)?x.map(net):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,net(v)])):x;
  /* Ce qui s'enregistre : tout sauf l'historique. Un bâtiment supprimé n'emporte pas ses plans dans le fichier. */
  function donnees(){
   const ids=new Set(batiments().map(o=>String(cleDe(o)))),reste=k=>String(k).split('+').every(x=>ids.has(x));
   return{format:FORMAT,active:active.id,nid,variantes:V.map(v=>({id:v.id,nom:v.nom,plans:[...v.plans].filter(([k])=>reste(k)).map(([k,{hist,futur,change,dits,rdj,...p}])=>({bat:k,...net(p),haut:p.haut>1?p.haut:!!p.haut,...(utile(rdj)?{rdj:net(rdj)}:{}),...(change?{change}:{})}))}))};
  }
  /* Rien à garder : une seule variante, au nom d'origine, sans aucun plan ni réglage. */
  const rien=()=>!commence()&&V[0].nom==='Variante A'&&[...V[0].plans.values()].every(p=>!garni(p)&&[...p.niv,...(p.rdj?[p.rdj]:[])].every(n=>!n.gran&&!n.essai));
  /* Reprendre des plans enregistrés. Sans plans, une seule variante vide. */
  function charger(d){
   debuter();const l=d&&d.variantes?.length?d.variantes:null;if(!l)return;
   V=l.map(v=>({id:v.id,nom:v.nom,plans:new Map(v.plans.map(({bat,...p})=>[bat,Object.assign(copie(p),{haut:+p.haut,hist:[],futur:[]})]))}));
   active=trouver(d.active)||V[0];nid=Math.max(d.nid||1,1);
  }
  return{garde,relayer,partager,numeros,dessous,dessus,fond,monter,rampes,mesurer,etats,info,rdcParking,separer,reunir,empreinte,get variantes(){return V},get active(){return active},id,vue,brancher,lire,retenir,total,commence,photo,noter,changerReglage,aller,remettre,numero,copier,creerVariante,trouver,activer,renommer,supprimer,donnees,rien,charger,enregistrer:()=>surChange()};
 }

 /* ---------- relire des plans venus d'un fichier ---------- */
 const nb=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b,point=p=>Array.isArray(p)&&p.length===2&&p.every(x=>nb(x,-5000,5000));
 const ident=v=>typeof v==='string'&&/^[\w-]{1,40}$/.test(v),texte=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
 const choix=(v,...l)=>l.includes(v),tous=(l,f,max=5000)=>{if(!Array.isArray(l)||l.length>max)return null;const r=l.map(f);return r.includes(null)?null:r};
 const un=(x,bon,f)=>x&&typeof x==='object'&&bon(x)?f(x):null;
 const appart=v=>v===null||v==='commun'||ident(v);
 const REGLES={
  murs:x=>un(x,m=>ident(m.id)&&choix(m.type,'cloison','mur','facade')&&point(m.a)&&point(m.b),({id,type,a,b})=>({id,type,a:a.slice(),b:b.slice()})),
  ouvertures:x=>un(x,o=>ident(o.id)&&choix(o.type,'porte','fenetre','coulissante','ouvert','parking','grille')&&ident(o.mur)&&nb(o.d,-1,5000)&&nb(o.l,.1,50)&&choix(o.cote,1,-1)&&choix(o.charn,0,1),({id,type,mur,d,l,cote,charn})=>({id,type,mur,d,l,cote,charn})),
  pieces:x=>un(x,p=>ident(p.id)&&point(p.p)&&texte(p.nom,60)&&appart(p.log),({id,p,nom,log,auto})=>({id,p:p.slice(),nom,log,...(auto===true?{auto}:{})})),
  meubles:x=>un(x,m=>ident(m.id)&&Object.hasOwn(C.MEUBLES,m.type)&&point(m.p)&&nb(m.rot,-360,720),({id,type,p,rot})=>({id,type,p:p.slice(),rot})),
  balcons:x=>un(x,b=>ident(b.id)&&ident(b.mur)&&nb(b.d,-1,5000)&&nb(b.l,.1,50)&&nb(b.p,.1,20)&&appart(b.log),({id,mur,d,l,p,log})=>({id,mur,d,l,p,log})),
  logements:x=>un(x,l=>ident(l.id)&&texte(l.nom,60),({id,nom,coupe})=>({id,nom,...(nb(coupe?.avant,0,1e5)&&nb(coupe.reste,0,1e5)?{coupe:{avant:coupe.avant,reste:coupe.reste,...(coupe.etage===true?{etage:true}:{})}}:{})})),
  places:x=>un(x,e=>ident(e.id)&&point(e.p)&&nb(e.rot,-360,720)&&nb(e.l,1,10)&&nb(e.L,2,15)&&(e.epi===undefined||nb(e.epi,-80,80)),({id,p,rot,l,L,epi,pmr})=>({id,p:p.slice(),rot,l,L,...(epi?{epi}:{}),...(pmr===true?{pmr}:{})})),
  rampes:x=>un(x,e=>ident(e.id)&&point(e.p)&&nb(e.rot,-360,720)&&nb(e.l,1,20)&&nb(e.pente,1,100),({id,p,rot,l,pente})=>({id,p:p.slice(),rot,l,pente})),
  poteaux:x=>un(x,e=>ident(e.id)&&point(e.p)&&nb(e.rot,-360,720)&&nb(e.l,.05,5)&&nb(e.L,.05,5),({id,p,rot,l,L})=>({id,p:p.slice(),rot,l,L}))
 };
 const demandes=l=>tous(l,x=>un(x,d=>choix(d.type,...TYPES)&&Number.isInteger(d.n)&&nb(d.n,0,99)&&nb(d.m,0,5000),({type,n,m})=>({type,n,m})),5);
 function niveau(x){
  if(!x||typeof x!=='object')return null;const n={};
  const listes=enParking(x)?[...LISTES,...PARKING]:LISTES;if(x.usage!==undefined&&!enParking(x))return null;
  for(const k of LISTES)if((n[k]=tous(x[k],REGLES[k]))===null)return null;
  if(enParking(x)){n.usage='parking';for(const k of PARKING)if((n[k]=tous(x[k],REGLES[k]))===null)return null}
  if(x.gran!==undefined){const d=demandes(x.gran?.demande);if(!d||typeof x.gran.balcon!=='boolean')return null;n.gran={demande:d,balcon:x.gran.balcon}}
  if(x.essai!==undefined){const d=demandes(x.essai?.demande);if(!d||typeof x.essai.balcon!=='boolean'||!Number.isInteger(x.essai.total)||!nb(x.essai.total,0,99))return null;n.essai={total:x.essai.total,demande:d,balcon:x.essai.balcon}}
  // Un même identifiant deux fois, ou une pièce rangée dans un logement qui n'existe pas : le plan est abîmé.
  if(listes.some(k=>new Set(n[k].map(e=>e.id)).size!==n[k].length))return null;
  const l=new Set(n.logements.map(e=>e.id));if([...n.pieces,...n.balcons].some(p=>p.log!==null&&p.log!=='commun'&&!l.has(p.log)))return null;
  return n;
 }
 /* Le rez-de-chaussée et sa version mise de côté. Un parking abîmé est laissé de côté : les logements restent, et l'inverse. */
 function rez(x,signaler){
  if(!x||typeof x!=='object')return null;const {autre,suspendu,...ici}=x,a=niveau(ici),b=autre===undefined?undefined:niveau(autre);
  if(!a&&!enParking(ici))return null;const bon=b&&enParking(b)!==enParking(ici);if(!a||b!==undefined&&!bon)signaler();
  return a?{...a,...(bon?{autre:b,...(suspendu===true?{suspendu}:{})}:{})}:bon?b:vide();
 }
 const ligne=c=>{const l=tous(c,p=>point(p)?p.slice():null,2000);return l&&l.length>2?l:null};
 const trace=c=>Array.isArray(c?.[0]?.[0])?(l=>l?.length>1?l:null)(tous(c,ligne,50)):ligne(c); // un attique peut être en plusieurs morceaux
 function plan(p,o,signaler){
  if(!p||!point(p.r?.o)||!nb(p.r.w,-7,7)||!Number.isInteger(p.n)||!nb(p.n,1,100)||!(typeof p.haut==='boolean'||Number.isInteger(p.haut)&&nb(p.haut,0,K.HAUTS_MAX)))return null;
  const niv=tous(p.niv,(x,i)=>i?niveau(x):rez(x,signaler),101),contours=tous(p.contours,trace,101),sol=p.sol===undefined?null:ligne(p.sol);if(!niv||!contours||p.sol!==undefined&&!sol||niv.length!==contours.length||niv.length!==p.n+Number(p.haut))return null;
  const reserve={};for(const [k,e] of Object.entries(p.reserve||{})){const sous=/^s[0-2]$/.test(k),x=k==='0'?rez(e?.x,signaler):niveau(e?.x),c=trace(e?.c);if(sous&&(!x||!c||!enParking(x))){signaler();continue}if(!/^(haut[23]?|\d{1,3}|s[0-2])$/.test(k)||!x||!c)return null;reserve[k]={x,c}}
  // Un sous-sol abîmé redevient un sous-sol vide.
  const ss=Array.isArray(p.ss)&&p.ss.length?p.ss.slice(0,K.SOUS_SOL.max).map(x=>{const n=niveau(x);return enParking(n)?n:(signaler(),S.parking())}):null;
  // Un rez-de-jardin illisible est laissé de côté : le reste du plan est gardé.
  const rdj=p.rdj===undefined?null:rez(p.rdj,signaler);if(p.rdj!==undefined&&!rdj)signaler();
  return{bat:o,r:{o:p.r.o.slice(),w:p.r.w},n:p.n,haut:p.haut,niv,contours,...(sol?{sol}:{}),reserve,...(ss?{ss}:{}),...(rdj?{rdj}:{}),...(p.change===true?{change:true}:{})};
 }
 /* Seuls les champs connus et corrects passent. bats : numéros des bâtiments de la maquette.
  * Un plan appartient à un bâtiment, par son numéro, ou à plusieurs parties réunies : « 3+7 », avec leur version « 3:12 ».
  * Le plan abîmé d'un bâtiment est refusé et signalé ; les autres restent. null si rien n'est lisible. */
 const numerosDe=k=>Number.isInteger(k)?[k]:typeof k==='string'&&k.length<2000&&/^\d+(:\d+)?(\+\d+(:\d+)?)*$/.test(k)?k.split('+').map(x=>parseInt(x,10)):null;
 function controler(d,bats,signaler=()=>{}){
  if(!d||d.format!==FORMAT||!Array.isArray(d.variantes)||!d.variantes.length||d.variantes.length>200)return signaler(),null;
  const V=tous(d.variantes,v=>{
   if(!v||!ident(v.id)||!texte(v.nom,60)||!v.nom.trim()||!Array.isArray(v.plans))return null;
   const plans=[];
   for(const p of v.plans){const l=p&&numerosDe(p.bat);if(l&&!l.every(n=>bats.includes(n)))continue;const q=l&&!plans.some(x=>x.bat===p.bat)?plan(p,p.bat,signaler):null;if(q)plans.push(q);else signaler()}
   return{id:v.id,nom:v.nom,plans};
  });
  if(!V||new Set(V.map(v=>v.id)).size!==V.length)return signaler(),null;
  return{format:FORMAT,active:V.some(v=>v.id===d.active)?d.active:V[0].id,nid:Number.isInteger(d.nid)&&d.nid>0?d.nid:1e6,variantes:V};
 }

 const api={creer,baseDe,murees,muree,controler,suivre,neuf,vide,copie,pareil,repere,local,niveaux,contour,dessine,enParking,occupe,estSous,renumeroter,lireNiv,mettreNiv,contourDe,TYPES,LISTES};
 if(node)module.exports=api;
 else root.PlanProjet=api;
})(typeof window==='undefined'?globalThis:window);
