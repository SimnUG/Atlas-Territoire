/* Le panneau de droite et la phrase d'aide. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,fr,esc}=M;
 const {aire}=window.MaquetteGeometrie;
 const K=window.MaquetteCalculs,{hautTout,plancher,habitable,etages,sousSols,hautSous,ratioDe,enM2,enRatio,longueur,orientation,deborde,totaux}=K;
 const {NOMS}=window.MaquetteDonnees,{lettre}=window.MaquetteProjet,R=M.relief;
 const {etat:E,site,contenance,choisi,terrains,ratio,places,dimensions,plans:P}=M.projet;

 const champ=(id,l,v,u)=>`<div class="lig"><label for="${id}">${l}</label><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l}${u?', '+u:''}"></div>`;
 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 /* Contenance cadastrale d'un terrain, seulement si elle diffère de la surface dessinée. */
 const contenu=o=>{
  const c=contenance(o);if(!c)return'';
  if(c.inconnues.length)return li('Contenance cadastrale','inconnue ('+esc(c.inconnues.join(', '))+')');
  return fr(c.total,0)===fr(aire(o.pts),0)?'':li('Contenance cadastrale',fr(c.total,0)+' m²');
 };
 /* Les niveaux en parking d'un bâtiment. Pendant un geste qui change sa forme, les derniers chiffres connus restent : les relire à chaque image serait long. */
 const connus=new Map(),couverts=i=>i?[i.rdc,i.rdj?.parking,...i.ss].filter(Boolean):[];
 function info(o){
  const forme=JSON.stringify([o.n,K.cleToit(o),o.pts.map((a,i)=>Math.round(longueur(o,i)*1e4))]),m=connus.get(o.id);if(m&&m.forme!==forme&&couverts(m.i).length&&M.enGeste?.())return m.i;
  const i=M.projet.info(o);connus.set(o.id,{forme,i});return i;
 }
 const bilan=()=>totaux(E.S.objs,ratio(),{dim:dimensions(),info});
 /* Le réglage « Dimensions des places » : le même en 3D et en 2D. */
 M.refusPlaces=k=>({large:'La largeur d’une place va de 2,20 à 4 m.',long:'La longueur d’une place va de 4,50 à 6 m.',allee:'La circulation devant les places va de 4 à 8 m.'})[k]+' L’ancienne valeur est conservée.';
 M.blocPlaces=(p='p_')=>{const d=dimensions();return'<h3>Dimensions des places</h3>'+champ(p+'large','Largeur, m',fr(d.large))+champ(p+'long','Longueur, m',fr(d.long))+champ(p+'allee','Circulation devant, m',fr(d.allee))+'<p class="note">Pour tout le projet : parkings extérieurs, RDC et sous-sols. Le PLU peut imposer d’autres dimensions.</p>'};
 const nbPlaces=n=>n+(n>1?' places':' place');
 /* Surfaces de chaque niveau d'un bâtiment. Une longue liste se replie : les totaux restent au-dessus. */
 const LIGNES=6;
 function detail(o){
  // Du plus profond au plus haut. data-iv : le niveau du plan 2D, négatif pour un sous-sol.
  const vu=info(o),ss=sousSols(o,vu),j=K.rdj(o,ratio(),vu),l=[...ss.map((e,i)=>({...e,iv:-1-i})).reverse(),...(j?[{...j,iv:K.RDJ}]:[]),...etages(o,ratio(),vu).map((e,i)=>({...e,iv:i}))].map(e=>({...e,nom:R.nomNiveau(o,e.iv)})),long=l.length>LIGNES;
  const ligne=(t,e)=>`<tr${e.iv===undefined?'':` data-iv="${e.iv}"`}><th scope="row">${t}${e.parking?`<small>Parking, ${nbPlaces(e.parking.places)}</small>`:e.hors?'<small>hors total</small>':''}</th><td>${enM2(e.plancher)}</td><td>${enM2(e.habitable)}</td></tr>`;
  const bouton=long?`<div class="act"><button id="niveaux" aria-expanded="${!!M.tousNiveaux}">${M.tousNiveaux?'Replier les niveaux':'Voir tous les niveaux'}</button></div>`:'';
  if(long&&!M.tousNiveaux)return bouton;
  return'<table class="niveaux"><thead><tr><th scope="col">Niveau</th><th scope="col">Surface de plancher</th><th scope="col">Surface habitable</th></tr></thead><tbody>'+l.map(e=>ligne(e.nom,e)).join('')+'</tbody><tfoot>'+ligne('Total',{plancher:plancher(o,vu),habitable:habitable(o,ratio(),vu)})+'</tfoot></table>'+bouton;
 }
 /* Ce que montrent les façades : le plan 2D, ou des fenêtres indicatives. */
 function facades(o){
  const c=M.comptes?.[o.id];if(!c)return'';
  if(c.sansPlan)return nb(c.sansPlan,'niveau sans plan 2D : ses','niveaux sans plan 2D : leurs')+' fenêtres pâles sont indicatives.';
  const l=[nb(c.fenetres,'fenêtre','fenêtres'),c.portes?nb(c.portes,'porte','portes'):'',c.garages?nb(c.garages,'porte de parking','portes de parking'):'',c.grilles?nb(c.grilles,'ouverture grillagée','ouvertures grillagées'):'',nb(c.balcons+c.loggias,'balcon ou terrasse','balcons ou terrasses')].filter(Boolean),{balcons,ouvertures}=c.absents;
  return'Façades tirées du plan 2D : '+l.slice(0,-1).join(', ')+' et '+l.at(-1)+'.'+(c.comblesVides?' Combles sans plan 2D : toit sans fenêtre.':'')
   +(balcons?' '+nb(balcons,'balcon des combles n’est pas dessiné : il faudrait ouvrir le toit.','balcons des combles ne sont pas dessinés : il faudrait ouvrir le toit.'):'')
   +(ouvertures?' '+nb(ouvertures,'ouverture des combles n’est pas dessinée : elle ne tient pas sous le toit.','ouvertures des combles ne sont pas dessinées : elles ne tiennent pas sous le toit.'):'');
 }
 const noterFacades=()=>{const o=choisi();if(o?.kind==='bat'&&$('facades'))ecrire('facades',facades(o))};
 /* Fiche d'un bâtiment, en trois onglets, et un quatrième dans la pente. Le nom, les alertes, « Dupliquer » et « Supprimer » restent visibles partout. */
 let onglet='volume',fins=false; // fins : « Côtés, orientation et base » ouvert
 const montrerOnglet=M.onglets('onglets',k=>{onglet=k;if(R.actif())M.maj();else panneau()}); // dans la pente, la scène montre aussi l'onglet ouvert
 /* L'onglet montré, ou null si aucun bâtiment n'est choisi. « Pente » n'existe pas en terrain plat. */
 const ouvert=()=>choisi()?.kind!=='bat'||M.projet.etage()?null:onglet==='relief'&&!R.actif()?'volume':onglet;M.ongletOuvert=ouvert;
 const nommer=o=>`<input class="champ" id="nom" aria-label="Nom" value="${esc((o.kind==='bat'?M.projet.nomDe(o).nom:o.nom)||NOMS[o.kind])}">`+(o.kind==='bat'&&M.projet.nomDe(o).rang?`<p class="note partie">Partie ${M.projet.nomDe(o).rang} sur ${M.projet.nomDe(o).sur}</p>`:'');
 /* Une ligne par partie collée : le même bâtiment, ou deux cages d'escalier. */
 const lesParties=o=>{const n=M.projet.nomDe(o),l=window.MaquetteSeparer.membres(o);return M.projet.voisines(o).map(({o:q})=>{const oui=l.includes(q),qui=oui?'partie '+M.projet.nomDe(q).rang:q.nom;return`<div class="lig"><label for="p_avec${q.id}">Avec ${esc(qui)}</label><select class="champ large" id="p_avec${q.id}" data-avec="${q.id}"><option value="oui"${oui?' selected':''}>Le même bâtiment</option><option value="non"${oui?'':' selected'}>Deux cages d’escalier</option></select></div>`}).join('')+(n.rang?'<p class="note">Altitude, hauteurs, RDJ et sous-sols sont communs à toutes les parties.</p>':'')};
 const actions=o=>'<div class="act fin">'+(o.kind!=='terrain'?'<button id="dupli">Dupliquer</button>':'')+(o.kind==='bat'?`<button id="separer" aria-pressed="${E.outil==='separer'}">Séparer</button>`:'')+'<button id="suppr">Supprimer</button></div>';
 /* Sous les longueurs : par défaut, une longueur saisie ne change qu'elle. */
 M.garderAngles=()=>'<label class="r-case"><input type="checkbox" class="p_angles"'+(E.angles?' checked':'')+'>Garder les angles : d’autres côtés changent aussi</label>';
 const cotes=o=>'<h3>Longueur des côtés, en mètres</h3><div class="cotes">'+o.pts.map((_,i)=>`<label for="k${i}">${lettre(i)}<input class="champ" id="k${i}" data-k="${i}" inputmode="decimal" autocomplete="off" value="${fr(longueur(o,i))}"></label>`).join('')+'</div>'+M.garderAngles()
  +`<div class="act"><button id="couper" aria-pressed="${E.outil==='couper'}">Couper un côté</button></div>`;
 /* Ce qui empêche le toit choisi d'être dessiné. */
 const defautToit=o=>o.toit==='attique'&&K.hauts(o).length<K.nbHauts(o)?'<p class="alerte">Retrait trop grand pour cette forme.</p>':K.toitBas(o)?`<p class="alerte">Ce toit est trop bas pour ${K.nbHauts(o)} niveaux de combles.</p>`:'';
 /* La ligne « Attique / comble », juste sous celle des niveaux. */
 const lesHauts=o=>{const n=o.toit==='attique'?K.hauts(o).length:K.nbHauts(o);return`<div class="lig"><span>Attique / comble</span><div class="pas"><button id="am" aria-label="Un attique ou un comble de moins"${o.toit==='plat'||o.toit==='pente'&&!n?' disabled':''}>−</button><output>${n}</output><button id="ap" aria-label="Un attique ou un comble de plus"${n<K.HAUTS_MAX?'':' disabled'}>+</button></div></div>`};
 const ONGLETS={
  volume:o=>`<div class="lig"><span>Niveaux, hors attique / comble</span><div class="pas"><button id="nm" aria-label="Un niveau de moins">−</button><output>${o.n}</output><button id="np" aria-label="Un niveau de plus">+</button></div></div>`+lesHauts(o)
   +(o.z0>0?'':`<div class="lig"><span>Sous-sols</span><div class="pas"><button id="sm" aria-label="Un sous-sol de moins"${o.sous?'':' disabled'}>−</button><output>${o.sous||0}</output><button id="sp" aria-label="Un sous-sol de plus"${(o.sous||0)<K.SOUS_SOL.max?'':' disabled'}>+</button></div></div>`+(o.sous?champ('p_hs','Hauteur d’un sous-sol, m',fr(hautSous(o))):''))
   +champ('p_h1','Rez-de-chaussée, m',fr(o.h1))+champ('p_h','Étage courant, m',fr(o.h))
   +`<div class="lig"><label for="p_toit">Toit</label><select class="champ" id="p_toit"><option value="plat">Plat</option><option value="attique">Attique</option><option value="pente">En pente</option></select></div>`
   +(o.toit==='attique'?champ('p_ret','Retrait attique, m',fr(o.ret))+(K.nbHauts(o)>1?`<label class="r-case"><input type="checkbox" id="p_chaque"${o.memeAttique?'':' checked'}>Retrait à chaque attique</label>`:''):'')+(o.toit==='pente'?champ('p_pente','Pente du toit, degrés',fr(o.pente,0)):'')+defautToit(o)
   +M.ligneEtages(o)+lesParties(o)+`<button class="plusfin" id="fins" aria-expanded="${fins}">Côtés, orientation et base</button>`+(fins?champ('p_z0','Hauteur de la base, m',fr(o.z0))+champ('p_ang','Orientation, degrés',fr(orientation(o),1))+cotes(o):''),
  relief:o=>M.fichePente(o),
  style:o=>defautToit(o)+M.blocStyle(o,`<p class="note" id="facades">${facades(o)}</p>`),
  surfaces:o=>defautToit(o)+champ('p_ratio','Ratio habitable',enRatio(ratioDe(o,ratio())))+(o.ratio===undefined?'':'<div class="act"><button id="ratioProjet">Reprendre le ratio du projet</button></div>')
   +'<div class="res">'+li('Emprise',fr(K.emprise(o),0)+' m²')+li('Surface de plancher',enM2(plancher(o,info(o))))+li('Surface habitable',enM2(habitable(o,ratio(),info(o))))+lignesParking(info(o))+li('Hauteur totale',fr(hautTout(o))+' m')+'</div>'+deCote([o])+detail(o)
 };
 /* Le stationnement d'un bâtiment, dans l'onglet « Surfaces ». */
 function lignesParking(i){
  const l=couverts(i);if(!l.length)return'';const s=k=>l.reduce((a,x)=>a+x[k],0);return li('Stationnement couvert',enM2(s('couvert')))+li('Places couvertes',s('places'));
 }
 /* Le stationnement du projet. Sans parking couvert, une seule ligne, comme avant. */
 function stationnement(t){
  const n=P.commence()?M.logementsDessines?.():0,par=n?li('Places par logement',fr(t.places/n)):'';
  if(!t.avecCouvert)return li('Stationnement',nbPlaces(t.places))+par;
  return li('Stationnement couvert',enM2(t.couvert))+li('Places extérieures',t.exterieures)+li('Places au RDC',t.rdc)+(t.rdj?li('Places au RDJ',t.rdj):'')+li('Places en sous-sol',t.sousSol)+li('Total des places',t.places)+par;
 }
 /* En terrain plat, un rez-de-jardin qui comptait dans les surfaces est mis de côté : le dire. */
 const deCote=l=>l.some(M.projet.rdjDeCote)?'<p class="note">RDJ mis de côté en terrain plat</p>':'';
 function panneau(){
  const o=choisi();let h='';
  if(!o)h='<h2>Rien de choisi</h2><p class="note">Cliquer sur un bâtiment pour le modifier, ou en ajouter un avec les outils.</p>';
  else{
   h=nommer(o);
   if(o.enclave)h+=`<p class="alerte">Une parcelle non choisie est enclavée : ${fr(o.enclave,0)} m² sont comptés en trop.</p>`;
   if(o.kind==='bat')h+=(deborde(o,terrains())?'<p class="alerte">Ce bâtiment dépasse du terrain.</p>':'')+(M.projet.etage()?M.ficheEtage():ONGLETS[ouvert()](o));
   else if(o.kind==='arbre')h+=champ('p_h','Hauteur, m',fr(o.h));
   else h+=(o.kind==='parking'||o.kind==='voirie'?M.ficheParking(o):'')+(o.milieu?champ('p_largeur','Largeur, m',fr(o.largeur)):'')+(o.kind!=='terrain'?champ('p_ang','Orientation, degrés',fr(orientation(o),1)):'')+cotes(o)
    +'<div class="res">'+li('Surface',fr(aire(o.pts),0)+' m²')+contenu(o)+(o.kind==='parking'?li('Places de stationnement',places(o).n):'')+(o.kind==='terrain'?M.ficheTerrain(o):'')+'</div>'+(o.kind==='terrain'?M.noteTerrain():'')+(o.kind==='parking'?M.blocPlaces():'');
   if(!M.projet.etage())h+=M.boutonsCouche(o)+actions(o);
  }
  $('ongletPente').hidden=!R.actif();montrerOnglet(ouvert());
  const actif=document.activeElement?.id;$('props').innerHTML=h;if($('p_toit'))$('p_toit').value=o.toit;if(actif&&actif!=='nom')$(actif)?.focus({preventScroll:true});
  const t=bilan(),pc=x=>x===null?'':' · '+fr(x,0)+' %';
  $('total').innerHTML=li('Terrain',fr(t.terrain,0)+' m²')+li('Emprise bâtie',fr(t.emprise,0)+' m²'+pc(t.partEmprise))+li('Surface de plancher',enM2(t.plancher))+li('Surface habitable',enM2(t.habitable))+(M.lignesPlan?.()||'')+li('Espaces verts',fr(t.vert,0)+' m²'+pc(t.partVert))+stationnement(t)+M.lignesRelief(t)+deCote(M.projet.bats());
  ecrire('ratio','Ratio : '+enRatio(ratio()));
  M.chiffres('chiffres',[['Terrain',fr(t.terrain,0)+' m²'],['Emprise',t.partEmprise===null?fr(t.emprise,0)+' m²':fr(t.partEmprise,0)+' %'],['Plancher',enM2(t.plancher)],['Habitable',enM2(t.habitable)],['Places',t.places]]);
 }
 /* Ouvrir ou replier « Côtés, orientation et base ». */
 M.basculerFins=()=>{fins=!fins;panneau()};
 const officielle=()=>{
  const c=terrains().map(contenance);if(!c.length||c.some(x=>!x||x.inconnues.length))return'';
  const a=fr(c.reduce((s,x)=>s+x.total,0),0);return a===fr(totaux(E.S.objs).terrain,0)?'':' Contenance cadastrale : '+a+' m².';
 };
 const AIDES={choisir:()=>M.projet.etage()?M.aideEtage():choisi()?.kind==='bat'?'Glisser le bâtiment pour le déplacer, une poignée pour l\'étirer, un « + » pour créer un angle. Cliquer sur une cote pour saisir une valeur exacte.'+M.aideEtage():'Cliquer sur un élément pour le modifier. Glisser dans le vide pour tourner la vue.',
  parcelles:()=>'Cliquer sur les parcelles à regrouper. Terrain : '+fr(terrains().reduce((a,t)=>a+aire(t.pts),0),0)+' m²'+(terrains().length>1?', en '+terrains().length+' morceaux séparés.':'.')+officielle(),
  mesurer:()=>E.mesure?'Cliquer sur le second point.':'Cliquer sur deux points. Les coins attirent le curseur. Cliquer sur une mesure pour l\'effacer.',arbre:()=>'Cliquer à l\'endroit où planter l\'arbre.',
  separer:()=>M.aideSeparer(),
  couper:()=>'Cliquer sur un côté à l\'endroit de la coupe, puis pousser une moitié pour créer un décroché.',tracer:()=>E.trace?.kind==='parking'?M.aideBande():E.trace?.kind==='voirie'?M.aideVoie():E.trace?.pts.length>2?'Cliquer sur le premier point ou sur « Terminer la forme ».':'Cliquer pour poser les points de la forme, un par un.'};
 function bandeau(){$('aide').textContent=AIDES[E.outil]();const voie=E.trace?.kind==='voirie';$('finir').hidden=!(E.trace&&E.trace.pts.length>(voie?1:2));$('finir').textContent=voie?'Terminer la voie':'Terminer la forme';$('stop').hidden=E.outil==='choisir';$('reinit').hidden=!M.aReinitialiser?.();M.bandeauBande?.()}

 const nb=(n,un,plusieurs)=>n+' '+(n>1?plusieurs:un);
 /* Bâtiments voisins : source, hauteurs manquantes et bâtiments retirés, dits à l'écran. */
 function batiments(s){
  if(!s.batiments)return'Bâtiments voisins : '+(M.etatBatiments||'non chargés.');
  if(!s.voisins.length)return'Bâtiments voisins : aucun dans la BD TOPO de l’IGN à cet endroit.';
  const {dessines,retires,cheval}=M.projet.voisins(),sans=dessines.filter(v=>!v.h).length;
  return'Bâtiments voisins : BD TOPO de l’IGN, hauteur à la gouttière, sans le toit.'
   +(sans?' Hauteur inconnue pour '+nb(sans,'bâtiment, dessiné','bâtiments, dessinés')+' à plat.':'')
   +(retires?' '+nb(retires,'bâtiment existant sur le terrain n’est pas dessiné','bâtiments existants sur le terrain ne sont pas dessinés')+'.':'')
   +(cheval?' '+nb(cheval,'bâtiment à cheval sur la limite reste dessiné','bâtiments à cheval sur la limite restent dessinés')+'.':'')
   +(s.batiments.limites?' Tous les bâtiments n’ont pas pu être chargés.':'');
 }
 /* D'où viennent les parcelles. L'exemple n'affiche rien de plus que son sous-titre. */
 const jour=d=>d.split('-').reverse().join('/');
 const ecrire=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
 /* Adresse postale, complétée par la commune du terrain si ce n'est pas celle de l'adresse. */
 const lieu=(a,commune)=>a.texte+(commune===a.commune?a.texte.includes(commune)?'':', '+commune:', terrain à '+commune);
 function sources(){
  const s=site(),l=[],{nom,adresse,commune}=E.fiche||{};
  ecrire('origine',nom||(!s.id?'Prototype, parcelles fictives':adresse?lieu(adresse,commune):(commune||s.id.slice(0,5))+', parcelles réelles'));
  $('origine').parentNode.title=$('origine').textContent; // un nom coupé se lit en entier au survol
  if(s.perdu)l.push('Parcelles et bâtiments voisins non affichés : le cadastre n’a pas pu être relu. Recharger la page pour réessayer.');
  else if(s.id){
   l.push((s.cadastre.date?'Parcelles : cadastre publié le '+jour(s.cadastre.date)+'.':'Parcelles : cadastre, date de publication non fournie.')+(s.cadastre.ancien?' Mise à jour impossible aujourd’hui.':'')+' Contours indicatifs, sans valeur de bornage.');
   if(s.manquantes?.length)l.push('Absentes du cadastre publié : '+s.manquantes.join(', ')+'.');
   if(s.absentes?.length)l.push('Parcelles voisines non affichées pour '+s.absentes.join(' et ')+' : cadastre indisponible.');
   if(s.limitees)l.push('Seules les parcelles voisines les plus proches sont affichées.');
   l.push(batiments(s));const a=M.sourceRelief();if(a)l.push(a);
  }
  $('sources').hidden=!l.length;ecrire('sources',l.join(' '));
 }

 Object.assign(M,{panneau,noterFacades,bandeau,sources});
})();
