/* Le mode Plan 2D : ce qui est affiché, ce qui est choisi et les actions sur le plan.
 * Le contour vient toujours du bâtiment dessiné en 3D. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$}=M,L=window.PlanProjet,K=window.MaquetteCalculs,{etat:E,plans:P,bats}=M.projet;
 /* bat : bâtiment affiché ; iv : niveau, -1 et moins pour les sous-sols, K.RDJ pour le rez-de-jardin de la pente ; lu : murs, pièces et surfaces du niveau ; sel : élément choisi ({k, id}) ;
  * actif : logement que l'on compose pièce par pièce ; trait et mesure : tracé et mesure en cours. */
 const T=window.Plan2D={ouvert:false,bat:null,plan:null,iv:0,lu:null,sel:null,outil:'choisir',actif:null,trait:null,mesure:null,message:null,P,vue:{k:20,x:0,y:0}};
 const LISTES={mur:'murs',ouv:'ouvertures',meuble:'meubles',balcon:'balcons',piece:'pieces',log:'logements',place:'places',rampe:'rampes',poteau:'poteaux'};

 const {cle:cleDe,unite}=window.MaquetteSeparer,lesBats=M.projet.unites; // des parties réunies n'ont qu'un plan
 const objet=()=>lesBats().find(o=>cleDe(o)===T.bat),niv=()=>L.lireNiv(T.plan,T.iv),contour=()=>L.contourDe(T.plan,T.iv);
 const niveaux=()=>L.niveaux(objet()),nomNiveau=(i=T.iv)=>M.projet.relief.nomNiveau(objet(),i);
 /* Tous les niveaux affichables, du plus profond au plus haut. */
 const numeros=()=>P.numeros(T.plan,objet()),sousTerre=(i=T.iv)=>L.estSous(i),dessous=()=>L.lireNiv(T.plan,P.dessous(objet(),T.iv));
 const enParking=()=>L.enParking(niv());
 /* Les côtés d'un contour, numérotés comme ses murs de façade, d'un morceau à l'autre. */
 const cotes=c=>window.MaquetteGeometrie.morceaux(c).flatMap(p=>p.map((a,i)=>({a,b:p[(i+1)%p.length]}))).map((x,i)=>({...x,i}));
 const facade=id=>id[0]==='f'; // les murs f0, f1… sont les côtés du bâtiment

 /* ---------- lire et enregistrer le niveau ---------- */
 /* Relire le niveau affiché. Une pièce sans nom en reçoit un : « Pièce », attribuée à personne, ou « Parking » dans un parking. */
 function relire(){
  const n=niv();T.lu=P.lire(n,contour());
  for(const p of T.lu.pieces)if(!p.t){p.t={id:P.id('p'),p:p.c.slice(),nom:L.enParking(n)?'Parking':'Pièce',log:null};n.pieces.push(p.t)}
  P.retenir(n,contour(),T.lu);
 }
 /* Ramener le nom de chaque pièce en son milieu, pour qu'il la suive quand un mur bouge. */
 function recaler(){for(const p of T.lu.pieces)p.t.p=p.c.slice();P.retenir(niv(),contour(),T.lu)}
 let avant=null;
 const debut=()=>{avant=P.photo(T.plan)};
 function fin(){
  const n=niv(),vifs=new Set(T.lu.pieces.map(p=>p.t));
  n.pieces=n.pieces.filter(p=>vifs.has(p));
  n.logements=n.logements.filter(l=>l.id===T.actif||n.pieces.some(p=>p.log===l.id));
  for(const b of n.balcons)if(b.log&&b.log!=='commun'&&!n.logements.some(l=>l.id===b.log))b.log=null;
  recaler();if(P.noter(T.plan,avant,objet())){T.message=null;P.enregistrer()}
  avant=null;T.tout();
 }
 const faire=f=>{debut();f(niv());relire();fin()};
 /* Abandonner le geste en cours : le plan redevient ce qu'il était. */
 function abandonner(){if(avant===null)return;P.remettre(T.plan,avant);avant=null;relire();T.tout()}
 function revenir(de,vers){
  if(!P.aller(T.plan,de,vers,objet()))return;
  if(T.sel&&!trouver())T.sel=null;if(!niv().logements.some(l=>l.id===T.actif))T.actif=null;
  T.trait=T.mesure=null;relire();P.enregistrer();T.tout();
 }
 const annuler=()=>revenir('hist','futur'),retablir=()=>revenir('futur','hist');

 /* ---------- choisir ---------- */
 /* L'élément choisi ; pour une sélection à plusieurs (« lot »), la liste de ceux qui sont encore là. */
 const trouver=()=>!T.sel?null:T.sel.k==='lot'?lot():T.sel.k==='rampe'?rampe(T.sel.id):T.sel.k==='mur'&&facade(T.sel.id)?T.lu.murs.find(m=>m.id===T.sel.id):niv()[LISTES[T.sel.k]].find(x=>x.id===T.sel.id);
 /* Une rampe se choisit aussi depuis le niveau où elle arrive : elle est rangée dans celui d'où elle part. */
 const rampe=id=>[niv(),dessous()].flatMap(n=>n?.rampes||[]).find(e=>e.id===id);
 const element=x=>x.k==='rampe'?rampe(x.id):(niv()[LISTES[x.k]]||[]).find(e=>e.id===x.id);
 function lot(){T.sel.l=T.sel.l.filter(element);return T.sel.l.length?T.sel.l.map(element):null}
 const murDe=o=>T.lu.murs.find(m=>m.id===o.mur);
 function choisir(k,id){
  document.querySelector('.fiche2d').scrollTop=0;T.sel=k?{k,id}:null;
  if(k!=='log'&&T.outil!=='logement')quitterLogement();
  T.tout();
 }
 /* Un logement auquel il ne reste aucune pièce disparaît quand on le quitte. */
 function quitterLogement(){
  const a=T.actif;T.actif=null;if(!a||!T.lu||niv().pieces.some(p=>p.log===a))return;
  if(T.sel?.id===a)T.sel=null;if(niv().logements.some(l=>l.id===a))faire(()=>{});
 }
 function prendre(o){
  T.outil=o;T.trait=T.mesure=T.fantome=null;if(o!=='logement')quitterLogement();
  document.querySelectorAll('.outils2d [data-o]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.o===o));M.outilEnCours();T.aide();
 }
 /* Les outils proposés dépendent du niveau : pas de logement ni de fenêtre sous terre, pas de place de parking à un étage. */
 function trier(){
  const b=document.querySelector('.outils2d');b.dataset.niveau=sousTerre()?'sous':enParking()?'parking':'etage';
  const a=b.querySelector(`[data-o="${T.outil}"]`),g=a?.closest('.park');if(T.outil!=='choisir'&&(b.dataset.niveau==='etage'&&g||sousTerre()&&['logement','fenetre','balcon','grille'].includes(T.outil)))prendre('choisir');
 }
 function supprimer(){
  if(!T.sel||!trouver()||T.sel.k==='piece'||T.sel.k==='mur'&&facade(T.sel.id))return;
  const {k,id,l=[{k,id}]}=T.sel;T.sel=null;if(T.actif===id)T.actif=null;
  faire(n=>{
   for(const e of l)for(const x of e.k==='rampe'?[n,dessous()]:[n])if(x?.[LISTES[e.k]])x[LISTES[e.k]]=x[LISTES[e.k]].filter(z=>z.id!==e.id);
   if(k==='log')for(const x of [...n.pieces,...n.balcons])if(x.log===id)x.log=null;
   if(k==='mur')n.ouvertures=n.ouvertures.filter(o=>o.mur!==id);
  });
 }

 /* Copier un niveau vers un autre, puis le montrer. « Annuler » rend celui qui était là. */
 function copier(de,vers){
  const noms=[de,vers].map(i=>nomNiveau(i)),plein=L.lireNiv(T.plan,vers);quitterLogement();debut();
  const coupe=P.copier(T.plan,de,vers);T.iv=vers;T.sel=null;relire();fin();
  T.message=coupe?{iv:vers,texte:'Ce niveau est plus petit : ce qui dépassait a été coupé. Vérifier les pièces et les logements.'}:null;
  T.tout();T.cadrer();T.dire(noms[1]+' : copié depuis '+noms[0]+'. « Annuler » '+((sousTerre(vers)?L.occupe:L.dessine)(plein)?'rend l’ancien plan.':'pour revenir en arrière.'));
 }

 /* ---------- passer de la 3D à la 2D ---------- */
 const SANS='Dessiner d’abord un bâtiment en 3D : le plan 2D part de son contour.';
 const SUIVI='Le bâtiment a changé en 3D : les murs qui touchaient la façade l’ont suivie. Vérifier les pièces voisines.';
 /* Afficher le plan du bâtiment T.bat, dans la variante en cours. */
 function afficher(){
  P.brancher();T.plan=P.active.plans.get(T.bat);if(!numeros().includes(T.iv))T.iv=T.iv===K.RDJ?0:Math.max(-(T.plan.ss?.length||0),Math.min(T.plan.niv.length-1,T.iv));
  T.sel=null;T.actif=null;T.trait=T.mesure=null;T.lu=null;const dits=T.plan.dits||[];T.message=T.plan.change?{texte:[SUIVI,...dits.map(d=>nomNiveau(d.i)+'\u00a0: '+M.ditsEtage(d,true))].join(' ')}:null;relire();
 }
 function montrer(o){
  T.ouvert=o;document.querySelector('.app').classList.toggle('en2d',o);
  $('v2d').setAttribute('aria-pressed',o);$('v2d').textContent=o?'Vue 3D':'Plan 2D';
 }
 /* i : niveau à montrer, sinon le dernier vu. */
 function ouvrir(i){
  if(!E.fiche)return; // aucun terrain ouvert : ne jamais montrer le bâtiment fictif de départ
  const l=bats();if(!l.length){$('aide').textContent=SANS;return}
  T.bat=cleDe(unite(l.find(o=>o.id===E.sel)||l.find(o=>cleDe(unite(o))===T.bat)||l[0]));if(i!==undefined)T.iv=i;
  T.replier();afficher();montrer(true);prendre('choisir');T.tout();T.cadrer();
 }
 function fermer(){
  if(!T.ouvert)return;
  T.fermerSaisie(true);T.fermerMenu();prendre('choisir');for(const v of P.variantes)for(const p of v.plans.values()){delete p.change;delete p.dits}
  montrer(false);P.enregistrer();T.oublier();const o=objet();if(o&&!(o.parts||[o]).some(p=>p.id===E.sel))E.sel=(o.parts||[o])[0].id;M.boutonsVue();M.maj();
 }
 /* La maquette a été changée dans un autre onglet : montrer les plans relus. */
 function rafraichir(){
  if(!T.ouvert||P.active.plans.get(T.bat)===T.plan)return;
  T.fermerSaisie(false);T.fermerMenu();avant=null;if(!objet())return fermer();
  afficher();prendre('choisir');T.tout();
 }
 function changerBatiment(id){T.bat=id;T.iv=0;afficher();prendre('choisir');T.tout();T.cadrer()}
 function changerNiveau(i){T.iv=i;T.sel=null;T.lu=null;T.actif=null;relire();prendre('choisir');T.tout()}

 Object.assign(T,{objet,cotes,niv,contour,niveaux,nomNiveau,numeros,sousTerre,dessous,enParking,facade,relire,recaler,debut,fin,faire,abandonner,annuler,retablir,trouver,murDe,choisir,quitterLogement,prendre,trier,supprimer,copier,ouvrir,fermer,rafraichir,afficher,changerBatiment,changerNiveau,tout(){T.trier();T.dessiner();T.panneau()},dire(t){$('aide2').textContent=t}});
 T.LISTES=LISTES;
})();
