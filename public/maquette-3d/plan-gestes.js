/* Les gestes, les boutons et le clavier du mode Plan 2D. Chargé après tous les autres fichiers du plan. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr}=M,{P,scene,vue,niv}=T,C=window.PlanCalculs,L=window.PlanProjet;
 const {add,sub,dot,cro,lg,mil,pied,dans,aire}=window.MaquetteGeometrie,{EPAIS,sens,long,surMur}=C;
 const NOMS={lit:'Lit',canape:'Canapé',table:'Table',cuisine:'Cuisine',baignoire:'Baignoire',douche:'Douche',wc:'WC',lavabo:'Lavabo',placard:'Placard',escalier:'Escalier',escalierm:'Escalier',ascenseur:'Ascenseur'};
 const OUVERTURES={porte:['Porte',.83],fenetre:['Fenêtre',1.4],coulissante:['Porte coulissante',.9],ouvert:['Garde-corps',3],parking:['Porte de parking',window.PlanParking.PORTE],grille:['Ouverture grillagée',window.PlanParking.GRILLE]},BALCON={l:3.4,p:1.5};
 const {lire:nombre}=window.MaquetteProjet;

 const pos=e=>{const r=scene.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 const rond=(x,p=.05)=>Math.round(x/p)*p;
 /* Accrocher un point : coins, puis murs, puis tous les 5 cm. Depuis un départ, rester d'équerre avec le bâtiment
  * ou avec le mur touché, même en biais. libre (touche Alt) : aucune équerre. */
 function accroche(q,de,libre,direction){
  const p=T.pl(q),t=12/vue.k,murs=T.lu.murs;
  if(de&&!libre){
   const d=sub(p,de),axes=[[1,0],...murs.filter(m=>surMur(de,m)).map(sens),...(direction?[direction]:[])].flatMap(u=>[u,[-u[1],u[0]]]).flatMap(u=>[u,[-u[0],-u[1]]]);
   const u=axes.reduce((a,b)=>dot(b,d)>dot(a,d)+1e-6?b:a),L=dot(u,d);let r=rond(L),best=t;
   for(const m of murs){const v=sub(m.b,m.a),k=cro(u,v);if(Math.abs(k)<1e-6)continue;const w=sub(m.a,de),a=cro(w,v)/k,s=cro(w,u)/k;if(a>.05&&s>-.01&&s<1.01&&Math.abs(a-L)<best){best=Math.abs(a-L);r=a}}
   return add(de,u,r);
  }
  let m=null;for(const w of murs)for(const s of [w.a,w.b]){const d=lg(sub(s,p));if(d<t&&(!m||d<m.d))m={d,p:s}}
  if(m)return m.p.slice();
  for(const w of murs){const f=pied(p,w.a,w.b);if(f.t<0||f.t>1)continue;const d=lg(sub(f.p,p));if(d<Math.max(t,EPAIS[w.type]/2)&&(!m||d<m.d))m={d,p:add(w.a,sens(w),rond(f.t*long(w)))}}
  return m?m.p:[rond(p[0]),rond(p[1])];
 }

 /* ---------- souris, doigts et molette ---------- */
 const GLISSER=['mur','bout','ouv','balcon','meuble'],APPUI={},SURVOL={}; // APPUI et SURVOL : outils qui se tirent, et ceux qui montrent d'avance ce qu'ils vont poser
 const murSous=(q,facade)=>{const p=T.pl(q);let m=null;for(const w of T.lu.murs){if(facade&&!T.facade(w.id))continue;const f=pied(p,w.a,w.b);if(f.t<0||f.t>1)continue;const d=lg(sub(f.p,p));if(d<Math.max(16/vue.k,EPAIS[w.type]/2)&&(!m||d<m.d))m={d,w,t:f.t*long(w)}}return m};
 const pieceSous=q=>{const p=T.pl(q);return T.lu.pieces.find(x=>x.net.some(r=>aire(r)>0&&dans(p,r))&&!x.net.some(r=>aire(r)<0&&dans(p,r)))};
 /* Garder une porte, une fenêtre ou un balcon dans la longueur de son mur. */
 const borner=(o,m)=>{const l=long(m),b=o.l/2+(m.type==='facade'?.15:.05);o.d=Math.max(b,Math.min(l-b,o.d))};
 const doigts=new Map();let g=null;
 scene.addEventListener('contextmenu',e=>e.preventDefault());
 scene.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,#saisie2'))return;fermerSaisie(true);
  const q=pos(e);doigts.set(e.pointerId,q);try{scene.setPointerCapture(e.pointerId)}catch{}
  if(doigts.size===2){if(g?.type==='tirer'&&g.bouge)T.abandonner();if(g?.type==='outil'&&g.bouge)g.f.lacher(q,true);const [a,b]=[...doigts.values()];g={type:'pince',d:lg(sub(a,b)),m:mil(a,b)};return}
  if(doigts.size>2)return;
  const c=e.target.closest('[data-k]'),k=c?.dataset.k,i=c?.dataset.i;g={type:'vue',q0:q,q,k,i,bouge:false,bouton:e.button};
  if(e.button===1||e.button===2)return;
  const f=APPUI[T.outil]?.(q,g,e);if(f)return void Object.assign(g,{type:'outil',f});
  if(T.outil==='choisir'&&GLISSER.includes(k)&&!(k==='mur'&&T.facade(i)))Object.assign(g,{type:'tirer',p:T.pl(q)});
 });
 scene.addEventListener('pointermove',e=>{
  const q=pos(e);if(doigts.has(e.pointerId))doigts.set(e.pointerId,q);
  if(!g){
   if(T.trait){T.trait.b=accroche(q,T.trait.a,e.altKey);T.dessiner()}
   else if(T.mesure&&!T.mesure.fini){T.mesure.b=accroche(q);T.dessiner()}
   else SURVOL[T.outil]?.(q,e);
   return;
  }
  if(g.type==='pince'){
   if(doigts.size<2)return;const [a,b]=[...doigts.values()],d=lg(sub(a,b)),m=mil(a,b);
   vue.x+=m[0]-g.m[0];vue.y+=m[1]-g.m[1];T.zoomer(d/(g.d||1),m);g.d=d;g.m=m;return;
  }
  if(!g.bouge&&lg(sub(q,g.q0))<4)return;
  if(g.type==='vue'){vue.x+=q[0]-g.q[0];vue.y+=q[1]-g.q[1];g.q=q;g.bouge=true;T.dessiner();return}
  if(g.type==='outil'){g.bouge=true;g.f.bouger(q,e);return}
  if(!g.bouge){
   g.bouge=true;T.debut();if(g.k!=='bout'&&g.k!=='pivot'&&!T.pris(g.k,g.i))T.sel={k:g.k,id:g.i};
   const o=T.trouver();if(!o)return;g.o=JSON.parse(JSON.stringify(o));
   if(g.k==='mur'){const u=sens(o);g.n=[-u[1],u[0]];g.fait=0}
  }
  const o=T.trouver();if(!o||!g.o)return;
  TIRER[g.k](o,sub(T.pl(q),g.p),q,e,g);T.tout();
 });
 /* Déplacer un élément. o : l'élément, v : chemin parcouru en mètres depuis le départ, q : le doigt à l'écran. */
 const TIRER={
  /* Un mur entraîne ceux qui s'y accrochent. Il avance par petits pas et s'arrête avant d'écraser une pièce. */
  mur(o,v){
   const but=rond(dot(v,g.n));
   while(Math.abs(but-g.fait)>1e-6){
    const s=Math.sign(but-g.fait)*Math.min(.2,Math.abs(but-g.fait));
    if(!pousser(g.i,s))break;g.fait+=s;
   }
  },
  /* Allonger, raccourcir ou tourner un mur par un bout. */
  bout(o,v,q,e){
   const k=g.i,de=k==='a'?o.b:o.a,w=accroche(q,de,e.altKey,sens(g.o));if(lg(sub(w,de))<.2)return;
   if(k==='a'){const d=long(o)-lg(sub(o.b,w));for(const x of niv().ouvertures)if(x.mur===o.id)x.d-=d}
   o[k]=w;T.relire();
  },
  ouv:lelong,balcon:lelong,
  meuble(o,v){o.p=[rond(g.o.p[0]+v[0]),rond(g.o.p[1]+v[1])]}
 };
 function lelong(o,v){const m=T.murDe(o);if(m){const d=o.d,avant=T.muree(o);o.d=rond(g.o.d+dot(v,sens(m)));borner(o,m);if(!avant&&T.muree(o)){o.d=d;T.dire(T.refusMure({...o,d:g.o.d+dot(v,sens(m))})||'')}}}
 /* Pousser un mur de d mètres. Rend false, sans rien changer, si une pièce disparaissait ou se coupait en deux. */
 function pousser(id,d){
  const n=niv(),mem=JSON.stringify(n),nb=T.lu.pieces.length;
  C.pousserMur(n,id,d);T.relire();
  if(!T.lu.perdues.length&&T.lu.pieces.length===nb){T.recaler();return true}
  L.mettreNiv(T.plan,T.iv,JSON.parse(mem));T.relire();return false;
 }
 function lacher(e){
  doigts.delete(e.pointerId);if(!g)return;const f=g,q=pos(e);
  if(f.type==='pince'){if(!doigts.size)g=null;return}
  g=null;
  T.guides=null;
  if(f.type==='outil'&&f.bouge){f.f.lacher(q,e.type==='pointercancel');return}
  if(f.type==='tirer'&&f.bouge){if(e.type==='pointercancel')T.abandonner();else{T.relire();T.fin()}return}
  if(f.bouge||f.bouton||e.type==='pointercancel')return;
  CLIC[T.outil](q,f,e);
 }
 scene.addEventListener('pointerleave',()=>{if(!g&&T.fantome){T.fantome=null;T.dessiner()}});
 scene.addEventListener('pointerup',lacher);scene.addEventListener('pointercancel',lacher);
 scene.addEventListener('wheel',e=>{e.preventDefault();T.zoomer(Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.0015),pos(e))},{passive:false});

 /* Ce que fait un clic avec chaque outil. q : le point à l'écran, f : ce qui était dessous. */
 function tracer(q,f,e){
  if(!T.trait){T.trait={a:accroche(q),b:null};T.dessiner();return}
  const a=T.trait.a,b=accroche(q,a,e.altKey);if(lg(sub(b,a))<.15)return;
  const touche=T.lu.murs.some(m=>surMur(b,m));
  T.faire(n=>n.murs.push({id:P.id('m'),type:T.outil,a,b}));
  T.trait=touche?null:{a:b,b:null};T.dessiner(); // un mur qui en touche un autre est fini ; sinon le suivant en repart
 }
 const CLIC={
  choisir(q,f,e){if(e.shiftKey&&T.ajouter(f.k,f.i))return;if(f.k==='ecart')saisir(+f.i);else if(f.k!=='bout'&&f.k!=='pivot')T.choisir(f.k||null,f.i)},
  cloison:tracer,mur:tracer,
  mesurer(q){if(!T.mesure||T.mesure.fini)T.mesure={a:accroche(q),b:null};else{T.mesure.b=accroche(q);T.mesure.fini=true}T.dessiner()},
  porte:percer,fenetre:percer,parking:percer,grille:percer,
  balcon(q){
   const m=murSous(q,true);if(!m)return T.dire('Cliquer sur un mur de façade.');
   const u=sens(m.w),devant=T.lu.pieces.find(x=>dans(add(add(m.w.a,u,m.t),[-u[1],u[0]],.8),x.face))?.t.log;
   poser('balcons','balcon',m,{mur:m.w.id,d:m.t,...BALCON,log:devant&&devant!=='commun'?devant:null});
  },
  logement(q){
   const p=pieceSous(q);if(!p)return;
   if(!T.actif){const l=niv().logements.find(x=>x.id===p.t.log);return l?completer(l):nouveau(p.t)}
   if(!T.habitable(p.t))return T.dire(OUVERT);
   const a=T.actif;T.faire(()=>{fermee(p.t);p.t.log=p.t.log===a?null:a});T.sel={k:'log',id:a};T.tout();
  }
 };
 for(const t in NOMS)CLIC[t]=q=>{
  if(!pieceSous(q))return T.dire('Cliquer à l’intérieur du bâtiment.');
  const id=P.id('x');T.faire(n=>n.meubles.push({id,type:t,p:T.pl(q).map(x=>rond(x)),rot:0}));$('c_mob').checked=true;T.sel={k:'meuble',id};T.prendre('choisir');T.tout();
 };
 function percer(q){
  const t=T.outil,m=murSous(q,t!=='porte');if(!m)return T.dire(t==='porte'?'Il n’y a pas de mur ici. Cliquer sur un mur.':'Cliquer sur un mur de façade.');
  poser('ouvertures','ouv',m,{type:t,mur:m.w.id,d:m.t,l:OUVERTURES[t][1],cote:cro(sens(m.w),sub(T.pl(q),m.w.a))>=0?1:-1,charn:0});
 }
 /* Poser une ouverture ou un balcon sur un mur, puis le choisir. */
 function poser(liste,k,m,o){
  if(o.l+.3>long(m.w))return T.dire('Ce mur est trop court.');
  o.id=P.id('o');borner(o,m.w);const refus=T.refusMure(o);if(refus)return T.dire(refus);T.faire(n=>n[liste].push(o));T.sel={k,id:o.id};T.prendre('choisir');T.tout();
 }

 /* ---------- logements ---------- */
 /* Dans un rez-de-chaussée en parking, un logement prend une pièce fermée par des murs, jamais la partie où roulent les voitures. */
 const OUVERT='Ici, c’est le parking. Trace d’abord des murs pour fermer une pièce, puis reprends l’outil « Logement ».',fermee=o=>{if(o.nom&&T.enParking()&&window.PlanParking.estParking(o))o.nom='Pièce'};
 /* Un nouveau logement, qui commence par la pièce ou le balcon o. */
 function nouveau(o,suite=true){
  if(!T.habitable(o))return T.dire(OUVERT);
  const l={id:P.id('l'),nom:P.numero(niv(),T.iv)};
  T.faire(n=>{fermee(o);n.logements.push(l);o.log=l.id;T.actif=l.id});
  if(suite){if(T.outil!=='logement')T.prendre('logement');T.actif=l.id;T.sel={k:'log',id:l.id};T.tout();T.dire('Logement '+l.nom+' créé : cliquer sur ses autres pièces.')}
 }
 function completer(l){
  if(T.outil!=='logement')T.prendre('logement');T.actif=l.id;T.sel={k:'log',id:l.id};T.tout();T.dire('Logement '+l.nom+' : cliquer sur les pièces à ajouter ou à retirer.');
 }

 /* ---------- saisie d'une distance exacte de part et d'autre d'un mur ---------- */
 const IMPOSSIBLE='Cette distance n’est pas possible ici. L’ancienne est conservée.';
 let champ=null;
 function saisir(i){
  const m=T.trouver(),e=m&&T.ecarts(m)[i];if(!e)return;const q=mil(T.ec(add(e.c,e.n,e.e)),T.ec(add(e.c,e.n,e.e+e.net)));
  champ=document.createElement('input');champ.id='saisie2';champ.inputMode='decimal';champ.autocomplete='off';champ.value=fr(e.net);champ.setAttribute('aria-label','Distance, en mètres');
  champ.style.left=q[0]+'px';champ.style.top=q[1]+'px';champ.ecart=e;champ.mur=m.id;scene.append(champ);champ.focus();champ.select();
  champ.onkeydown=x=>{x.stopPropagation();if(x.key==='Enter')fermerSaisie(true);if(x.key==='Escape')fermerSaisie(false)};champ.onblur=()=>fermerSaisie(true);
 }
 function fermerSaisie(ok){
  const c=champ;if(!c)return;champ=null;const e=c.ecart,texte=c.value;c.remove();if(!ok||texte===fr(e.net))return;
  const v=nombre(texte);if(v===null||v<.3)return T.dire(IMPOSSIBLE);
  T.debut();const bon=pousser(c.mur,(e.net-v)*e.s);T.fin();if(!bon)T.dire(IMPOSSIBLE);
 }

 /* ---------- panneau ---------- */
 const tourner=o=>T.faire(()=>{o.rot=(o.rot+90)%360});
 const BOUTONS={
  q_3d:()=>T.fermer(),q_suppr:()=>T.supprimer(),q_tourner:tourner,
  q_cote:o=>T.faire(()=>{o.cote*=-1}),q_charn:o=>T.faire(()=>{o.charn=o.charn?0:1}),
  q_dup(o){const id=P.id('x');T.faire(n=>n.meubles.push({...o,id,p:add(o.p,[.6,-.6])}));T.choisir('meuble',id)},
  q_pres:o=>T.approcher(o.id),q_pieces:completer,
  q_ok(o){T.sel=null;T.prendre('choisir');T.choisir(niv().logements.includes(o)?'log':null,o.id)}
 };
 $('props2d').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.va!==undefined){if(T.outil==='logement')T.prendre('choisir');return T.choisir(b.dataset.va||null,b.dataset.i)}
  if(b.dataset.onglet)return T.basculer(b.dataset.onglet);
  if(b.dataset.vers)return T.copier(T.iv,+b.dataset.vers);
  if(b.dataset.depuis)return T.copier(+b.dataset.depuis,T.iv);
  BOUTONS[b.id]?.(T.trouver());
 });
 const nommer=(o,t)=>{const x=t.trim().slice(0,60);if(x)T.faire(()=>{o.nom=x});else T.tout()};
 const refuser=t=>{T.tout();T.dire(t)};
 const CHAMPS={
  q_type(o,t){T.faire(()=>{o.type=t})},q_nom:nommer,q_usage:nommer,
  q_log(o,t){
   if(t&&t!=='commun'&&T.sel.k==='piece'&&!T.habitable(o))return refuser(OUVERT);
   if(t!=='+')return T.faire(()=>{if(t)fermee(o);o.log=t||null});
   // Un logement se compose de pièces : pour un balcon, prendre celle qui est juste derrière la façade.
   if(T.sel.k==='piece')return nouveau(o);
   const m=T.murDe(o),u=sens(m),p=T.lu.pieces.find(x=>dans(add(add(m.a,u,o.d),[-u[1],u[0]],.8),x.face));if(!p||p.t.log)return refuser('La pièce derrière ce balcon appartient déjà à un logement ou aux communs.');
   nouveau(p.t,false);T.faire(()=>{o.log=T.actif});completer(niv().logements.find(l=>l.id===o.log));
  },
  q_l(o,t){const m=T.murDe(o),v=nombre(t);if(v===null||v<.4||v+.3>long(m))return refuser('Cette largeur n’est pas possible sur ce mur. L’ancienne est conservée.');T.faire(()=>{o.l=v;borner(o,m)})},
  q_p(o,t){const v=nombre(t);if(v===null||v<.5||v>5)return refuser('La profondeur va de 0,50 à 5 m. L’ancienne est conservée.');T.faire(()=>{o.p=v})}
 };
 $('props2d').addEventListener('change',e=>{const o=T.trouver();if(o)CHAMPS[e.target.id]?.(o,e.target.value)});
 $('total2d').addEventListener('change',e=>{if(e.target.id==='q_bat')T.changerBatiment(window.MaquetteSeparer.cle(M.projet.unites().find(o=>String(window.MaquetteSeparer.cle(o))===e.target.value)))});

 /* ---------- outils et bandeau ---------- */
 document.querySelector('.outils2d').addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(!b)return;if(b.dataset.o!=='choisir')T.sel=null;T.prendre(b.dataset.o);T.tout()});
 $('etages').addEventListener('click',e=>{const b=e.target.closest('button');if(b)T.changerNiveau(+b.dataset.iv)});
 for(const c of ['c_cotes','c_surf','c_mob','c_log'])if($(c))$(c).onchange=T.dessiner;
 $('annuler2').onclick=T.annuler;$('retablir2').onclick=T.retablir;
 $('stop2').onclick=()=>{T.prendre('choisir');T.tout()};
 $('z2plus').onclick=()=>T.zoomer(1.25);$('z2moins').onclick=()=>T.zoomer(.8);$('cadrer2').onclick=T.cadrer;
 $('v2d').onclick=()=>T.ouvert?T.fermer():T.ouvrir();
 /* Depuis la 3D : cliquer sur un niveau du tableau ouvre son plan. */
 $('props').addEventListener('click',e=>{const l=e.target.closest('.niveaux tbody tr');if(l)T.ouvrir(+l.dataset.iv)});

 /* ---------- clavier : en 2D, aucun raccourci n'atteint la 3D cachée ---------- */
 function touche(e,k,c){
  if(c&&k==='z')return e.shiftKey?T.retablir:T.annuler;
  if(c&&k==='y')return T.retablir;
  if(c||e.altKey)return null;
  if(k==='delete'||k==='backspace')return T.supprimer;
  if(k==='escape')return()=>{if(T.fermerMenu())return;if(T.trait||T.mesure){T.trait=T.mesure=null;T.dessiner()}else{T.sel=null;T.prendre('choisir');T.tout()}};
  const autre=T.clavierParking(k,e);if(autre)return autre;
  const o=T.sel?.k==='meuble'&&T.trouver(),pas={arrowleft:[-.05,0],arrowright:[.05,0],arrowup:[0,.05],arrowdown:[0,-.05]}[k];
  if(o&&k==='r')return()=>tourner(o);
  if(o&&pas&&!e.target.closest?.('button'))return()=>T.faire(()=>{o.p=add(o.p,pas)});
  return null;
 }
 addEventListener('keydown',e=>{
  if(!T.ouvert||e.target.closest?.('input,select,textarea'))return; // un champ garde ses touches
  e.stopImmediatePropagation();
  const f=touche(e,e.key.toLowerCase(),e.ctrlKey||e.metaKey);if(f){e.preventDefault();f()}
 },true);
 new ResizeObserver(()=>{if(T.ouvert)T.cadrer()}).observe(scene);

 Object.assign(T,{fermerSaisie,NOMS,OUVERTURES,BOUTONS,CHAMPS,CLIC,TIRER,GLISSER,APPUI,SURVOL,refuser,rond,pieceSous,nombre});
})();
