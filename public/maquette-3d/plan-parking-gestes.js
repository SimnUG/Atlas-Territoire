/* Poser, déplacer, tourner, dupliquer et régler les places, les rampes et les poteaux. Chargé après plan-gestes.js. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{P,niv,contour,rond}=T,S=window.PlanParking,K=window.MaquetteCalculs,L=window.PlanProjet;
 const {add,sub,lg,dot}=window.MaquetteGeometrie,SORTES=['place','rampe','poteau'],LISTES=T.LISTES;
 const {dimensions}=M.projet,rampes=()=>T.rampes().map(x=>x.e),nb=(n,un,des)=>n+' '+(n>1?des:un);
 /* Une rampe avec sa longueur, qui dépend de la hauteur du sous-sol. */
 const plein=e=>'pente' in e?{...e,L:S.longueurRampe(K.hautSous(T.objet()),e.pente)}:e;
 const enListe=o=>Array.isArray(o)?o:[o],enParking=()=>L.enParking(niv());

 /* ---------- choisir à plusieurs ---------- */
 const choisir=l=>{T.sel=!l.length?null:l.length===1?l[0]:{k:'lot',l};document.querySelector('.fiche2d').scrollTop=0;T.tout()},de=(k,l)=>l.map(e=>({k,id:e.id}));
 const encours=()=>T.sel?.k==='lot'?T.sel.l:SORTES.includes(T.sel?.k)?[T.sel]:[];
 /* Maj et clic : ajouter un élément à la sélection, ou l'en retirer. */
 T.ajouter=(k,id)=>{
  if(!SORTES.includes(k))return false;const l=encours().map(({k,id})=>({k,id})),i=l.findIndex(x=>x.k===k&&x.id===id);
  if(i<0)l.push({k,id});else l.splice(i,1);choisir(l);return true;
 };
 /* Maj et glisser dans le vide : choisir ce qui est dans le cadre. */
 T.APPUI.choisir=(q0,g,e)=>!e.shiftKey||!enParking()||T.GLISSER.includes(g.k)&&g.k!=='mur'?null:{
  bouger(q){T.cadre=[q0,q];T.dessiner()},
  lacher(q,annule){
   T.cadre=null;if(annule)return T.dessiner();const x=[q0[0],q[0]].sort((a,b)=>a-b),y=[q0[1],q[1]].sort((a,b)=>a-b),n=niv(),dans=e=>{const p=T.ec(e.p);return p[0]>=x[0]&&p[0]<=x[1]&&p[1]>=y[0]&&p[1]<=y[1]};
   const l=[...de('place',n.places.filter(dans)),...de('poteau',n.poteaux.filter(dans)),...de('rampe',rampes().filter(dans))];choisir(l);if(!l.length)T.dire('Rien dans ce cadre.');
  }
 };

 /* ---------- déplacer et tourner ---------- */
 T.GLISSER.push(...SORTES,'pivot');
 /* L'élément tenu s'aimante à ce qui l'entoure, les autres suivent. Alt : sans aimant. */
 function deplacer(o,v,q,e,g){
  const l=enListe(o),base=enListe(g.o);
  if(!g.formes){g.formes=S.formes(niv(),T.lu,rampes(),new Set(l.map(x=>x.id)));g.tete=Math.max(0,l.findIndex(x=>x.id===g.i))}
  const b=base[g.tete];let p=[rond(b.p[0]+v[0]),rond(b.p[1]+v[1])];T.guides=null;
  if(!e.altKey){const r=S.aimanter({...plein(b),p},g.formes,Math.min(.5,12/T.vue.k));p=r.p;T.guides=r.guides}
  const d=sub(p,b.p);l.forEach((x,i)=>{x.p=add(base[i].p,d)});
 }
 for(const k of SORTES)T.TIRER[k]=deplacer;
 const milieu=l=>l.reduce((s,e)=>add(s,e.p,1/l.length),[0,0]);
 /* La poignée qui tourne : devant l'élément choisi, ou au-dessus du groupe. */
 T.pivot=()=>{
  if(T.outil!=='choisir'||!encours().length)return null;const o=T.trouver();if(!o)return null;
  const l=enListe(o).map(plein),c=milieu(l),w=(l.length>1?l[0].rot:T.deg(l[0]))*Math.PI/180,d=[-Math.sin(w),Math.cos(w)];
  return{c,q:add(c,d,Math.max(...l.flatMap(S.coins).map(q=>dot(sub(q,c),d)))+28/T.vue.k)};
 };
 const mod=(a,n)=>((a%n)+n)%n;
 /* Par pas de 15°, ou parallèle à une façade. Alt : librement. */
 function cran(w,libre){
  if(libre)return Math.round(w);const f=S.directions(contour()).flatMap(d=>[0,1,2,3].map(i=>d*180/Math.PI+90*i)).map(a=>w+mod(a-w+180,360)-180).sort((a,b)=>Math.abs(a-w)-Math.abs(b-w))[0];
  return f!==undefined&&Math.abs(f-w)<6?f:Math.round(w/15)*15;
 }
 T.TIRER.pivot=(o,v,q,e,g)=>{
  const l=enListe(o),base=enListe(g.o);g.c??=milieu(base);const a=p=>{const d=sub(p,g.c);return Math.atan2(d[1],d[0])*180/Math.PI},w=a(T.pl(q))-a(g.p),de=l.length>1?0:T.deg(base[0]),tour=cran(de+w,e.altKey)-de;
  S.tournerLot(base,tour,g.c).forEach((n,i)=>{l[i].p=n.p;l[i].rot=n.rot});T.dire('Angle : '+Math.round(mod(l.length>1?tour:de+tour,360))+'°. Alt : tourner librement.');
 };
 const tourner=o=>T.faire(()=>{const l=enListe(o);S.tournerLot(l,90).forEach((n,i)=>{l[i].p=n.p;l[i].rot=n.rot})});

 /* ---------- poser ---------- */
 const PIED='Cliquer à l’intérieur du parking.';
 /* Ce que l'outil en cours poserait au point p. */
 const PROPOSER={
  place:p=>S.poserPlace(p,taille(false),niv(),T.lu,rampes()),pmr:p=>S.poserPlace(p,taille(true),niv(),T.lu,rampes()),
  poteau(p){const e={p:[rond(p[0]),rond(p[1])],rot:mod((S.directions(contour())[0]||0)*180/Math.PI,90),l:S.POTEAU,L:S.POTEAU};return{...e,p:S.aimanter(e,S.formes(niv(),T.lu,rampes()),.35).p}},
  rampe:p=>S.poserRampe(p,plein({l:S.RAMPE.l,pente:S.RAMPE.pente}),niv(),contour(),T.lu,rampes())
 };
 function taille(pmr){const d=dimensions();return pmr?{l:S.PMR.large,L:Math.max(S.PMR.long,d.long),pmr:true}:{l:d.large,L:d.long}}
 const etat=e=>S.controler({...niv(),places:[...niv().places,{...e,id:'?'}]},contour(),T.lu,rampes(),dimensions().allee).get('?');
 const survoler=(q)=>{
  const p=T.pl(q),o=T.outil,ici=o==='rampe'||T.pieceSous(q),e=ici&&PROPOSER[o](p);T.fantome=!e?null:o==='rampe'?{rampe:e}:o==='poteau'?{poteau:e}:{places:[{...e,etat:etat(e)}]};T.dessiner();
 };
 for(const o of ['place','pmr','poteau','rampe'])T.SURVOL[o]=survoler;
 const poserPlace=q=>{
  if(!T.pieceSous(q))return T.dire(PIED);const e={id:P.id('g'),...PROPOSER[T.outil](T.pl(q))},s=etat(e);T.faire(n=>n.places.push(e));T.fantome=null;T.sel={k:'place',id:e.id};T.tout();
  T.dire(s.ok?s.sansAllee?'Place posée, sans '+M.fr(dimensions().allee)+' m de circulation devant elle.':'Place posée. Cliquer pour en poser une autre, Échap pour arrêter.':'Cette place n’est pas comptée. '+s.raison);
 };
 Object.assign(T.CLIC,{
  place:poserPlace,pmr:poserPlace,
  poteau(q){if(!T.pieceSous(q))return T.dire(PIED);const e={id:P.id('g'),...PROPOSER.poteau(T.pl(q))};T.faire(n=>n.poteaux.push(e));T.fantome=null;T.sel={k:'poteau',id:e.id};T.tout()},
  /* Une rampe est rangée dans le niveau d'où elle part : posée sur le rez-de-chaussée, elle vient du niveau juste au-dessous.
   * Posée sur un rez-de-jardin sans sous-sol, elle en part. */
  rampe(q){
   const ici=T.sousTerre()||T.iv<0&&!T.dessous(),ou=ici?niv():T.dessous();if(ou&&!window.PlanProjet.enParking(ou))return T.dire('Une rampe relie deux niveaux. Juste en dessous, le RDJ n’est pas un parking.');if(!ou)return T.dire('Une rampe relie deux niveaux. Ajoute d’abord un sous-sol à ce bâtiment, dans la vue 3D.');
   const {L:long,...e}={id:P.id('g'),...PROPOSER.rampe(T.pl(q))};T.faire(()=>ou.rampes.push(e));T.sel={k:'rampe',id:e.id};T.prendre('choisir');T.tout();
   T.dire(T.dansTerrain({...e,L:long})?'Rampe posée. Tirer le point rose pour la tourner.':'Cette rampe dépasse du terrain. La déplacer ou la tourner avec le point rose.');
  },
  rangee:()=>T.dire('Glisser le long d’un mur pour poser une rangée.')
 });
 T.APPUI.rangee=q0=>{
  const a=T.pl(q0);let r={places:[]};
  return{
   bouger(q){r=S.tracerRangee(a,T.pl(q),niv(),contour(),T.lu,rampes(),dimensions());T.fantome={places:r.places,ligne:r.ligne};T.dire(nb(r.places.length,'place','places')+'.');T.dessiner()},
   lacher(q,annule){
    T.fantome=null;if(annule||!r.places.length){T.dessiner();return annule||T.dire('Aucune place ne tient ici. Tirer plus loin, ou commencer plus près d’un mur.')}
    const l=r.places.map(e=>({id:P.id('g'),...e}));T.faire(n=>n.places.push(...l));choisir(de('place',l));T.dire(nb(l.length,'place posée','places posées')+'. Glisser encore pour une autre rangée, Échap pour arrêter.');
   }
  };
 };

 /* ---------- fiche ---------- */
 const refus=t=>T.refuser(t+' L’ancienne valeur est conservée.');
 /* Garder le résultat d'un calcul : les places changées, par leur numéro. */
 const ecrire=l=>T.faire(n=>{const m=new Map(l.map(e=>[e.id,e]));n.places=n.places.map(e=>m.get(e.id)||e)});
 const changer=(o,f)=>ecrire(Array.isArray(o)?S.retailler(o,f):S.changerPlace(o,f,niv(),contour(),T.lu,rampes()));
 const sorte=()=>T.sel.k==='lot'?T.sel.l[0].k:T.sel.k;
 function dimension(o,t,champ,cle){
  const v=T.nombre(t),k=sorte(),[a,b]=k==='place'?K.LIMITES[champ]:k==='rampe'?[2.5,8]:[.1,2];if(v===null||v<a||v>b)return refus((champ==='long'?'La longueur':'La largeur')+' va de '+M.fr(a)+' à '+M.fr(b)+' m.');
  if(k==='place')changer(o,e=>({...e,[cle]:v}));else T.faire(()=>{for(const e of enListe(o))e[cle]=v});
 }
 Object.assign(T.CHAMPS,{
  q_pl:(o,t)=>dimension(o,t,'large','l'),q_plong:(o,t)=>dimension(o,t,'long','L'),
  q_pmr(o,t){if(!t)return;changer(o,({pmr,...e})=>({...e,...taille(t==='oui')}))},
  q_epi(o,t){if(t==='')return;const l=enListe(o);ecrire(S.rangees(l).flatMap(g=>S.pencher(g,+t)))},
  q_ang(o,t){const v=T.nombre(t);if(v===null||v<0||v>360)return refus('L’angle va de 0 à 360 degrés.');const l=enListe(o);T.faire(()=>S.tournerLot(l,v-l[0].rot).forEach((n,i)=>{l[i].p=n.p;l[i].rot=n.rot}))},
  q_pente(o,t){const v=T.nombre(t);if(v===null||v<3||v>30)return refus('La pente va de 3 à 30 %.');T.faire(()=>{o.pente=v})}
 });
 function dupliquer(o){
  const l=enListe(o),d=S.decalage(l.map(plein),niv(),contour(),T.lu,rampes(),dimensions().allee),x=T.sel.k==='lot'?T.sel.l:[T.sel],r=[];
  T.faire(n=>l.forEach((e,i)=>{const k=x[i].k,ou=k==='rampe'&&!n.rampes?.includes(e)?T.dessous():n,c={...e,id:P.id('g'),p:add(e.p,d)};ou[LISTES[k]].push(c);r.push({k,id:c.id})}));choisir(r);
 }
 Object.assign(T.BOUTONS,{
  q_ptourner:tourner,q_pdup:dupliquer,
  q_rangee(o){choisir(de('place',S.rangees(niv().places).find(g=>g.includes(o))))},q_toutes(){choisir(de('place',niv().places))}
 });
 T.choisirListe=choisir;

 /* ---------- clavier ---------- */
 T.clavierParking=(k,e)=>{
  const o=encours().length&&T.trouver();if(!o)return null;if(k==='r')return()=>tourner(o);
  const pas={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k];if(!pas||e.target.closest?.('button'))return null;
  return()=>T.faire(()=>{for(const x of enListe(o))x.p=add(x.p,pas,e.shiftKey?.5:.05)});
 };
})();
