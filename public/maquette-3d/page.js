/* La page : mise à jour de l'écran, boutons, clavier et démarrage. Chargé en dernier. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,oeil}=M;
 const {add,tour}=window.MaquetteGeometrie;
 const {etat:E,choisi,axe,valider,annuler,retablir,prendre,dupliquer,supprimer}=M.projet;

 M.maj=()=>{
  if(!A.monde)return;
  M.construire();M.panneau();M.sources();A.sale=true;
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
 $('v3d').onclick=()=>voir({mode:'3d',ortho:false,...M.regard()});
 $('vplan').onclick=()=>voir({mode:'plan',ortho:true,pol:.0001,az:axe()});
 $('vface').onclick=()=>{oeil.face=oeil.mode==='face'?(oeil.face+1)%4:0;voir({mode:'face',ortho:true,pol:Math.PI/2,az:axe()+oeil.face*Math.PI/2})};
 $('changer').onclick=()=>{
  const ids=E.S.site?M.projet.parcelles():demandees();
  location.assign('/maquette-3d/terrain.html'+(ids.length?'?parcelles='+ids.join(',')+'#parcelles':''));
 };
 $('vide').onclick=M.projet.vider;
 $('exemple').onclick=()=>{
  M.projet.exemple();
  if(!A.monde){if(!M.demarrer3D())return;M.maj()} // aucun terrain n'avait pu s'ouvrir
  M.cadrer();
 };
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
 const dire=t=>{$('aide').textContent=t};
 const PASSAGE='atlas-maquette-3d-ouvrir-v1';
 const demandees=()=>(new URLSearchParams(location.search).get('parcelles')||'').split(',').filter(Boolean);
 /* Adresse postale et réponse de Simon à « Ouvrir ce terrain », laissées par l'écran Parcelles. */
 function passage(ids){
  try{const p=JSON.parse(sessionStorage.getItem(PASSAGE));if(p.parcelles.slice().sort().join()===ids.slice().sort().join())return p}catch{}
  return{};
 }
 /* Terrain demandé par l'écran Parcelles ou l'Étude graphique : /maquette-3d.html?parcelles=…
  * Rend le message à afficher si le terrain n'a pas été ouvert. */
 async function ouvrirDemande(){
  const q=new URLSearchParams(location.search),ids=demandees(),code=q.get('code_insee')||ids.slice().sort()[0]?.slice(0,5);
  if(!ids.length)return'';
  const {cle,preparer}=window.MaquetteTerrain,{adresse,remplacer}=passage(ids);
  // Une fois la demande traitée, l'adresse redevient simple : recharger la page retrouve le projet en cours.
  const traitee=()=>{history.replaceState(null,'',location.pathname);try{sessionStorage.removeItem(PASSAGE)}catch{}};
  const connu=!remplacer&&(E.S.site===cle(code,ids)||M.projet.memePerimetre(ids));
  if(connu&&!M.projet.site().perdu){if(adresse)M.projet.situer(adresse);traitee();return''}
  if(!connu&&!remplacer&&!M.projet.intact()&&E.S.objs.length&&!confirm('Un projet est déjà enregistré dans ce navigateur. Ce nouveau terrain va le remplacer. Continuer ?')){traitee();return'Le projet en cours a été gardé.'}
  dire('Chargement des parcelles…');
  try{
   const r=await fetch('/api/maquette-3d/terrain?'+new URLSearchParams({...(q.get('code_insee')?{code_insee:code}:{}),parcelles:ids.join(',')}),{signal:AbortSignal.timeout(70000)});
   const d=await r.json();if(!r.ok)throw Error(d.erreur);
   M.projet.ouvrirTerrain({...preparer(d),adresse:adresse||connu&&M.projet.site().adresse||null},{garder:connu});traitee();return'';
  }catch(e){return'Les parcelles demandées n\'ont pas pu être chargées. '+(e.name==='Error'&&e.message||'Recharger la page pour réessayer.')}
 }
 /* Bâtiments voisins, chargés après l'affichage du terrain. Une panne de l'IGN ne bloque pas la maquette. */
 async function chargerBatiments(){
  const s=M.projet.site();if(!s.id||s.perdu||s.batiments||!s.emprise)return;
  M.etatBatiments='chargement…';M.sources();
  try{
   const r=await fetch('/api/maquette-3d/batiments?'+new URLSearchParams({emprise:s.emprise.join(',')}),{signal:AbortSignal.timeout(20000)});
   const d=await r.json();if(!r.ok)throw Error(d.erreur);
   M.projet.poserVoisins(s.id,window.MaquetteTerrain.voisins(d,s.centre),d.limites);
  }catch(e){M.etatBatiments='non affichés. '+(e.name==='Error'&&e.message||'Service de l’IGN indisponible.')+' Recharger la page pour réessayer.'}
  M.maj();
 }
 async function demarrer(){
  const enregistree=M.projet.reprendre();
  // Aucune maquette enregistrée et aucun terrain demandé : commencer par l'adresse.
  if(!enregistree&&!demandees().length)return location.replace('/maquette-3d/terrain.html');
  if(!window.THREE)return dire("La 3D n'a pas pu se charger. Recharger la page.");
  const message=await ouvrirDemande();
  // Le terrain n'a pas pu être lu et rien n'est enregistré : ne pas montrer l'exemple fictif à sa place.
  if(!enregistree&&!E.S.site)return dire(message);
  if(!M.demarrer3D())return;
  // Un vrai terrain s'ouvre sous un angle dégagé, revu quand les bâtiments voisins arrivent.
  const cadrer=()=>{if(M.projet.site().id)Object.assign(oeil,M.regard());M.cadrer()};
  M.maj();cadrer();if(message)dire(message);
  const vue=JSON.stringify(oeil);
  await chargerBatiments();
  if(JSON.stringify(oeil)===vue)cadrer();
 }
 demarrer();
})();
