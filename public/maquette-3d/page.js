/* La page : mise à jour de l'écran, boutons, clavier et démarrage. Chargé en dernier. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,oeil}=M;
 const {add,tour}=window.MaquetteGeometrie;
 const {etat:E,choisi,axe,valider,annuler,retablir,prendre,dupliquer,supprimer}=M.projet;

 M.maj=()=>{
  if(!A.monde)return;
  M.construire();M.panneau();A.sale=true;
  $('annuler').disabled=!E.hist.length;$('retablir').disabled=!E.futur.length;
  document.querySelectorAll('.outils button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.outil===E.outil&&!E.trace||!!E.trace&&b.dataset.trace===E.trace.kind));
  M.bandeau();M.placer();M.dessiner();
 };
 M.finirTrace=()=>{if(!M.projet.finirTrace())$('aide').textContent='Les côtés de cette forme se croisent, ou elle est trop petite. Annuler un point avec Retour arrière.'};

 /* ---------- panneau ---------- */
 const CHAMPS={nom:'nom',p_toit:'toit',p_h1:'h1',p_h:'h',p_ret:'ret',p_pente:'pente',p_z0:'z0',p_ang:'ang'};
 $('props').addEventListener('change',e=>{
  const t=e.target;if(!choisi())return;
  if(!M.projet.regler(t.dataset.k!==undefined?+t.dataset.k:CHAMPS[t.id],t.value))$('aide').textContent='Cette valeur n\'est pas possible ici. L\'ancienne est conservée.';
 });
 $('props').addEventListener('click',e=>{
  const o=choisi(),i=e.target.closest('button')?.id;if(!o||!i)return;
  if(i==='np')M.projet.niveaux(o,1);
  if(i==='nm')M.projet.niveaux(o,-1);
  if(i==='dupli')dupliquer();
  if(i==='suppr')supprimer();
  if(i==='couper')prendre(E.outil==='couper'?'choisir':'couper');
 });

 /* ---------- outils et bandeau ---------- */
 document.querySelector('.outils').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||!A.monde)return;
  if(b.dataset.forme)M.projet.poser(b.dataset.forme,oeil.c);
  else if(b.dataset.trace)prendre('tracer',b.dataset.trace);
  else prendre(b.dataset.outil);
 });
 $('finir').onclick=M.finirTrace;$('stop').onclick=()=>prendre('choisir');
 $('annuler').onclick=annuler;$('retablir').onclick=retablir;
 for(const c of ['c_bat','c_rec','c_ter','c_tout'])$(c).onchange=()=>{A.sale=true};
 M.boutonsVue=()=>{for(const [i,m] of [['v3d','3d'],['vplan','plan'],['vface','face']])$(i).setAttribute('aria-pressed',oeil.mode===m)};
 const voir=v=>{Object.assign(oeil,v);M.boutonsVue();M.cadrer();M.maj()};
 $('v3d').onclick=()=>voir({mode:'3d',ortho:false,pol:.92,az:axe()+.65});
 $('vplan').onclick=()=>voir({mode:'plan',ortho:true,pol:.0001,az:axe()});
 $('vface').onclick=()=>{oeil.face=oeil.mode==='face'?(oeil.face+1)%4:0;voir({mode:'face',ortho:true,pol:Math.PI/2,az:axe()+oeil.face*Math.PI/2})};
 $('vide').onclick=M.projet.vider;
 $('exemple').onclick=()=>{M.projet.exemple();M.cadrer()};
 $('zplus').onclick=()=>M.zoomer(.8);$('zmoins').onclick=()=>M.zoomer(1.25);$('cadrer').onclick=M.cadrer;

 /* ---------- clavier ---------- */
 addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea'))return;
  const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(c&&k==='z'){e.preventDefault();e.shiftKey?retablir():annuler()}
  else if(c&&k==='y'){e.preventDefault();retablir()}
  else if(c&&k==='d'){e.preventDefault();dupliquer()}
  else if(k==='escape')prendre('choisir');
  else if(k==='enter'&&E.trace&&!e.target.closest('button'))M.finirTrace();
  else if(k==='backspace'&&E.trace){e.preventDefault();E.trace.pts.pop();M.bandeau();A.sale=true}
  else if((k==='delete'||k==='backspace')&&!E.trace){e.preventDefault();supprimer()}
  else if(k.startsWith('arrow')&&choisi()&&choisi().kind!=='terrain'&&!e.target.closest('button')){
   e.preventDefault();
   const o=choisi(),w=axe(),p=e.shiftKey?1:.1,d={arrowleft:[-p,0],arrowright:[p,0],arrowup:[0,p],arrowdown:[0,-p]}[k];
   o.pts=o.pts.map(a=>add(a,tour(d,w)));valider();
  }
 });

 /* ---------- démarrage ---------- */
 M.projet.reprendre();
 if(!window.THREE)$('aide').textContent="La 3D n'a pas pu se charger. Recharger la page.";
 else if(M.demarrer3D()){M.maj();M.cadrer()}
})();
