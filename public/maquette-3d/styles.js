/* Les styles d'architecture : des règles d'habillage, pas des modèles. Aucun ne contient de dimension de bâtiment ni de surface.
 * D'après « Styles architecturaux du logement collectif 2026 ». cout : repère relatif de ce document ; toitConseil : toit qui va bien avec. */
(function(root){
 'use strict';
 const BASE={mur:'enduit',murC:'#f4f3ef',rdc:'non',rdcC:'#b5b3ae',haut:'non',hautC:'#8a8f94',fond:'non',fondC:'#c79a68',cadreC:'#3a3f45',vitreC:'#6f8596',fen:'normale',
  garde:'barreaux',gardeC:'#3a3f45',balcon:'droit',bandeaux:'non',corniche:'non',montants:'non',poteaux:'non',claustras:'non',colombages:'non',encadre:'non',encadreC:'#e2d3b4',
  volets:'non',voletC:'#4f86ab',socle:'non',socleC:'#a7a6a2',decoC:'#f7f6f2',boisC:'#a9794c',toit:'zinc',toitC:'#6c737b',debord:'non'};
 const STYLES={
  blanche:{nom:'Maquette blanche',note:'Neutre, pour travailler les volumes.',mur:'lisse',murC:'#fdfdfc',cadreC:'#c9ccd1',vitreC:'#9fb0bf',garde:'verre',gardeC:'#b9bec6',toit:'lisse',toitC:'#b9aca0',traits:true},
  economique:{nom:'Contemporain économique',cout:'€',toitConseil:'plat ou attique',note:'Enduit blanc, attique coloré, garde-corps en bois.',
   haut:'enduit',hautC:'#bb5a33',fond:'enduit',fondC:'#bb5a33',cadreC:'#4d4742',garde:'bois',gardeC:'#cfae7e',socle:'oui',socleC:'#a9a9a6'},
  residentiel:{nom:'Contemporain résidentiel',cout:'€€',toitConseil:'attique',note:'Enduit clair, pierre au rez-de-chaussée, attique en métal sombre.',
   rdc:'pierre',rdcC:'#b3b2ae',haut:'metal',hautC:'#444c55',fond:'bois',fondC:'#bf9162',cadreC:'#2f3439',garde:'barreaux',gardeC:'#3b4147',toit:'zinc',toitC:'#444c55'},
  regional:{nom:'Néo-régionaliste',cout:'€€ à €€€',toitConseil:'en pente',note:'Fenêtres encadrées, schiste, pignons en bois, ardoise.',
   murC:'#f6f1e6',rdc:'schiste',rdcC:'#a09888',haut:'bois',hautC:'#d0aa7b',fond:'bois',fondC:'#d0aa7b',cadreC:'#3e4348',garde:'verre',gardeC:'#4a5056',encadre:'oui',encadreC:'#d6c6a6',toit:'ardoise',toitC:'#59606a',debord:'oui'},
  biosource:{nom:'Naturel et biosourcé',cout:'€€ à €€€',toitConseil:'plat ou attique',note:'Bardage bois, coursives sur poteaux, claustras.',
   mur:'bois',murC:'#dcc3a2',fond:'bois',fondC:'#e0b685',cadreC:'#e9e6df',garde:'grille',gardeC:'#c3c7c5',bandeaux:'droit',poteaux:'oui',claustras:'oui',decoC:'#dedad0',boisC:'#d3a873',toit:'zinc',toitC:'#a3a8a8'},
  mineral:{nom:'Minéral haut de gamme',cout:'€€€',toitConseil:'attique',note:'Brique claire, pierre, menuiseries bronze, dernier étage en ardoise.',
   mur:'brique',murC:'#ece3d3',rdc:'pierre',rdcC:'#e0d5c0',haut:'ardoise',hautC:'#565d67',cadreC:'#80623f',vitreC:'#5f7584',fen:'haute',garde:'frise',gardeC:'#25282c',encadre:'large',encadreC:'#f7f4ec',bandeaux:'droit',decoC:'#f7f4ec',toit:'ardoise',toitC:'#4f5660'},
  balneaire:{nom:'Balnéaire revisité',cout:'€€ à €€€€',toitConseil:'en pente',note:'Enduit sable, colombages, débords de toit, tuiles.',
   murC:'#f5e6bb',fond:'enduit',fondC:'#e6bd70',cadreC:'#ffffff',garde:'croix',gardeC:'#ffffff',colombages:'oui',boisC:'#a06d40',poteaux:'oui',corniche:'oui',decoC:'#fbfaf5',toit:'tuile',toitC:'#c67d52',debord:'oui'},
  organique:{nom:'Organique et sculptural',cout:'€€€€',toitConseil:'plat ou attique',note:'Béton blanc, balcons et bandeaux arrondis, baies toute hauteur.',
   mur:'lisse',murC:'#f3efe6',cadreC:'#5b6165',vitreC:'#5d7685',fen:'toute',garde:'tole',gardeC:'#f8f7f2',balcon:'rond',bandeaux:'rond',decoC:'#fbfaf6',toit:'zinc',toitC:'#d8d6cf'},
  artdeco:{nom:'Néoclassique et Art déco',cout:'€€€ à €€€€',toitConseil:'en pente ou attique',note:'Enduit bicolore, montants blancs, corniches, ferronneries.',
   murC:'#d3d1cc',cadreC:'#2b2e32',vitreC:'#566a78',fen:'haute',garde:'artdeco',gardeC:'#2b2e32',montants:'oui',bandeaux:'droit',corniche:'oui',decoC:'#fcfcfa',socle:'oui',socleC:'#b3b1ac',toit:'ardoise',toitC:'#4b525c'}
 };
 for(const k in STYLES)STYLES[k]={...BASE,traits:false,...STYLES[k]};
 const M={lisse:'Lisse',enduit:'Enduit',beton:'Béton',bois:'Bardage bois',metal:'Métal nervuré',pierre:'Pierre',schiste:'Schiste',brique:'Brique',ardoise:'Ardoise'},Z={non:'Comme la façade',...M},ON={non:'Sans',oui:'Avec'};
 const CHOIX={mur:M,rdc:Z,haut:Z,fond:Z,fen:{normale:'Normales',haute:'Hautes',toute:'Toute hauteur'},
  garde:{barreaux:'Barreaux',verre:'Verre',plein:'Plein',lisses:'Lisses',bois:'Lames de bois',croix:'Croix',frise:'Barreaux et frise',artdeco:'Art déco',grille:'Grille',tole:'Tôle perforée'},
  balcon:{droit:'Droits',rond:'Arrondis'},bandeaux:{non:'Sans',droit:'Droits',rond:'Arrondis'},encadre:{non:'Sans',oui:'Fins',large:'Larges'},volets:{non:'Sans',oui:'Battants'},
  corniche:ON,montants:ON,poteaux:ON,claustras:ON,colombages:ON,socle:ON,debord:ON,toit:{zinc:'Zinc',tuile:'Tuiles',ardoise:'Ardoises',lisse:'Lisse'}};
 /* Lignes des réglages : [titre, choix, couleur, seulement avec un toit en pente]. */
 const REGLAGES=[['Façade','mur','murC'],['Rez-de-chaussée','rdc','rdcC'],['Dernier niveau','haut','hautC'],['Fond des balcons','fond','fondC'],['Fenêtres','fen','cadreC'],['Garde-corps','garde','gardeC'],['Balcons','balcon'],
  ['Bandeaux','bandeaux','decoC'],['Corniche','corniche'],['Montants','montants'],['Poteaux','poteaux'],['Claustras','claustras','boisC'],['Colombages','colombages'],['Encadrements','encadre','encadreC'],['Volets','volets','voletC'],['Soubassement','socle','socleC'],
  ['Couverture','toit','toitC',true],['Débord de toit','debord',null,true]];
 /* Bas des fenêtres, en mètres, quand il n'est pas choisi à la main ; et ses limites. */
 const ALLEGES={normale:.95,haute:.45,toute:.04},ALLEGE={min:0,max:1.6};
 const COULEURS=new Set(REGLAGES.map(l=>l[2]).filter(Boolean));
 const connu=(l,k)=>typeof k==='string'&&Object.hasOwn(l,k);
 const reglage=(k,v)=>connu(CHOIX,k)?connu(CHOIX[k],v):COULEURS.has(k)&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
 const allegePossible=v=>typeof v==='number'&&v>=ALLEGE.min&&v<=ALLEGE.max;
 /* Un style relu, réduit à ce qui est connu et correct. undefined : rien de choisi, le bâtiment est en maquette blanche. */
 function controler(x){
  if(!x||typeof x!=='object')return undefined;
  const bon=connu(STYLES,x.id),plus=bon&&x.plus&&typeof x.plus==='object'?Object.fromEntries(Object.entries(x.plus).filter(([k,v])=>reglage(k,v))):{};
  const r={id:bon?x.id:'blanche',...(Object.keys(plus).length?{plus}:{}),...(allegePossible(x.allege)?{allege:x.allege}:{})};
  return r.id==='blanche'&&!r.plus&&r.allege===undefined?undefined:r;
 }
 /* Le style complet d'un bâtiment : celui du menu, puis ce qui a été changé à la main.
  * Un garde-corps plein prend la façade, sauf si sa couleur a été choisie. */
 function complet(o){
  const {id='blanche',plus={},allege}=controler(o.style)||{},s={...STYLES[id],...plus,id};
  return{...s,allege:allege??ALLEGES[s.fen],plein:plus.gardeC?'lisse':s.mur,pleinC:plus.gardeC||s.murC,modifie:!!Object.keys(plus).length||allege!==undefined};
 }
 /* Écrire un style dans un bâtiment. La maquette blanche sans réglage ne s'écrit pas : une ancienne maquette reste identique. */
 function poser(o,style){const x=controler(style);if(x)o.style=x;else delete o.style}
 /* Changer un détail à la main. Revenir à la valeur du style, c'est ne plus rien avoir changé. */
 function regler(o,k,v){
  const {id='blanche',plus,allege}=controler(o.style)||{},p={...plus};delete p[k];
  if(reglage(k,v)&&String(v).toLowerCase()!==STYLES[id][k])p[k]=v;
  poser(o,{id,plus:p,allege});
 }
 const api={STYLES,CHOIX,REGLAGES,ALLEGES,ALLEGE,controler,complet,poser,regler,allegePossible};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MaquetteStyles=api;
})(typeof window==='undefined'?globalThis:window);
