/* Le panneau de droite et la phrase d'aide. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,fr,esc}=M;
 const {aire}=window.MaquetteGeometrie;
 const {attique,hautTout,plancher,habitable,etages,ratioDe,enM2,enRatio,places,longueur,orientation,deborde,totaux}=window.MaquetteCalculs;
 const {NOMS}=window.MaquetteDonnees,{lettre}=window.MaquetteProjet;
 const {etat:E,site,contenance,choisi,terrains,ratio}=M.projet;

 const champ=(id,l,v,u)=>`<div class="lig"><label for="${id}">${l}</label><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l}${u?', '+u:''}"></div>`;
 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 /* Contenance cadastrale d'un terrain, seulement si elle diffère de la surface dessinée. */
 const contenu=o=>{
  const c=contenance(o);if(!c)return'';
  if(c.inconnues.length)return li('Contenance cadastrale','inconnue ('+esc(c.inconnues.join(', '))+')');
  return fr(c.total,0)===fr(aire(o.pts),0)?'':li('Contenance cadastrale',fr(c.total,0)+' m²');
 };
 /* Surfaces de chaque niveau d'un bâtiment. Une longue liste se replie : les totaux restent au-dessus. */
 const LIGNES=6;
 function detail(o){
  const l=etages(o,ratio()),long=l.length>LIGNES,ligne=(t,e)=>`<tr><th scope="row">${t}</th><td>${enM2(e.plancher)}</td><td>${enM2(e.habitable)}</td></tr>`;
  const bouton=long?`<div class="act"><button id="niveaux" aria-expanded="${!!M.tousNiveaux}">${M.tousNiveaux?'Replier les niveaux':'Voir tous les niveaux'}</button></div>`:'';
  if(long&&!M.tousNiveaux)return bouton;
  return'<table class="niveaux"><thead><tr><th scope="col">Niveau</th><th scope="col">Surface de plancher</th><th scope="col">Surface habitable</th></tr></thead><tbody>'+l.map(e=>ligne(e.nom,e)).join('')+'</tbody><tfoot>'+ligne('Total',{plancher:plancher(o),habitable:habitable(o,ratio())})+'</tfoot></table>'+bouton;
 }
 /* Ce que montrent les façades : le plan 2D, ou des fenêtres indicatives. */
 function facades(o){
  const c=M.comptes?.[o.id];if(!c)return'';
  if(c.sansPlan)return nb(c.sansPlan,'niveau sans plan 2D : ses','niveaux sans plan 2D : leurs')+' fenêtres pâles sont indicatives.';
  const l=[nb(c.fenetres,'fenêtre','fenêtres'),c.portes?nb(c.portes,'porte','portes'):'',nb(c.balcons+c.loggias,'balcon ou terrasse','balcons ou terrasses')].filter(Boolean),{balcons,ouvertures}=c.absents;
  return'Façades tirées du plan 2D : '+l.slice(0,-1).join(', ')+' et '+l.at(-1)+'.'+(c.comblesVides?' Combles sans plan 2D : toit sans fenêtre.':'')
   +(balcons?' '+nb(balcons,'balcon des combles n’est pas dessiné : il faudrait ouvrir le toit.','balcons des combles ne sont pas dessinés : il faudrait ouvrir le toit.'):'')
   +(ouvertures?' '+nb(ouvertures,'ouverture des combles n’est pas dessinée : elle ne tient pas sous le toit.','ouvertures des combles ne sont pas dessinées : elles ne tiennent pas sous le toit.'):'');
 }
 const noterFacades=()=>{const o=choisi();if(o?.kind==='bat'&&$('facades'))ecrire('facades',facades(o))};
 function panneau(){
  const o=choisi();let h='';
  if(!o)h='<h2>Rien de choisi</h2><p class="note">Cliquer sur un bâtiment pour le modifier, ou en ajouter un avec les outils.</p>';
  else{
   h=`<input class="champ" id="nom" aria-label="Nom" value="${esc(o.nom||NOMS[o.kind])}">`;
   if(o.enclave)h+=`<p class="alerte">Une parcelle non choisie est enclavée : ${fr(o.enclave,0)} m² sont comptés en trop.</p>`;
   if(o.kind==='bat'&&deborde(o,terrains()))h+='<p class="alerte">Ce bâtiment dépasse du terrain.</p>';
   if(o.kind==='bat'){
    h+=M.blocStyle(o,`<p class="note" id="facades">${facades(o)}</p>`);
    h+=`<div class="lig"><span>Niveaux${o.toit==='attique'?', hors attique':''}</span><div class="pas"><button id="nm" aria-label="Un niveau de moins">−</button><output>${o.n}</output><button id="np" aria-label="Un niveau de plus">+</button></div></div>`;
    h+=champ('p_h1','Rez-de-chaussée, m',fr(o.h1))+champ('p_h','Étage courant, m',fr(o.h));
    h+=`<div class="lig"><label for="p_toit">Toit</label><select class="champ" id="p_toit"><option value="plat">Plat</option><option value="attique">Attique</option><option value="pente"${o.pts.length!==4?' disabled':''}>En pente</option></select></div>`;
    if(o.toit==='attique')h+=champ('p_ret','Retrait attique, m',fr(o.ret))+(attique(o)?'':'<p class="alerte">Retrait trop grand pour cette forme.</p>');
    if(o.toit==='pente')h+=champ('p_pente','Pente du toit, degrés',fr(o.pente,0));
    if(o.toit==='pente'&&o.pts.length!==4)h+='<p class="alerte">Le toit en pente demande quatre côtés.</p>';
    h+=champ('p_z0','Hauteur de la base, m',fr(o.z0));
    h+=champ('p_ratio','Ratio habitable',enRatio(ratioDe(o,ratio())))+(o.ratio===undefined?'':'<div class="act"><button id="ratioProjet">Reprendre le ratio du projet</button></div>');
   }
   if(o.kind==='arbre')h+=champ('p_h','Hauteur, m',fr(o.h));
   else{
    if(o.kind!=='terrain')h+=champ('p_ang','Orientation, degrés',fr(orientation(o),1));
    h+='<h3>Longueur des côtés, en mètres</h3><div class="cotes">'+o.pts.map((_,i)=>`<label for="k${i}">${lettre(i)}<input class="champ" id="k${i}" data-k="${i}" inputmode="decimal" autocomplete="off" value="${fr(longueur(o,i))}"></label>`).join('')+'</div>';
    h+=`<div class="act"><button id="couper" aria-pressed="${E.outil==='couper'}">Couper un côté</button></div>`;
    h+='<div class="res">'+(o.kind==='bat'?li('Emprise',fr(aire(o.pts),0)+' m²')+li('Surface de plancher',enM2(plancher(o)))+li('Surface habitable',enM2(habitable(o,ratio())))+li('Hauteur totale',fr(hautTout(o))+' m'):li('Surface',fr(aire(o.pts),0)+' m²')+contenu(o)+(o.kind==='parking'?li('Places de stationnement',places(o).n):''))+'</div>'+(o.kind==='bat'?detail(o):'');
   }
   h+='<div class="act">'+(o.kind!=='terrain'?'<button id="dupli">Dupliquer</button>':'')+'<button id="suppr">Supprimer</button></div>';
  }
  const actif=document.activeElement?.id;$('props').innerHTML=h;if(o?.kind==='bat')$('p_toit').value=o.toit;if(actif&&actif!=='nom')$(actif)?.focus({preventScroll:true});
  const t=totaux(E.S.objs,ratio()),pc=x=>x===null?'':' · '+fr(x,0)+' %';
  $('total').innerHTML=li('Terrain',fr(t.terrain,0)+' m²')+li('Emprise bâtie',fr(t.emprise,0)+' m²'+pc(t.partEmprise))+li('Surface de plancher',enM2(t.plancher))+li('Surface habitable',enM2(t.habitable))+(M.lignesPlan?.()||'')+li('Espaces verts',fr(t.vert,0)+' m²'+pc(t.partVert))+li('Stationnement',t.places+' places');
  ecrire('ratio','Ratio : '+enRatio(ratio()));
 }
 const officielle=()=>{
  const c=terrains().map(contenance);if(!c.length||c.some(x=>!x||x.inconnues.length))return'';
  const a=fr(c.reduce((s,x)=>s+x.total,0),0);return a===fr(totaux(E.S.objs).terrain,0)?'':' Contenance cadastrale : '+a+' m².';
 };
 const AIDES={choisir:()=>choisi()?.kind==='bat'?'Glisser le bâtiment pour le déplacer, une poignée pour l\'étirer, un « + » pour créer un angle. Cliquer sur une cote pour saisir une valeur exacte.':'Cliquer sur un élément pour le modifier. Glisser dans le vide pour tourner la vue.',
  parcelles:()=>'Cliquer sur les parcelles à regrouper. Terrain : '+fr(terrains().reduce((a,t)=>a+aire(t.pts),0),0)+' m²'+(terrains().length>1?', en '+terrains().length+' morceaux séparés.':'.')+officielle(),
  mesurer:()=>E.mesure?'Cliquer sur le second point.':'Cliquer sur deux points. Les coins attirent le curseur. Cliquer sur une mesure pour l\'effacer.',arbre:()=>'Cliquer à l\'endroit où planter l\'arbre.',
  couper:()=>'Cliquer sur un côté à l\'endroit de la coupe, puis pousser une moitié pour créer un décroché.',tracer:()=>E.trace?.pts.length>2?'Cliquer sur le premier point ou sur « Terminer la forme ».':'Cliquer pour poser les points de la forme, un par un.'};
 function bandeau(){$('aide').textContent=AIDES[E.outil]();$('finir').hidden=!(E.trace&&E.trace.pts.length>2);$('stop').hidden=E.outil==='choisir'}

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
  if(s.perdu)l.push('Parcelles et bâtiments voisins non affichés : le cadastre n’a pas pu être relu. Recharger la page pour réessayer.');
  else if(s.id){
   l.push((s.cadastre.date?'Parcelles : cadastre publié le '+jour(s.cadastre.date)+'.':'Parcelles : cadastre, date de publication non fournie.')+(s.cadastre.ancien?' Mise à jour impossible aujourd’hui.':'')+' Contours indicatifs, sans valeur de bornage.');
   if(s.manquantes?.length)l.push('Absentes du cadastre publié : '+s.manquantes.join(', ')+'.');
   if(s.absentes?.length)l.push('Parcelles voisines non affichées pour '+s.absentes.join(' et ')+' : cadastre indisponible.');
   if(s.limitees)l.push('Seules les parcelles voisines les plus proches sont affichées.');
   l.push(batiments(s));
  }
  $('sources').hidden=!l.length;ecrire('sources',l.join(' '));
 }

 Object.assign(M,{panneau,noterFacades,bandeau,sources});
})();
