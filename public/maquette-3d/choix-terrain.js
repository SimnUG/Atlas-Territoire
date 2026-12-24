/* Choisir le terrain de la maquette : adresse, carte, parcelles et validation (road book 2). */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {dans}=node?require('./geometrie'):root.MaquetteGeometrie,{unir}=node?require('./union'):root.MaquetteUnion;
 const {centreDe,repere,enDegres,enMetres,reference,preparer}=node?require('./terrain-reel'):root.MaquetteTerrain;
 const MAX=30,ZOOM_PARCELLES=17,ZOOM_NUMEROS=18,COTE=1190,METRES=111195; // le service accepte 1 200 m de côté

 /* ---------- règles, sans lien avec l'écran ---------- */
 const polygones=g=>g.type==='Polygon'?[g.coordinates]:g.coordinates;
 /* Où ouvrir la carte et quoi dire, selon la précision de l'adresse trouvée. */
 function precision(type){
  if(type==='housenumber')return{zoom:19,message:''};
  if(type==='municipality')return{zoom:14,message:'Zoomer jusqu’au terrain pour voir les parcelles.'};
  return{zoom:18,message:'Numéro non trouvé : la carte est centrée sur la rue.'};
 }
 const largeur=lat=>METRES*Math.cos(lat*Math.PI/180);
 const contient=(a,b)=>a[0]<=b[0]&&a[1]<=b[1]&&a[2]>=b[2]&&a[3]>=b[3],touche=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
 /* Zones à demander pour couvrir l'écran : une seule en général, plusieurs sur un très grand écran.
  * Une marge est ajoutée si elle tient, pour que les petits déplacements n'attendent pas le serveur. */
 function decouper([w,s,e,n],marge=.25){
  const k=largeur((s+n)/2),l=(e-w)*k,h=(n-s)*METRES,nx=Math.ceil(l/COTE),ny=Math.ceil(h/COTE),mx=Math.min(marge*l,(nx*COTE-l)/2)/k,my=Math.min(marge*h,(ny*COTE-h)/2)/METRES;
  const x=i=>w-mx+(e-w+2*mx)*i/nx,y=j=>s-my+(n-s+2*my)*j/ny,r=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)r.push([x(i),y(j),x(i+1),y(j+1)].map(v=>Math.round(v*1e6)/1e6));
  return r;
 }
 /* Parcelle reçue du serveur, avec le rectangle qui la contient. */
 function parcelle(p){
  let w=Infinity,s=Infinity,e=-Infinity,n=-Infinity;
  for(const [a] of polygones(p.geometry))for(const [x,y] of a){w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y)}
  return{id:p.id,surface_m2:p.surface_m2>0?p.surface_m2:null,geometry:p.geometry,cadre:[w,s,e,n]};
 }
 const sur=(p,q)=>touche(p.cadre,[...q,...q])&&polygones(p.geometry).some(([a,...trous])=>dans(q,a)&&!trous.some(t=>dans(q,t)));
 /* Parcelle située sous un point, ou undefined. */
 const trouver=(parcelles,q)=>{for(const p of parcelles)if(sur(p,q))return p};
 /* Où écrire le numéro : toujours à l'intérieur, au milieu du passage le plus large à mi-hauteur. */
 function etiquette(p){
  let choix=null;
  for(const anneaux of polygones(p.geometry)){
   const ys=anneaux[0].map(q=>q[1]),bas=ys.reduce((a,b)=>Math.min(a,b)),haut=ys.reduce((a,b)=>Math.max(a,b));
   for(const part of [.5,.35,.65]){
    const y=bas+(haut-bas)*part,xs=[];
    for(const a of anneaux)for(let i=1;i<a.length;i++){const [x0,y0]=a[i-1],[x1,y1]=a[i];if(y0>y!==y1>y)xs.push(x0+(y-y0)*(x1-x0)/(y1-y0))}
    xs.sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i+=2){const l=xs[i]-xs[i-1];if(!choix||l>choix.l*(part===.5?1:1.5))choix={l,q:[(xs[i]+xs[i-1])/2,y]}}
   }
  }
  return choix?choix.q:[(p.cadre[0]+p.cadre[2])/2,(p.cadre[1]+p.cadre[3])/2];
 }
 /* Les parcelles choisies. Le contour du terrain vient du même calcul que dans la maquette. */
 function creerSelection(){
  const choisies=new Map();
  const liste=()=>[...choisies.values()];
  return{
   liste,a:id=>choisies.has(id),ids:()=>[...choisies.keys()].sort(),
   /* « ajoutee », « retiree » ou « limite ». */
   basculer(p){
    if(choisies.delete(p.id))return'retiree';
    if(choisies.size>=MAX)return'limite';
    choisies.set(p.id,p);return'ajoutee';
   },
   remplacer(l){choisies.clear();for(const p of l)choisies.set(p.id,p)},
   resume(){
    const l=liste().sort((a,b)=>a.id<b.id?-1:1),g=l.map(p=>p.geometry);
    let contours=[];
    if(l.length){const c=centreDe(g),plan=repere(c),retour=enDegres(c);contours=unir(g.map(x=>enMetres(x,plan))).map(m=>m.pts.map(retour))}
    return{nombre:l.length,total:l.reduce((a,p)=>a+(p.surface_m2||0),0),inconnues:l.filter(p=>!p.surface_m2).map(p=>reference(p.id)),contours};
   }
  };
 }
 /* Une autre adresse est cherchée : que deviennent les parcelles choisies ?
  * « recentrer » : c'est la même adresse, rien ne se vide. « changer » : rien à perdre, la sélection se vide.
  * « demander » : elles ne sont dans aucune maquette. maquettes : les parcelles de chacune ;
  * absentes : celles que le cadastre ne publie plus, et que la carte n'a donc pas pu reprendre. */
 function avantDeChanger({ici,nouvelle,ids,maquettes,absentes=[]}){
  if(ici&&ici.texte===nouvelle.texte&&ici.code_insee===nouvelle.code_insee)return'recentrer';
  const cle=l=>l.filter(id=>!absentes.includes(id)).sort().join();
  return!ids.length||maquettes.some(l=>cle(l)===cle(ids))?'changer':'demander';
 }
 const api={MAX,avantDeChanger,precision,decouper,parcelle,trouver,etiquette,creerSelection,contient,touche};
 if(node){module.exports=api;return}
 root.MaquetteChoix=api;

 /* ---------- la page ---------- */
 const L=root.L,$=id=>document.getElementById(id);
 const ETAT='atlas-maquette-3d-choix-v1',PASSAGE='atlas-maquette-3d-ouvrir-v1';
 const nb=v=>v.toLocaleString('fr-FR'),jour=d=>d.split('-').reverse().join('/'),et=l=>l.length>1?l.slice(0,-1).join(', ')+' et de '+l.at(-1):l[0]||'';
 const dire=(id,t)=>{const p=$(id);if(p.textContent!==t)p.textContent=t;p.hidden=!t};
 const lire=(cle)=>{try{return JSON.parse(sessionStorage.getItem(cle))}catch{return null}};
 const ecrire=(cle,v)=>{try{sessionStorage.setItem(cle,JSON.stringify(v))}catch{}};

 const selection=creerSelection(),communes=new Map(); // communes lues : nom, date et état du cadastre
 let adresse=null,carte=null,fonds=null,origine=null; // origine : maquette que l'on vient de quitter pour changer son terrain
 let absentes=[]; // parcelles de cette maquette que le cadastre ne publie plus
 const garder=()=>ecrire(ETAT,{adresse,origine,absentes,parcelles:selection.liste().map(({id,surface_m2,geometry})=>({id,surface_m2,geometry})),communes:[...communes.values()],
  vue:carte?[carte.getCenter().lat,carte.getCenter().lng,carte.getZoom()]:null});

 /* ---------- champ d'adresse ---------- */
 function champ(boite){
  const saisie=boite.querySelector('input'),liste=boite.querySelector('ul'),avis=boite.querySelector('p');
  let trouvees=[],actif=-1,minuteur=0,requete=null;
  const message=(t,attente)=>{avis.textContent=t;avis.hidden=!t;avis.classList.toggle('attente',!!attente)};
  const marquer=i=>{
   actif=i;[...liste.children].forEach((li,j)=>li.setAttribute('aria-selected',j===i));
   if(i>=0){saisie.setAttribute('aria-activedescendant',liste.children[i].id);liste.children[i].scrollIntoView({block:'nearest'})}else saisie.removeAttribute('aria-activedescendant');
  };
  const fermer=()=>{liste.hidden=true;saisie.setAttribute('aria-expanded','false');marquer(-1)};
  const arreter=()=>{clearTimeout(minuteur);requete?.abort();requete=null};
  const choisir=i=>{const a=trouvees[i];if(!a)return;arreter();fermer();saisie.value=a.texte;saisie.blur();choisirAdresse(a)};
  function montrer(){
   liste.replaceChildren(...trouvees.map((a,i)=>{
    const li=document.createElement('li'),d=document.createElement('small');
    li.id=liste.id+'-'+i;li.setAttribute('role','option');li.textContent=a.texte;d.textContent=[a.code_postal,a.commune].filter(Boolean).join(' ');li.append(d);
    li.onclick=()=>choisir(i);return li;
   }));
   liste.hidden=false;saisie.setAttribute('aria-expanded','true');marquer(-1);
  }
  async function chercher(q){
   const r=requete=new AbortController(),lent=setTimeout(()=>{if(r===requete)message('Recherche de l’adresse…',true)},700);
   try{
    const rep=await fetch('/api/recherche?'+new URLSearchParams({adresse:q}),{signal:r.signal});
    if(rep.status===401)throw Object.assign(Error(),{status:401});
    if(!rep.ok)throw Error();
    const d=await rep.json();if(r!==requete)return;
    trouvees=d.resultats.filter(a=>Number.isFinite(a.longitude)&&Number.isFinite(a.latitude)).map(a=>({texte:a.adresse,commune:a.commune,code_postal:a.code_postal,code_insee:a.code_insee,type:a.type,longitude:a.longitude,latitude:a.latitude}));
    if(trouvees.length){message('');montrer()}else{fermer();message('Adresse introuvable en Loire-Atlantique et en Vendée.')}
   }catch(e){
    if(r!==requete)return;
    trouvees=[];fermer();message(e.status===401?'Se reconnecter pour continuer.':'La recherche d’adresse ne répond pas. Réessayer dans un instant.');
   }finally{clearTimeout(lent)}
  }
  saisie.addEventListener('input',()=>{
   arreter();trouvees=[];fermer();message('');const q=saisie.value.trim();
   if(q.length>=3)minuteur=setTimeout(chercher,220,q.slice(0,180));
  });
  saisie.addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();if(!liste.hidden)choisir(Math.max(0,actif))}
   else if(e.key==='Escape'){arreter();fermer()}
   else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&trouvees.length){
    e.preventDefault();const bas=e.key==='ArrowDown',n=trouvees.length;
    if(liste.hidden)montrer();
    marquer(actif<0?(bas?0:n-1):(actif+(bas?1:n-1))%n);
   }
  });
  liste.addEventListener('mousedown',e=>e.preventDefault()); // garder le curseur dans le champ
  document.addEventListener('pointerdown',e=>{if(!boite.contains(e.target))fermer()});
  return{saisie,poser(t){arreter();fermer();message('');saisie.value=t}};
 }
 const champ1=champ($('recherche1')),champ2=champ($('recherche2'));

 /* Des parcelles choisies ailleurs restent dans le terrain : le rappeler quand aucune n'est à l'écran. */
 function rappel(){
  const l=selection.liste(),v=vue(),n=l.length;
  return n&&!l.some(p=>touche(p.cadre,v))?(n>1?n+' parcelles déjà choisies ailleurs sont gardées.':'Une parcelle déjà choisie ailleurs est gardée.')+' « Tout effacer » pour repartir de zéro.':'';
 }
 /* Une nouvelle adresse démarre un nouveau terrain (road book 3) : l'ancien reste dans « Mes maquettes ». */
 function choisirAdresse(a){
  const suite=avantDeChanger({ici:adresse,nouvelle:a,ids:selection.ids(),maquettes:root.MesMaquettes.biblio.toutes().map(f=>root.MaquetteBibliotheque.parcelles(f.S)),absentes});
  if(suite==='demander')return demanderAvant(a);
  if(suite==='changer')repartir();
  allerA(a);
 }
 /* Oublier l'ancien terrain sur cet écran. Les maquettes enregistrées ne changent pas. */
 function repartir(){
  requete?.abort();requete=null;clearTimeout(attente);pannes.clear();
  origine=null;absentes=[];selection.remplacer([]);
  bref('');dire('avis','');etat('');
 }
 function demanderAvant(a){
  const d=$('quitter'),continuer=()=>{repartir();d.close();allerA(a)};
  dire('quitterAvis','');
  $('quitterGarder').onclick=()=>{
   if(!enregistrerTerrain())return dire('quitterAvis','Ce terrain n’a pas pu être enregistré : ce navigateur n’a plus de place, ou refuse d’enregistrer. Rien n’a changé.');
   continuer();bref('Terrain précédent enregistré dans « Mes maquettes ».');
  };
  $('quitterOublier').onclick=continuer;$('quitterAnnuler').onclick=()=>d.close();
  d.onclose=()=>{champ1.poser(adresse?.texte||'');champ2.poser('')};
  d.showModal();
 }
 /* Les parcelles choisies deviennent une maquette sans bâtiment. Rend false si le navigateur refuse. */
 function enregistrerTerrain(){
  const l=selection.liste().map(({id,surface_m2,geometry})=>({id,surface_m2,geometry})),codes=[...new Set(l.map(p=>p.id.slice(0,5)))].sort();
  return root.MaquetteProjet.creer({stockage:()=>localStorage}).enregistrerTerrain(preparer({code_insee:codes[0],commune:codes.map(c=>communes.get(c)?.nom||c).join(' et '),parcelles:l,voisines:[]}),adresse);
 }
 function allerA(a){
  adresse=a;
  const {zoom,message}=precision(a.type);
  montrerParcelles();
  if(location.search)history.replaceState(null,'',location.pathname+'#parcelles'); // recharger ne ramène pas l'ancien terrain
  poserEpingle();panneau();
  carte.setView([a.latitude,a.longitude],zoom,{animate:false});garder();
  dire('avis',[message,rappel()].filter(Boolean).join(' '));
  // Vue d'une commune entière : son cadastre se prépare déjà, avant le zoom sur le terrain.
  if(zoom<ZOOM_PARCELLES)preparerCommune(a);else lancer();
 }

 /* ---------- passer d'un écran à l'autre ---------- */
 const surCarte=()=>location.hash==='#parcelles';
 function afficher(){
  const c=surCarte();
  $('ecranAdresse').hidden=c;$('ecranParcelles').hidden=!c;
  if(c)return;
  const n=selection.liste().length,liste=location.hash==='#maquettes';
  root.MesMaquettes.afficher();
  $('revenir').hidden=!carte;$('revenir').querySelector('small').textContent=n?n+(n>1?' parcelles choisies':' parcelle choisie'):adresse?.texte||'';
  champ1.poser(adresse?.texte||'');
  if(liste)return $('maquettes').scrollIntoView();
  champ1.saisie.focus({preventScroll:true});champ1.saisie.select();
 }
 function montrerParcelles(){
  if(!surCarte())history.pushState(null,'',location.pathname+'#parcelles');
  afficher();
  if(!carte)creerCarte();else carte.invalidateSize({animate:false});
  champ2.poser('');
 }
 addEventListener('popstate',()=>{
  if(!surCarte())return afficher();
  if(!carte)return location.reload();
  montrerParcelles();
 });
 $('retour').onclick=()=>{history.pushState(null,'',location.pathname);afficher()};
 $('revenir').onclick=montrerParcelles;
 // Page rendue telle quelle par le bouton Précédent : la maquette ouverte entre-temps devient l'origine.
 addEventListener('pageshow',e=>{if(e.persisted)origine=lire(ETAT)?.origine||origine});

 /* ---------- carte ---------- */
 const connues=new Map(),couches=new Map(),numeros=new Map();let contour=null,epingle=null,survolee=null,rendu=null;
 function creerCarte(){
  // Cliquer sert à choisir : deux clics rapides sur des parcelles voisines ne doivent pas zoomer.
  carte=api.carte=L.map('carte',{doubleClickZoom:false,zoomControl:false,maxZoom:21,minZoom:7,center:[46.9,-1.6],zoom:9,attributionControl:true});
  carte.attributionControl.setPrefix(false);carte.attributionControl.addAttribution('Cadastre Etalab');
  L.control.zoom({position:'topright',zoomInTitle:'Zoomer',zoomOutTitle:'Dézoomer'}).addTo(carte);
  L.control.scale({imperial:false,position:'bottomright'}).addTo(carte);
  carte.createPane('contour').style.zIndex=450;carte.createPane('numeros').style.zIndex=460;carte.getPane('contour').style.pointerEvents='none';
  rendu=L.canvas({padding:.2});
  // Fonds de l'IGN avec leur secours. Google Maps est coupé ici, pour éviter tout coût.
  fonds=root.AtlasMaps?.create(carte,{google:false,maxZoom:21,onNotice:()=>dessiner()});
  // Pas de cadre bleu autour de la carte à la souris ; il reste au clavier.
  const boite=carte.getContainer();boite.addEventListener('pointerdown',()=>boite.classList.add('souris'));boite.addEventListener('keydown',()=>boite.classList.remove('souris'));
  carte.on('moveend',()=>{dessiner();garder();clearTimeout(attente);attente=setTimeout(lancer,120)});
  carte.on('click',e=>cliquer([e.latlng.lng,e.latlng.lat]));
  if(matchMedia('(hover:hover)').matches){
   let point=null;
   carte.on('mousemove',e=>{if(!point)requestAnimationFrame(()=>{const q=point;point=null;if(q)survoler(visible()?trouver(connues.values(),q):null)});point=[e.latlng.lng,e.latlng.lat]});
   carte.on('mouseout',()=>{point=null;survoler(null)});
  }
 }
 const vue=()=>{const b=carte.getBounds();return[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]};
 const visible=()=>carte.getZoom()>=ZOOM_PARCELLES;
 function fond(mode){
  fonds?.setMode(mode);const photo=mode==='satellite';
  $('fondPlan').setAttribute('aria-pressed',!photo);$('fondPhoto').setAttribute('aria-pressed',photo);$('carte').classList.toggle('photo',photo);
  for(const [id,c] of couches)c.setStyle(style(id));
  dessiner();
 }
 $('fondPlan').onclick=()=>fond('plan');$('fondPhoto').onclick=()=>fond('satellite');

 const latlng=([x,y])=>[y,x],anneaux=g=>polygones(g).map(p=>p.map(a=>a.map(latlng)));
 function style(id){
  const pris=selection.a(id),dessus=survolee===id,photo=$('carte').classList.contains('photo');
  return{color:pris?'#b83e1c':photo?'#fffcf5':'#6e4044',weight:pris?1.5:dessus?2.2:1,opacity:pris||dessus?1:photo?.8:.65,
   fill:pris||dessus,fillColor:pris?'#b83e1c':photo?'#fffcf5':'#b37718',fillOpacity:pris?(dessus?.55:.4):.28};
 }
 function survoler(p){
  const id=p?.id||null;if(id===survolee)return;
  const avant=survolee;survolee=id;for(const x of [avant,id])couches.get(x)?.setStyle(style(x));
 }
 /* Garder à l'écran les parcelles visibles et celles choisies, et rien d'autre. */
 function dessiner(){
  if(!carte)return;
  const z=carte.getZoom(),v=vue(),mx=(v[2]-v[0])*.2,my=(v[3]-v[1])*.2,large=[v[0]-mx,v[1]-my,v[2]+mx,v[3]+my],montrees=new Map();
  if(z>=ZOOM_PARCELLES)for(const p of connues.values())if(touche(p.cadre,large))montrees.set(p.id,p);
  for(const p of selection.liste())montrees.set(p.id,p);
  for(const [id,c] of couches)if(!montrees.has(id)){c.remove();couches.delete(id)}
  for(const p of montrees.values())if(!couches.has(p.id))couches.set(p.id,L.polygon(anneaux(p.geometry),{renderer:rendu,interactive:false,smoothFactor:.4,...style(p.id)}).addTo(carte));
  const lisibles=new Set(),dejaEcrits=z>=19&&fonds?.provider==='ign'&&fonds.mode==='plan'; // le Plan IGN écrit lui-même les numéros
  if(z>=ZOOM_NUMEROS&&!dejaEcrits)for(const p of montrees.values()){
   const t=String(Number(p.id.slice(10))),a=carte.latLngToLayerPoint([p.cadre[1],p.cadre[0]]),b=carte.latLngToLayerPoint([p.cadre[3],p.cadre[2]]);
   if(b.x-a.x<t.length*6.5||a.y-b.y<9)continue; // trop petite à ce zoom pour son numéro
   lisibles.add(p.id);
   if(!numeros.has(p.id))numeros.set(p.id,L.marker(latlng(etiquette(p)),{pane:'numeros',interactive:false,keyboard:false,icon:L.divIcon({className:'numero',iconSize:null,html:'<span>'+t+'</span>'})}).addTo(carte));
  }
  for(const [id,m] of numeros)if(!lisibles.has(id)){m.remove();numeros.delete(id)}
 }
 function poserEpingle(){
  epingle?.remove();epingle=null;
  if(adresse&&carte)epingle=L.marker([adresse.latitude,adresse.longitude],{interactive:false,keyboard:false,icon:L.divIcon({className:'epingle',iconSize:[30,40],iconAnchor:[15,39],
   html:'<svg width="30" height="40" viewBox="0 0 30 40"><path d="M15 39C8 28 2 22 2 14.500a13 13 0 0126 0C28 22 22 28 15 39z" fill="#38171b" stroke="#fffcf5" stroke-width="2"/><circle cx="15" cy="14.500" r="5" fill="#fffcf5"/></svg>'})}).addTo(carte);
 }

 /* ---------- sélection ---------- */
 let effacement=0;
 const bref=t=>{clearTimeout(effacement);dire('bref',t);if(t)effacement=setTimeout(dire,4000,'bref','')};
 function cliquer(q){
  if(!visible())return;
  const p=trouver(connues.values(),q)||trouver(selection.liste(),q);
  if(p)return basculer(p);
  // Ne pas affirmer qu'il n'y a rien tant que le cadastre de cet endroit n'est pas lu.
  bref(lues.some(z=>contient(z,[...q,...q]))?'Pas de parcelle à cet endroit.':'');
 }
 function basculer(p){
  if(selection.basculer(p)==='limite')return bref('Limite de '+MAX+' parcelles atteinte.');
  bref('');dire('avis','');changer();
 }
 function changer(){
  for(const [id,c] of couches)c.setStyle(style(id));
  dessiner();panneau();garder();
 }
 let resume={contours:[]};
 function panneau(){
  resume=selection.resume();
  const {nombre:n,total,inconnues,contours}=resume,l=selection.liste(),codes=[...new Set(l.map(p=>p.id.slice(0,5)))].sort(),nomDe=c=>communes.get(c)?.nom||c;
  $('lieu').textContent=adresse?.texte||codes.map(nomDe).join(' et ')||'Terrain';
  const lieux=codes.length?codes.map(nomDe):adresse?[adresse.commune]:[];
  dire('commune',adresse?lieux.join(' et '):'');
  $('aucune').hidden=n>0;
  $('liste').replaceChildren(...l.map(p=>{
   const li=document.createElement('li'),a=document.createElement('span'),d=document.createElement('small'),s=document.createElement('strong'),b=document.createElement('button');
   a.textContent=reference(p.id);d.textContent=p.id+(codes.length>1?', '+nomDe(p.id.slice(0,5)):'');a.append(d);
   s.textContent=p.surface_m2?nb(p.surface_m2)+' m²':'non fournie';
   b.textContent='×';b.setAttribute('aria-label','Retirer la parcelle '+reference(p.id));b.title='Retirer';b.onclick=()=>basculer(p);
   li.append(a,s,b);return li;
  }));
  const ligne=(t,v)=>{const x=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=t;b.textContent=v;x.append(a,b);return x};
  $('total').replaceChildren(ligne(n>1?'Parcelles':'Parcelle',nb(n)),ligne('Contenance cadastrale',nb(total)+' m²'));
  if(inconnues.length){const x=document.createElement('p');x.className='note';x.textContent='Total sans '+inconnues.join(', ')+' : contenance absente du cadastre.';$('total').append(x)}
  dire('morceaux',contours.length>1?'Terrain en '+contours.length+' morceaux':'');
  dates(codes);
  $('effacer').disabled=!n;$('valider').disabled=!n||n>MAX;
  contour?.remove();contour=null;
  if(carte&&contours.length)contour=L.polygon(contours.map(c=>[c.map(latlng)]),{pane:'contour',interactive:false,fill:false,color:'#b83e1c',weight:4.5,smoothFactor:0,lineJoin:'round'}).addTo(carte);
 }
 /* Date du cadastre : celle des parcelles choisies, sinon celle des communes lues autour de l'adresse. */
 function dates(codes){
  const l=(codes.length?codes:adresse?[adresse.code_insee]:[...communes.keys()]).map(c=>communes.get(c)).filter(c=>c&&['a_jour','ancien'].includes(c.etat));
  const texte=c=>(c.date?'cadastre du '+jour(c.date):'cadastre, date non fournie')+(c.etat==='ancien'?', ancienne version':'');
  const unique=new Set(l.map(texte)).size===1,t=unique?texte(l[0]):l.map(c=>c.nom+' : '+texte(c)).join('. ');
  dire('cadastre',t?t[0].toUpperCase()+t.slice(1)+'. Limites indicatives, sans valeur de bornage.':'');
 }
 $('effacer').onclick=()=>{selection.remplacer([]);dire('avis','');changer()};

 /* ---------- parcelles de la zone affichée ---------- */
 let lues=[],pannes=new Set(),requete=null,suite=null,attente=0;
 function etat(t,bouton,action){dire('etat',t);$('suite').hidden=!bouton;$('suite').textContent=bouton||'';suite=action||null}
 $('suite').onclick=()=>suite?.();
 /* Une seule demande à la fois : la précédente, devenue inutile, est annulée. */
 function nouvelle(){requete?.abort();return requete=new AbortController()}
 async function demander(chemin,r){
  const minuteur=setTimeout(()=>r.abort('delai'),75000);
  try{
   const rep=await fetch('/api/maquette-3d/'+chemin,{signal:r.signal}),d=rep.status===401?null:await rep.json();
   if(!rep.ok)throw Object.assign(Error(d?.erreur||''),{status:rep.status});
   return d;
  }finally{clearTimeout(minuteur)}
 }
 const zone=(z,r,rapide)=>demander('parcelles?'+new URLSearchParams({emprise:z.join(','),...(rapide?{rapide:1}:{})}),r);
 function ranger(d){
  for(const c of d.communes)if(c.etat!=='a_charger'){communes.set(c.code,c);if(c.etat==='indisponible')pannes.add(c.code);else pannes.delete(c.code)}
  if(connues.size>20000){connues.clear();lues=[]}
  for(const p of d.parcelles)if(!connues.has(p.id))connues.set(p.id,parcelle(p));
 }
 const chargement=noms=>etat('Chargement du cadastre de '+et(noms)+'… La première fois, cela peut prendre une trentaine de secondes.');
 function echec(e,refaire){
  if(e.status===401)return etat('Se reconnecter pour continuer.','Se reconnecter',()=>{garder();location.reload()});
  if(e.status===422)return etat(e.message);
  etat(e.status&&e.message||'Atlas ne répond pas. Vérifier la connexion.','Réessayer',refaire);
 }
 async function charger(marge){
  if(!carte||!surCarte())return;
  if(!visible()){
   if(requete&&!requete.preparation){requete.abort();requete=null}
   return etat($('avis').textContent.startsWith('Zoomer')?'':'Zoomer pour voir les parcelles.');
  }
  if($('avis').textContent.startsWith('Zoomer'))dire('avis',rappel());
  const v=vue(),zones=lues.some(z=>contient(z,v))?[]:decouper(v,marge).filter(z=>!lues.some(x=>contient(x,z)));
  if(!zones.length){requete?.abort();requete=null;return bilan()}
  const r=nouvelle(),lent=setTimeout(()=>{if(r===requete&&$('etat').hidden)etat('Chargement des parcelles…')},400);
  if($('etat').textContent.startsWith('Zoomer'))etat('');
  try{
   for(const z of zones){
    let d=await zone(z,r,true);if(r!==requete)return;
    ranger(d);dessiner();
    // Une commune en panne n'est redemandée que par le bouton « Réessayer ».
    if(d.communes.some(c=>c.etat==='a_charger'&&!pannes.has(c.code))){
     chargement(d.communes.filter(c=>c.etat==='a_charger').map(c=>c.nom));
     d=await zone(z,r);if(r!==requete)return;
     ranger(d);dessiner();
    }
    if(d.communes.every(c=>['a_jour','ancien'].includes(c.etat)))lues.push(z);
   }
   requete=null;panneau();garder();bilan();
  }catch(e){
   if(r!==requete)return;
   requete=null;
   // Bourg très dense : la zone passe peut-être sans la marge autour de l'écran.
   if(e.status===422&&marge!==0)return charger(0);
   echec(e,()=>charger());
  }finally{clearTimeout(lent)}
 }
 /* Charger tout de suite, sans refaire la même demande quand la carte s'arrête. */
 function lancer(){clearTimeout(attente);charger()}
 function bilan(){
  const noms=[...pannes].map(c=>communes.get(c).nom);
  if(noms.length)return etat('Le cadastre de '+et(noms)+' ne répond pas.','Réessayer',()=>{pannes.clear();charger()});
  etat('');
 }
 /* Vue d'une commune entière : lancer la lecture de son cadastre sans attendre le zoom. */
 async function preparerCommune(a){
  lancer();
  const r=nouvelle();r.preparation=true;
  const y=20/METRES,x=20/largeur(a.latitude);
  try{const d=await zone([a.longitude-x,a.latitude-y,a.longitude+x,a.latitude+y],r);if(r===requete){ranger(d);panneau();requete=null}}
  catch{if(r===requete)requete=null} // la vraie lecture, au zoom, dira ce qui ne va pas
 }

 /* ---------- validation ---------- */
 $('valider').onclick=()=>{
  const ids=selection.ids();garder();
  ecrire(PASSAGE,{parcelles:ids,adresse,maquette:origine});
  location.assign('/maquette-3d.html?parcelles='+ids.join(','));
 };

 /* ---------- démarrage ---------- */
 /* Terrain venu de la maquette : /maquette-3d/terrain.html?parcelles=…#parcelles */
 async function reprendreTerrain(ids){
  montrerParcelles();etat('Chargement des parcelles…');
  const r=nouvelle();
  try{
   const l=[];absentes=[];
   for(let i=0;i<ids.length;i+=MAX){
    const d=await demander('terrain?'+new URLSearchParams({parcelles:ids.slice(i,i+MAX).join(',')}),r);if(r!==requete)return;
    l.push(...d.parcelles);absentes.push(...d.manquantes);for(const c of d.communes)communes.set(c.code,c);
   }
   requete=null;selection.remplacer(l.map(parcelle));
   history.replaceState(null,'',location.pathname+'#parcelles');
   poserEpingle();panneau();etat('');
   if(absentes.length)dire('avis','Absentes du cadastre publié : '+absentes.map(reference).join(', ')+'.');
   const c=resume.contours.flat();
   if(c.length)carte.fitBounds(c.map(latlng),{maxZoom:19,padding:[70,70],animate:false});
   garder();
  }catch(e){if(r===requete){requete=null;echec(e,()=>reprendreTerrain(ids))}}
 }
 function demarrer(){
  if(!L){dire('etat','');$('recherche1').querySelector('p').hidden=false;$('recherche1').querySelector('p').textContent='La carte n’a pas pu se charger. Recharger la page.';return afficher()}
  const q=new URLSearchParams(location.search),ids=(q.get('parcelles')||'').split(',').filter(Boolean),e=surCarte()&&lire(ETAT);
  if(ids.length){
   const m=q.get('maquette')&&root.MesMaquettes.biblio.lire(q.get('maquette'));
   if(m){origine=m.id;adresse=m.adresse}
   return reprendreTerrain(ids);
  }
  // Page rechargée, ou retour depuis la maquette : la carte est rendue telle qu'elle était.
  if(e?.vue&&(e.adresse||e.parcelles.length)){
   adresse=e.adresse;origine=e.origine||null;absentes=e.absentes||[];for(const c of e.communes)if(c.etat!=='indisponible')communes.set(c.code,c);
   selection.remplacer(e.parcelles.map(parcelle));
   montrerParcelles();poserEpingle();panneau();carte.setView(e.vue.slice(0,2),e.vue[2],{animate:false});return lancer();
  }
  if(q.get('introuvable'))root.MesMaquettes.dire('Cette maquette n’est pas dans ce navigateur.');
  history.replaceState(null,'',location.pathname+(location.hash==='#maquettes'?'#maquettes':''));afficher();
 }
 demarrer();
})(typeof window==='undefined'?globalThis:window);
