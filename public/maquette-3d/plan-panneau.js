/* Le panneau de droite et la phrase d'aide du mode Plan 2D. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr,esc}=M,{P}=T;
 const {lg,sub}=window.MaquetteGeometrie,{long}=window.PlanCalculs,K=window.MaquetteCalculs,{enM2}=K,L=window.PlanProjet;
 const {niv,contour,objet,niveaux,nomNiveau,couleur,logement,exterieur}=T;
 const SOUS=['Parking','Cave','Local vélos','Local déchets','Local technique','Palier','Escalier','Ascenseur','Gaine technique','Pièce'];
 const USAGES=['Séjour-cuisine','Séjour','Cuisine','Chambre','Entrée','Dégagement','SDB','SDE','WC','Dressing','Cellier','Bureau','Palier','Hall d’entrée','Escalier','Ascenseur','Local vélos','Local déchets','Gaine technique','Balcon','Loggia','Pièce'];
 /* Les noms de pièces proposés : ceux d'un sous-sol, ceux d'un rez-de-chaussée en parking, ou ceux d'un étage. */
 const usages=()=>T.sousTerre()?SOUS:T.enParking()?['Parking','Commerce','Local technique',...USAGES]:USAGES;
 const TYPES={cloison:['Cloison','Cloison, 7 cm'],mur:['Mur','Mur, 18 cm'],facade:['Mur extérieur','Mur extérieur, 30 cm']};

 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 const options=(l,choix)=>l.map(([v,t])=>`<option value="${esc(v)}"${v===choix?' selected':''}>${esc(t)}</option>`).join('');
 const champ=(id,l,v)=>`<div class="lig"><label for="${id}">${l}</label><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${v}"></div>`;
 const appartient=v=>`<div class="lig"><label for="q_log">Appartient à</label><select class="champ" id="q_log">${options([['','Non attribué'],['commun','Communs'],...niv().logements.map(l=>[l.id,'Logement '+l.nom]),['+','Nouveau logement']],v||'')}</select></div>`;
 const pastille=l=>`<span class="pastille" style="background:${couleur(l)}"></span>`;
 const retour=()=>`<button class="lien retour" data-va="">‹ ${esc(objet().nom)}, ${nomNiveau()}</button>`;

 /* Pièces d'un logement, SHAB, puis annexes. */
 function tableau(l){
  const b=logement(l),ligne=(k,id,nom,s,c='')=>`<tr${c}><th scope="row"><button class="lien" data-va="${k}" data-i="${id}">${esc(nom)}</button></th><td>${enM2(s)}</td></tr>`,leger=' class="leger"';
  return`<table class="niveaux"><thead><tr><th scope="col">Pièce</th><th scope="col">Surface</th></tr></thead><tbody>${b.ps.map(p=>ligne('piece',p.t.id,p.t.nom,p.s)).join('')}</tbody><tfoot><tr><th scope="row">SHAB</th><td>${enM2(b.s)}</td></tr>`
   +b.hors.map(p=>ligne('piece',p.t.id,p.t.nom,p.s,leger)).join('')+b.bal.map((x,i)=>ligne('balcon',x.id,exterieur()+(b.bal.length>1?' '+(i+1):''),x.l*x.p,leger)).join('')
   +(b.bal.length+b.hors.length?`<tr><th scope="row">Total annexes</th><td>${enM2(b.b)}</td></tr>`:'')+'</tfoot></table>';
 }

 /* Une fiche par sorte d'élément choisi. */
 const FICHES={
  log(o){
   return`<div class="tete"><h2>${pastille(o.id)}Logement ${esc(o.nom)}</h2><span class="typo">${logement(o).type}</span></div><div class="lig"><label for="q_nom">Numéro ou nom</label><input class="champ" id="q_nom" maxlength="60" autocomplete="off" value="${esc(o.nom)}"></div>`+(T.enParking()?'<p class="alerte">Ce logement ne compte pas : le niveau est en parking.</p>':'')+(coupe(o)?`<p class="alerte">Logement coupé par ${o.coupe.etage?'le nouveau contour de l’étage':'la séparation du bâtiment'} : il reste ${enM2(o.coupe.reste)} sur ${enM2(o.coupe.avant)}.${o.coupe.etage?'':' L’autre morceau est dans l’autre partie.'}</p>`:'')+tableau(o)
    +(T.actif===o.id?'<p class="note">Cliquer sur les pièces du plan pour les ajouter à ce logement ou les retirer.</p><div class="act"><button id="q_ok" class="rose">Terminer</button></div>':'<div class="act"><button id="q_pres">Voir de près</button><button id="q_pieces">Ajouter ou retirer des pièces</button><button id="q_suppr">Dissoudre le logement</button></div>');
  },
  piece(o){
   const p=T.lu.pieces.find(x=>x.t===o),l=niv().logements.find(x=>x.id===o.log);
   return`<h2>${esc(o.nom)}</h2><div class="lig"><label for="q_usage">Pièce</label><select class="champ" id="q_usage">${options([...new Set([o.nom,...usages()])].map(u=>[u,u]),o.nom)}</select></div><div class="lig"><label for="q_nom">Nom affiché</label><input class="champ large" id="q_nom" maxlength="60" autocomplete="off" value="${esc(o.nom)}"></div>`+(T.sousTerre()||!T.habitable(o)?'':appartient(o.log))
    +(p?`<div class="res">${li('Surface',enM2(p.s))}${li('Plus grande longueur',fr(Math.max(p.l,p.h))+' m')}${li('Plus grande largeur',fr(Math.min(p.l,p.h))+' m')}</div>`:'')+(l?`<div class="act"><button data-va="log" data-i="${l.id}">Voir le logement ${esc(l.nom)}</button></div>`:'');
  },
  ouv:o=>`<h2>${T.OUVERTURES[o.type][0]}</h2>`+(T.muree(o)?'<p class="alerte">Contre l’autre partie du bâtiment : cette ouverture est gardée, mais ne se voit pas en 3D.</p>':'')+(T.enterree(o)?'<p class="alerte">Enterrée : la terre monte devant cette ouverture. Elle est gardée. La déplacer vers une façade dégagée, ou changer l’altitude du bâtiment.</p>':'')+champ('q_l','Largeur, m',fr(o.l))+(o.type==='porte'?'<div class="act"><button id="q_cote">Changer de côté</button><button id="q_charn">Inverser les gonds</button></div>':'')+'<div class="act"><button id="q_suppr">Supprimer</button></div>',
  balcon:o=>'<h2>'+exterieur()+'</h2>'+champ('q_l','Longueur, m',fr(o.l))+champ('q_p','Profondeur, m',fr(o.p))+appartient(o.log)+`<div class="res">${li('Surface',enM2(o.l*o.p))}</div><p class="note">Hors SHAB : cette surface va dans les annexes.</p><div class="act"><button id="q_suppr">Supprimer</button></div>`,
  ...T.fichesParking,
  meuble:o=>`<h2>${T.NOMS[o.type]}</h2><p class="note">Glisser pour déplacer.</p><div class="act"><button id="q_tourner">Tourner</button><button id="q_dup">Dupliquer</button><button id="q_suppr">Supprimer</button></div>`,
  mur(o){
   if(T.facade(o.id)){
    const {a,b}=T.cotes(contour())[+o.id.slice(1)];
    return`<h2>Façade</h2><div class="res">${li('Épaisseur','30 cm')}${li('Longueur',fr(lg(sub(b,a)))+' m')}</div><p class="note">Le contour vient du bâtiment dessiné en 3D. Le modifier là-bas met à jour le plan.</p><div class="act"><button id="q_3d">Modifier dans la vue 3D</button></div>`;
   }
   return`<h2>${TYPES[o.type][0]}</h2><div class="lig"><label for="q_type">Type</label><select class="champ" id="q_type">${options(Object.entries(TYPES).map(([k,t])=>[k,t[1]]),o.type)}</select></div><div class="res">${li('Longueur',fr(long(o))+' m')}</div><p class="note">Glisser le mur pour le déplacer : les surfaces se recalculent. Cliquer sur une distance rose pour saisir une valeur exacte.</p><div class="act"><button id="q_suppr">Supprimer le mur</button></div>`;
  }
 };
 /* ---------- listes qui s'ouvrent ---------- */
 const ouverts=new Set();
 const volet=(cle,titre,droite,corps)=>{const o=ouverts.has(cle);return`<section class="onglet"><button class="tetiere" data-onglet="${cle}" aria-expanded="${o}"><b>${titre}</b><span>${droite}</span></button>${o?`<div class="corps">${corps()}</div>`:''}</section>`};
 function basculer(cle){ouverts.has(cle)?ouverts.delete(cle):ouverts.add(cle);panneau();document.querySelector('[data-onglet="'+cle+'"]')?.focus({preventScroll:true})}
 /* Une ligne par typologie présente au niveau ; ses logements s'ouvrent au clic. */
 function typologies(){
  const l=niv().logements;if(!l.length)return'<h3>Logements</h3><p class="note">Aucun logement. Remplir la granulométrie, ou prendre l’outil « Logement » et cliquer sur ses pièces.</p>';
  const par=new Map();for(const x of l){const b=logement(x);if(!par.has(b.type))par.set(b.type,[]);par.get(b.type).push({x,s:b.s})}
  return'<h3>Logements</h3>'+(T.enParking()?'<p class="alerte">'+(l.length>1?'Ces logements ne comptent pas':'Ce logement ne compte pas')+' : le niveau est en parking.</p>':'')+[...par.keys()].sort().map(t=>{
   const g=par.get(t),s=g.reduce((a,e)=>a+e.s,0);
   return volet(t,t==='à compléter'?'À compléter':t,g.length+(g.length>1?' logements':' logement')+' · '+enM2(s).replace(' ','\u00a0'),()=>'<ul class="logs">'+g.map(({x,s})=>`<li><button data-va="log" data-i="${x.id}">${pastille(x.id)}<b>${esc(x.nom)}</b><span></span><strong>${enM2(s)}</strong></button></li>`).join('')+'</ul><p class="note moy">Moyenne : '+enM2(s/g.length)+'</p>');
  }).join('');
 }
 /* Le niveau affiché, quand rien n'est choisi : une fiche en trois onglets. */
 let page='composer';
 const montrerOnglet=M.onglets('onglets2',k=>{page=k;panneau()});
 const boutons=(l,cle,t)=>`<div class="act">${l.map(i=>`<button data-${cle}="${i}">${t(nomNiveau(i))}</button>`).join('')}</div>`,autres=()=>T.numeros().filter(i=>i!==T.iv&&memeUsage(i));
 /* Un niveau se copie vers un niveau du même usage : entre sous-sols, ou entre étages, rez-de-jardin compris. */
 const memeUsage=i=>T.sousTerre(i)===T.sousTerre()&&L.enParking(L.lireNiv(T.plan,i))===T.enParking();
 const somme=l=>l.reduce((a,p)=>a+p.s,0);
 /* Ce que la 3D estime pour ce niveau. */
 const leNiveau=()=>T.iv===K.RDJ?K.rdj(objet(),undefined,M.projet.info(objet())):niveaux()[T.iv];
 const ONGLETS={
  composer:()=>T.caseParking()+(T.enParking()?T.parking():T.granulometrie()),
  logements(){
   const sans=T.lu.pieces.filter(p=>!p.t.log);
   return typologies()+(sans.length?`<p class="alerte">${sans.length>1?sans.length+' pièces ne sont attribuées':'Une pièce n’est attribuée'} à aucun logement (${enM2(somme(sans))}).</p>`:'');
  },
  niveau(){
   const l=autres(),copier=l.length?'<h3>Copier ce niveau vers</h3>'+boutons(l,'vers',t=>t):'';if(T.enParking())return T.niveauParking()+copier;
   const shab=somme(niv().logements.map(l=>logement(l))),e=leNiveau(),d=shab-e.habitable;
   return`<div class="res">${li('SHAB dessinée',enM2(shab))}${li('Estimée dans la 3D',enM2(e.habitable))}${li('Écart',(d>=0?'+':'−')+' '+enM2(Math.abs(d)))}${li('Communs',enM2(somme(T.lu.pieces.filter(p=>p.t.log==='commun'))))}</div>`+(e.hors?'<p class="note">Ce RDJ est hors total : ses surfaces ne comptent pas encore dans le projet.</p>':'')
    +copier;
  }
 };
 /* Un niveau sans aucun dessin : comment commencer, le même mot dans les trois onglets. */
 function vide(){
  if(T.enParking())return T.parkingVide(autres().filter(i=>L.occupe(L.lireNiv(T.plan,i))),l=>boutons(l,'depuis',t=>'Partir du '+t.replace('Sous','sous')));
  const src=autres().filter(i=>L.dessine(L.lireNiv(T.plan,i)));
  return'<p class="note">Ce niveau est vide. Remplir la granulométrie, tracer des murs avec les outils, ou partir d’un niveau déjà dessiné.</p>'+(src.length?boutons(src,'depuis',t=>'Partir '+(t.startsWith('Attique')?'de l’a'+t.slice(1):t.startsWith('Combles')?'des c'+t.slice(1):'du '+t)):'');
 }
 /* Un logement traversé par la coupe d'un bâtiment séparé, tant qu'il n'a pas été repris : sa surface est encore celle qui restait. */
 const coupe=l=>l.coupe&&Math.abs(logement(l).s-l.coupe.reste)<.1;
 const coupes=()=>{const l=niv().logements.filter(coupe);return l.length?`<p class="alerte">${l.length>1?'Logements coupés':'Logement coupé'} ${l.every(x=>x.coupe.etage)?'par le nouveau contour de l’étage':'par la séparation'} : ${l.map(x=>esc(x.nom)+', reste '+enM2(x.coupe.reste)+' sur '+enM2(x.coupe.avant)).join(' ; ')}.</p>`:''};
 function niveau(){
  const nom=nomNiveau(),plein=T.enParking()?L.occupe(niv()):L.dessine(niv());if(T.sousTerre()&&page==='logements')page='composer';montrerOnglet(page);
  $('onglets2').querySelector('[data-tab=logements]').hidden=T.sousTerre();
  return`<h2>${esc(objet().nom)}, ${nom}</h2>`+(T.message&&(T.message.iv??T.iv)===T.iv?`<p class="alerte">${T.message.texte}</p>`:'')
   +(nom.startsWith('Combles')?'<p class="alerte">Combles : la surface sous 1,80 m de hauteur n’est pas encore retirée de la SHAB.</p>':'')
   +T.motEnterrees()+T.motMurees()+T.motEscalier()+coupes()
   +(plein||page==='composer'?ONGLETS[page]():'')+(plein?'':vide());
 }
 function panneau(){
  if(!T.ouvert)return;
  const o=T.sel&&T.trouver(),p=T.plan,actif=document.activeElement?.id;
  if(o)montrerOnglet(null);
  $('props2d').innerHTML=o?retour()+FICHES[T.sel.k](o):niveau();
  if(actif&&/^q_/.test(actif)&&actif!=='q_nom')$(actif)?.focus({preventScroll:true});
  total();$('refus2').hidden=!M.projet.etat.refus;
  $('annuler2').disabled=!p.hist.length;$('retablir2').disabled=!p.futur.length;
  $('etages').innerHTML=T.numeros().map(i=>`<button data-iv="${i}" aria-pressed="${i===T.iv}">${nomNiveau(i)}</button>`).reverse().join('');
 }
 /* Le bas du panneau : la variante entière, tous bâtiments et tous niveaux réunis. */
 function total(){
  const t=P.total(P.active),l=M.projet.unites(),cle=window.MaquetteSeparer.cle,sp=enM2(M.projet.bilan().plancher);
  $('titreTotal').textContent=P.active.nom;T.bouton(t);
  M.chiffres('chiffres2',[['Plancher',sp],['SHAB',enM2(t.s)],['Logements',t.n],...(t.n?[['Moyenne',enM2(t.s/t.n)]]:[]),['Niveaux',t.faits+' sur '+t.niveaux]]);
  $('total2d').innerHTML=(l.length>1?`<div class="lig"><label for="q_bat">Bâtiment affiché</label><select class="champ" id="q_bat">${options(l.map(o=>[String(cle(o)),o.nom]),String(T.bat))}</select></div>`:'')+li('Surface de plancher',sp)+li('Niveaux aménagés',t.faits+' sur '+t.niveaux)+li('Logements',t.n)+(t.n?li('Répartition',t.types):'')+li('SHAB',enM2(t.s))+(t.n?li('Moyenne par logement',enM2(t.s/t.n)):'')+(t.b?li('Annexes',enM2(t.b)):'');
 }

 const AIDES={choisir:'Cliquer sur une pièce, un mur ou un meuble. Glisser un mur pour le déplacer : les surfaces se recalculent.',mesurer:'Cliquer sur deux points pour mesurer.',
  cloison:'Cliquer au départ puis à l’arrivée de la cloison. Elle s’accroche aux murs. Échap pour arrêter.',mur:'Cliquer au départ puis à l’arrivée du mur. Il s’accroche aux autres murs. Échap pour arrêter.',
  ...T.aidesParking,
  porte:'Cliquer sur un mur pour y poser une porte.',fenetre:'Cliquer sur une façade pour y poser une fenêtre.',balcon:'Cliquer sur une façade pour y accrocher un balcon.',logement:'Cliquer sur une pièce pour commencer un logement, puis sur les autres pour les ajouter ou les retirer.'};
 function aide(){T.dire(AIDES[T.outil]||'Cliquer dans une pièce pour poser l’élément « '+T.NOMS[T.outil].toLowerCase()+' ».');$('stop2').hidden=T.outil==='choisir'}

 Object.assign(T,{panneau,aide,li,options,champ,basculer,replier:()=>ouverts.clear()});
})();
