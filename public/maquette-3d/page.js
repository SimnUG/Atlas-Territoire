/* La page : mise à jour de l'écran, boutons, clavier et démarrage. Chargé en dernier. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,oeil}=M;
 const {add,tour}=window.MaquetteGeometrie;
 const {etat:E,choisi,axe,valider,annuler,retablir,prendre,dupliquer,supprimer}=M.projet;

 /* L'adresse de la page suit la maquette ouverte : la recharger, ou la garder en favori, retrouve la bonne. */
 let ouverte=new URLSearchParams(location.search).get('maquette');
 function suivre(){
  if(!E.fiche||E.refus||E.fiche.id===ouverte)return;
  ouverte=E.fiche.id;history.replaceState(null,'',location.pathname+'?maquette='+ouverte);
 }
 M.maj=()=>M.relief.figer(toutRefaire);
 function toutRefaire(){
  suivre();if(E.refus&&$('refus').hidden)M.montrerFiche(true); // l'alerte ne doit pas rester cachée avec la fiche
  $('refus').hidden=!E.refus;
  if(!A.monde)return;
  M.construire();M.majRelief();M.panneau();M.couches();M.sources();A.sale=true;
  $('annuler').disabled=!E.hist.length;$('retablir').disabled=!E.futur.length;
  document.querySelectorAll('.outils :is([data-outil],[data-trace])').forEach(b=>b.setAttribute('aria-pressed',b.dataset.outil===E.outil&&!E.trace||!!E.trace&&b.dataset.trace===E.trace.kind));M.outilEnCours();
  $('droits').hidden=!E.trace&&E.outil!=='separer';$('droits').setAttribute('aria-pressed',E.droits);
  const sans=!M.projet.terrains().length;$('rester').disabled=sans;$('rester').title=sans?'Choisir d’abord les parcelles.':'Rien de ce que l’on dessine ne dépasse des limites';$('rester').setAttribute('aria-checked',!E.S.horsTerrain);$('resterNote').hidden=!sans;
  M.suivreQuestion();M.bandeau();if(E.dit){$('aide').textContent=E.dit;E.dit=null}M.placer();M.dessiner();
 }
 M.finirTrace=()=>{const r=M.projet.finirTrace();if(typeof r==='string')$('aide').textContent=r;else if(!r)$('aide').textContent='Les côtés de cette forme se croisent, ou elle est trop petite. Annuler un point avec Retour arrière.'};

 /* ---------- panneau ---------- */
 const CHAMPS={nom:'nom',p_largeur:'largeur',p_toit:'toit',p_h1:'h1',p_h:'h',p_ret:'ret',p_pente:'pente',p_z0:'z0',p_ang:'ang',p_ratio:'ratio',p_hs:'hs'},PLACES={p_large:'large',p_long:'long',p_allee:'allee'};
 const REFUS='Le ratio va de 0,50 à 1,00. L’ancien est conservé.';
 $('props').addEventListener('change',e=>{
  const t=e.target;if(!choisi())return;
  if(t.classList.contains('p_angles')){E.angles=t.checked;return}
  if(t.id==='p_chaque'){M.projet.retraitAttique(choisi(),t.checked);return}
  if(t.dataset.avec){M.choisirMeme(choisi(),M.projet.obj(+t.dataset.avec),t.value==='oui');return}
  if(t.dataset.cote!==undefined||t.closest('.aussi'))return; // la fiche d'un étage s'en occupe
  if(PLACES[t.id]){if(!M.projet.reglerPlaces(PLACES[t.id],t.value)){M.panneau();$('aide').textContent=M.refusPlaces(PLACES[t.id])}return}
  const bon=M.projet.regler(t.dataset.k!==undefined?+t.dataset.k:CHAMPS[t.id],t.value);
  if(typeof bon==='string')$('aide').textContent=bon;else if(!bon)$('aide').textContent=t.id==='p_ratio'?REFUS:t.id==='p_largeur'?'La largeur d’une voie va de 3 à 12 m. L’ancienne est conservée.':t.id==='p_hs'?'La hauteur d’un sous-sol va de 2,20 à 5 m. L’ancienne est conservée.':'Cette valeur n\'est pas possible ici. L\'ancienne est conservée.';
 });
 $('props').addEventListener('click',e=>{
  const o=choisi(),i=e.target.closest('button')?.id;if(!o||!i)return;
  if(i==='np')M.projet.niveaux(o,1);
  if(i==='nm')M.projet.niveaux(o,-1);
  if(i==='ap'||i==='am'){const refus=M.projet.hauts(o,i==='ap'?1:-1);if(refus)$('aide').textContent=refus}
  if(i==='sp'){M.projet.sousSols(o,1);if(!$('c_sous').checked)$('aide').textContent='Sous-sol ajouté. Pour le voir en 3D, cocher « Sous-sols » dans « Afficher ».'}
  if(i==='sm')M.projet.sousSols(o,-1);
  if(i==='dupli')dupliquer();
  if(i==='suppr')supprimer();
  if(i==='separer')prendre(E.outil==='separer'?'choisir':'separer');
  if(i==='couper')prendre(E.outil==='couper'?'choisir':'couper');
  if(i==='ratioProjet')M.projet.reprendreRatio();
  if(i==='fins')M.basculerFins();
  if(i==='niveaux'){M.tousNiveaux=!M.tousNiveaux;M.panneau()}
 });
 /* Ratio du projet : le bouton laisse la place à un champ. Entrée valide, Échap annule. */
 const montrerRatio=ouvert=>{$('ratio').hidden=ouvert;$('ratioSaisie').hidden=!ouvert};
 $('ratio').onclick=()=>{
  $('ratioAvis').hidden=true;montrerRatio(true);
  const c=$('p_projet');c.value=window.MaquetteCalculs.enRatio(M.projet.ratio());c.focus();c.select();
 };
 function fermerRatio(ok,clavier){
  if($('ratioSaisie').hidden)return;
  const refus=ok&&!M.projet.reglerRatio($('p_projet').value);
  montrerRatio(false);$('ratioAvis').textContent=refus?REFUS:'';$('ratioAvis').hidden=!refus;
  if(clavier)$('ratio').focus();
 }
 $('p_projet').onkeydown=e=>{if(e.key!=='Enter'&&e.key!=='Escape')return;e.preventDefault();fermerRatio(e.key==='Enter',true)};
 $('p_projet').onblur=()=>fermerRatio(true);

 /* ---------- outils et bandeau ---------- */
 document.querySelector('.outils').addEventListener('click',e=>{
  const b=e.target.closest('button:not(.bt)');if(!b||!A.monde)return;
  if(b.id==='droits'){E.droits=!E.droits;M.maj();return}
  if(b.id==='rester'){M.projet.resterDedans(!!E.S.horsTerrain);M.maj();return}
  if(!b.dataset.forme&&!b.dataset.trace&&!b.dataset.outil)return;
  if(b.dataset.forme)M.projet.poser(b.dataset.forme,oeil.c);
  else if(b.dataset.trace)prendre('tracer',b.dataset.trace);
  else prendre(b.dataset.outil);
 });
 $('finir').onclick=M.finirTrace;$('stop').onclick=()=>prendre('choisir');
 $('annuler').onclick=annuler;$('retablir').onclick=retablir;
 for(const c of ['c_bat','c_rec','c_ter','c_tout','c_poi','c_alt'])$(c).onchange=()=>{A.sale=true};
 $('c_sous').onchange=$('c_courbes').onchange=()=>M.maj();
 M.boutonsVue=()=>{for(const [i,m] of [['v3d','3d'],['vplan','plan'],['vface','face']])$(i).setAttribute('aria-pressed',oeil.mode===m)};
 const voir=v=>{Object.assign(oeil,v);M.boutonsVue();M.cadrer();M.maj()};
 $('v3d').onclick=()=>voir({mode:'3d',ortho:false,...M.regard()});
 $('vplan').onclick=()=>voir({mode:'plan',ortho:true,pol:.0001,az:axe()});
 $('vface').onclick=()=>{oeil.face=oeil.mode==='face'?(oeil.face+1)%4:0;voir({mode:'face',ortho:true,pol:Math.PI/2,az:axe()+oeil.face*Math.PI/2})};
 $('mes').onclick=()=>location.assign('/maquette-3d/terrain.html#maquettes');
 $('variante').onclick=()=>{
  if(!A.monde)return;
  dire(M.projet.variante()?'Copie ouverte : « '+B.nom(M.projet.complete())+' ». L’original reste dans « Mes maquettes ».':'La copie n’a pas pu être enregistrée dans ce navigateur.');
 };
 $('secours').onclick=$('secours2').onclick=()=>window.MaquetteBibliotheque.telecharger([M.projet.complete()]);
 $('zplus').onclick=()=>M.zoomer(.8);$('zmoins').onclick=()=>M.zoomer(1.25);$('cadrer').onclick=M.cadrer;

 /* ---------- clavier ---------- */
 addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea'))return;
  const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(M.perspective&&!(c&&(k==='z'||k==='y')))return; // dans la perspective, le clavier sert à marcher : il ne change pas le projet
  if(c&&k==='z'){e.preventDefault();e.shiftKey?retablir():annuler()}
  else if(c&&k==='y'){e.preventDefault();retablir()}
  else if(c&&k==='d'){e.preventDefault();dupliquer()}
  else if(k==='escape'){if(!M.lacherBande())prendre('choisir')}
  else if(k==='enter'&&E.trace&&!e.target.closest('button'))M.finirTrace();
  else if(k==='backspace'&&E.trace){e.preventDefault();E.trace.pts.pop();M.bandeau();A.sale=true}
  else if(M.projet.etage()&&(k==='delete'||k==='backspace'||k.startsWith('arrow')))dire('Choisir « Tout le bâtiment » pour le déplacer ou le supprimer.');
  else if((k==='delete'||k==='backspace')&&!E.trace){e.preventDefault();supprimer()}
  else if(k.startsWith('arrow')&&choisi()&&choisi().kind!=='terrain'&&!e.target.closest('button')){
   e.preventDefault();
   const o=choisi(),w=axe(),p=e.shiftKey?1:.1,d={arrowleft:[-p,0],arrowright:[p,0],arrowup:[0,p],arrowdown:[0,-p]}[k];
   const g=o.pts,l=M.projet.suite(o);M.projet.limiter(o,x=>M.projet.bouger(o,a=>add(a,x),g,l),[0,0],tour(d,w),true,true);valider();
  }
 });

 /* ---------- démarrage ---------- */
 const dire=t=>{$('aide').textContent=t};
 const PASSAGE='atlas-maquette-3d-ouvrir-v1',CHOIX='atlas-maquette-3d-choix-v1',B=window.MaquetteBibliotheque;
 const demandees=()=>(new URLSearchParams(location.search).get('parcelles')||'').split(',').filter(Boolean);
 /* Laissés par l'écran Parcelles : adresse postale, et maquette d'où l'on vient. */
 function passage(ids){
  try{const p=JSON.parse(sessionStorage.getItem(PASSAGE));if(B.perimetre(p.parcelles)===B.perimetre(ids))return p}catch{}
  return null;
 }
 /* Si l'on revient à la carte pour corriger le terrain, elle sait de quelle maquette il s'agit. */
 function prevenirLaCarte(){
  if(E.refus)return; // rien d'enregistré : recharger la page redemandera ce terrain
  try{const c=JSON.parse(sessionStorage.getItem(CHOIX));if(c)sessionStorage.setItem(CHOIX,JSON.stringify({...c,origine:E.fiche.id}));sessionStorage.removeItem(PASSAGE)}catch{}
 }
 async function lireTerrain(ids,code,centre){
  const r=await fetch('/api/maquette-3d/terrain?'+new URLSearchParams({...(code?{code_insee:code}:{}),parcelles:ids.join(',')}),{signal:AbortSignal.timeout(70000)});
  const d=await r.json();if(!r.ok)throw Error(d.erreur);
  return window.MaquetteTerrain.preparer(d,centre||undefined);
 }
 const raison=e=>e.name==='Error'&&e.message||'Recharger la page pour réessayer.';
 /* Les parcelles autour d'une maquette ne sont plus dans ce navigateur : les relire, sans toucher au dessin. */
 async function completer(){
  if(!M.projet.site().perdu)return'';
  dire('Chargement des parcelles…');
  try{M.projet.remettreTerrain(await lireTerrain(M.projet.parcelles().slice(0,30),null,E.fiche.centre));return''}
  catch(e){return'Les parcelles autour du terrain n’ont pas pu être relues. '+raison(e)}
 }
 /* Terrain demandé par l'écran Parcelles ou l'Étude graphique : /maquette-3d.html?parcelles=…
  * Rend le message à afficher : terrain non ouvert, ou maquette retrouvée. */
 async function ouvrirDemande(ids){
  const code=new URLSearchParams(location.search).get('code_insee'),p=passage(ids),{biblio}=M.projet,toutes=biblio.toutes();
  const depuis=p?.maquette?biblio.lire(p.maquette):null,meme=f=>B.perimetre(B.parcelles(f.S))===B.perimetre(ids);
  // L'Étude graphique ne connaît que les parcelles d'origine : une maquette agrandie depuis reste la bonne.
  const cle=window.MaquetteTerrain.cle(code||ids.slice().sort()[0].slice(0,5),ids),deja=[depuis,...toutes].find(f=>f&&meme(f))||!p&&toutes.find(f=>f.S.site===cle);
  if(deja&&M.projet.reprendre(deja.id)){
   if(p?.adresse)M.projet.situer(p.adresse);
   prevenirLaCarte();
   return await completer()||(deja===depuis?'':'Ce terrain avait déjà une maquette : la voici. Pour en essayer une autre, choisir « Nouvelle variante ».');
  }
  dire('Chargement des parcelles…');
  try{
   const t=await lireTerrain(ids,code),surPlace=!!depuis&&B.vierge(depuis)&&M.projet.reprendre(depuis.id);
   M.projet.ouvrirTerrain(t,{adresse:p?.adresse||null,surPlace});prevenirLaCarte();return'';
  }catch(e){return'Les parcelles demandées n\'ont pas pu être chargées. '+raison(e)}
 }
 /* Bâtiments voisins, chargés après l'affichage du terrain. Une panne de l'IGN ne bloque pas la maquette. */
 /* encore : les relire, pour une maquette enregistrée avant que l'altitude de leur toit soit gardée. */
 M.chargerBatiments=async encore=>{
  const s=M.projet.site();if(!s.id||s.perdu||s.batiments&&!encore||!s.emprise)return;
  M.etatBatiments='chargement…';M.sources();
  try{
   const r=await fetch('/api/maquette-3d/batiments?'+new URLSearchParams({emprise:s.emprise.join(',')}),{signal:AbortSignal.timeout(20000)});
   const d=await r.json();if(!r.ok)throw Error(d.erreur);
   M.projet.poserVoisins(s.id,window.MaquetteTerrain.voisins(d,s.centre),d.limites);
  }catch(e){M.etatBatiments='non affichés. '+(e.name==='Error'&&e.message||'Service de l’IGN indisponible.')+' Recharger la page pour réessayer.'}
  M.maj();
 };
 async function demarrer(){
  const ids=demandees();
  // Aucun terrain demandé et aucune maquette à rouvrir : commencer par l'adresse.
  if(!ids.length&&!M.projet.reprendre(ouverte))return location.replace('/maquette-3d/terrain.html'+(ouverte?'?introuvable=1#maquettes':''));
  if(!window.THREE)return dire("La 3D n'a pas pu se charger. Recharger la page.");
  const message=[await(ids.length?ouvrirDemande(ids):completer()),E.planAbime?'Un plan 2D enregistré est abîmé : il n’a pas été repris. Le bâtiment 3D est intact.':''].filter(Boolean).join(' ');
  // Le terrain n'a pas pu être lu : ne pas montrer l'exemple fictif à sa place.
  if(!E.fiche)return dire(message);
  if(!M.demarrer3D())return;
  // Un vrai terrain s'ouvre sous un angle dégagé, revu quand les bâtiments voisins arrivent.
  const cadrer=()=>{if(M.projet.site().id)Object.assign(oeil,M.regard());M.cadrer()};
  M.maj();cadrer();if(message)dire(message);
  M.preparerImages();
  // La vue se recadre à chaque arrivée, sauf si l'on a déjà bougé.
  for(const charger of [M.chargerBatiments,M.chargerRelief]){
   const vue=JSON.stringify(oeil);await charger();
   if(JSON.stringify(oeil)===vue){cadrer();if(message&&!E.hist.length)dire(message)}
  }
 }
 /* La même maquette a pu être changée, renommée ou supprimée ailleurs entre-temps. */
 const relire=()=>{const reste=A.monde&&M.projet.synchroniser();if(A.monde)window.Plan2D.rafraichir();if(reste===false)dire('Cette maquette a été supprimée de « Mes maquettes ». La modifier l’enregistre de nouveau.')};
 addEventListener('storage',e=>{if(E.fiche&&(e.key===null||e.key===B.PROJET+E.fiche.id||e.key===B.PLANS+E.fiche.id))relire()});
 addEventListener('pageshow',e=>{if(e.persisted)relire()});
 demarrer();
})();
