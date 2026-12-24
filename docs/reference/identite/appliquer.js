#!/usr/bin/env node
'use strict';
/* Nouvelle identité d'Atlas : à lancer UNE SEULE FOIS, depuis la racine du projet :
 *   node docs/reference/identite/appliquer.js
 * Convertit les couleurs et le nom, remplace les en-têtes, puis copie l'accueil, l'animation, le thème et les polices.
 * Un second passage est refusé : il convertirait des couleurs déjà converties. */
const fs=require('node:fs'),path=require('node:path');
const ICI=__dirname,PUB=path.resolve('public'),SRC=path.join(ICI,'fichiers');
const lire=f=>fs.readFileSync(f,'utf8');
if(!fs.existsSync(path.join(PUB,'recherche-adresse.html')))throw Error('À lancer depuis la racine du projet Atlas.');
if(fs.existsSync(path.join(PUB,'atlas-theme.css')))throw Error('Déjà appliqué : public/atlas-theme.css existe. Ne pas relancer.');

/* ---------- couleurs : passage par OKLCH, la luminosité est presque conservée ---------- */
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4,gam=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
function oklch(r,g,b){
 [r,g,b]=[r,g,b].map(x=>lin(x/255));
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const a=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
 return[.2104542553*l+.793617785*m-.0040720468*s,Math.hypot(a,B),(Math.atan2(B,a)*180/Math.PI+360)%360];
}
function rgb(L,C,h){
 let v;
 for(let i=0;i<40;i++){
  const a=C*Math.cos(h*Math.PI/180),B=C*Math.sin(h*Math.PI/180);
  const l=(L+.3963377774*a+.2158037573*B)**3,m=(L-.1055613458*a-.0638541728*B)**3,s=(L-.0894841775*a-1.291485548*B)**3;
  v=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
  if(v.every(x=>x>=-.002&&x<=1.002))break;
  C*=.94;
 }
 return v.map(x=>Math.round(gam(Math.min(1,Math.max(0,x)))*255));
}
function teinte(r,g,b){
 if(r===255&&g===255&&b===255)return[255,252,245];                       // blanc -> ivoire
 if(!r&&!g&&!b)return[66,29,34];                                         // noir -> bordeaux
 const [L,C,h]=oklch(r,g,b);
 if(C>.05&&(h>=335||h<16))return rgb(L<.75?L*.94:L-.005,C*(L<.75?.72:.62),36); // rose Atlas -> brique
 if(C>.05&&h>=16&&h<135)return[r,g,b];                                    // rouges, orange, ocres : inchangés
 if(C>.035&&h>=135&&h<215&&L<=.93)return rgb(L*.93,Math.min(C,.115)*.95,128); // verts -> olive
 if(C>.02&&h>=135&&h<200)return rgb(L,C*.9,118);
 if(C>.085&&h>=215&&h<285&&L>=.42)return rgb(L*.98,Math.min(C,.125),72);  // bleus des graphiques -> miel
 if(C>.07&&h>=285&&h<335&&L>=.4)return rgb(L*.9,Math.min(C,.1),5);        // violets -> prune
 if(L>.985)return rgb(.985,.013,82);
 if(L>.90)return rgb(L-.012,.022+(.985-L)*.22,80);
 if(L>.76)return rgb(L-.02,.042,70);
 if(L>.45)return rgb(Math.min(L-.03,.44+(L-.45)*.42),.04,42);             // textes gris, un peu plus foncés
 return rgb(Math.max(L,.255),.052+(L>.3?.012:0),14);                      // marines -> bordeaux
}
const h2=v=>v.map(x=>x.toString(16).padStart(2,'0')).join('');
const enHexa=s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));
function couleurs(t,nombres){
 t=t.replace(/(?<![&\w])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g,(tout,s)=>{
  if(s.length<5)s=[...s].map(c=>c+c).join('');
  const c=enHexa(s),a=s.slice(6);
  return a&&c.every(x=>x===255)?tout:'#'+h2(teinte(...c))+a;
 });
 t=t.replace(/(rgba?\()\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/g,(tout,d,...m)=>m.slice(0,3).every(x=>x==='255')?tout:d+teinte(...m.slice(0,3).map(Number)).join(','));
 t=t.replace(/(background(?:-color)?|fill|stroke)\s*:\s*white\b/g,'$1:#fffcf5');
 if(nombres)t=t.replace(/0x([0-9a-fA-F]{6})\b/g,(tout,s)=>/^f{6}$/i.test(s)?tout:'0x'+h2(teinte(...enHexa(s))));
 return t;
}
/* Word écrit ses couleurs sans « # ». */
const couleursWord=t=>couleurs(t).replace(/(['"])([0-9A-Fa-f]{6})\1/g,(tout,g,s)=>/[A-Fa-f]/.test(s)||/^(\d\d)\1\1$/.test(s)||/color|fill|shading/i.test(t)?g+h2(teinte(...enHexa(s))).toUpperCase()+g:tout);

/* ---------- nom : « Atlas » ---------- */
const nom=t=>t.replace(/\bA(?:TLAS|tlas) <span>Territoires<\/span>/g,'Atlas').replace(/\bA(?:TLAS|tlas)(?:&nbsp;|\s)+(?:TERRITOIRES|Territoires)\b/g,'Atlas').replace(/\bATLAS\b(?!-)/g,'Atlas');

/* ---------- pages ---------- */
const ETOILE=lire(path.join(SRC,'etoile.svg')).trim();
const LOGO='<a class="atlas-logo" href="/" aria-label="Atlas, retour à l’accueil">Atlas'+ETOILE+'</a>';
const RETOUR='<a class="atlas-retour" href="/">← Accueil</a>';
const tete=(outil,droite=RETOUR)=>`<header class="atlas-tete">${LOGO}<span class="atlas-outil">${outil}</span><span class="atlas-droite">${droite}</span></header>`;
function remplacer(t,quoi,par,f){const u=t.replace(quoi,()=>par);if(u===t)throw Error(f+' : passage introuvable, le fichier a changé depuis le road book : '+quoi);return u}
const PAGES={
 'recherche-adresse.html':{classe:'p-recherche',faire(t,f){
  t=remplacer(t,/<header class="header">[\s\S]*?<\/header>/,tete('Étude de marché'),f);
  return remplacer(t,/<nav class="home-shortcuts"[\s\S]*?<\/nav>\s*/,'',f)}},
 'chargement.html':{classe:'p-chargement',faire:(t,f)=>remplacer(t,/<header>[\s\S]*?<\/header>/,tete('Étude de marché',''),f)},
 'contacts.html':{classe:'p-contacts',faire(t,f){
  t=remplacer(t,/<header class="top">[\s\S]*?<\/header>/,tete('Contacts'),f);return remplacer(t,/fill="#080808"/g,'fill="currentColor"',f)}},
 'dashboard.html':{classe:'p-etude',faire:(t,f)=>remplacer(t,/<div class="brand">[\s\S]*?<\/div><\/div><\/div>/,'<div class="brand">'+LOGO+'</div>',f)},
 'maquette-3d/terrain.html':{classe:'p-terrain',faire:(t,f)=>remplacer(t,/<div><a class="bouton" href="\/">[^<]*<\/a><\/div>/,tete('Maquette 3D'),f)},
 'maquette-3d.html':{classe:'p-maquette',faire:(t,f)=>remplacer(t,'<div class="cote-g">','<div class="cote-g"><a class="atlas-logo atlas-petit" href="/" aria-label="Atlas, retour à l’accueil">'+ETOILE+'</a>',f)}
};
const ecrire=(f,t)=>{fs.writeFileSync(f,t);faits.push(path.relative('.',f))},faits=[];
const scripts=new Set();
for(const [f,p] of Object.entries(PAGES)){
 const chemin=path.join(PUB,f);let t=lire(chemin);
 for(const m of t.matchAll(/(?:src|href)="\/([\w./-]+\.(?:js|css))"/g))if(!m[1].startsWith('vendor/'))scripts.add(m[1]);
 t=nom(couleurs(p.faire(t,f))).replace('color-scheme:light dark','color-scheme:light');
 t=t.replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>\s*/,'');
 t=remplacer(t,'</head>','<link rel="stylesheet" href="/atlas-theme.css"><script defer src="/atlas-cadre.js"></script></head>',f);
 ecrire(chemin,remplacer(t,'<body>',`<body class="${p.classe}">`,f));
}

/* ---------- feuilles et scripts de ces pages, et ceux que la 3D charge à la demande ---------- */
for(const f of fs.readdirSync(path.join(PUB,'maquette-3d')))if(/\.(js|css)$/.test(f))scripts.add('maquette-3d/'+f);
/* Décors et façades réalistes : leurs matériaux ne changent pas, seul le rose Atlas devient brique. */
const MATERIAUX=new Set(['facades.js','styles.js','rendu-reel.js','biens.js','perspective.js','perspective-terrain.js','perspective-vues.js']);
for(const f of [...scripts].sort()){
 const chemin=path.join(PUB,f),base=path.basename(f),avant=lire(chemin);let t=avant;
 if(f.startsWith('maquette-3d/')&&f.endsWith('.js')){
  t=MATERIAUX.has(base)?t.replace(/0x(?:a9154e|d50a71)/g,'0xb9472a'):couleurs(t,base!=='donnees.js');
  t=t.replaceAll('(prefers-color-scheme:dark)','not all');
 }else t=couleurs(t);
 if(f.endsWith('.css'))t=t.replace('color-scheme:light dark','color-scheme:light').replace(':root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}','');
 if(base!=='biens.js')t=nom(t);
 if(t!==avant)ecrire(chemin,t);
}

/* ---------- documents exportés, qui reprennent les graphiques de l'écran ---------- */
for(const f of ['synthese-pdf.js','note-synthese-pdf.js','focus-commune-pdf.js'])ecrire(path.resolve(f),nom(couleurs(lire(f))));
ecrire(path.resolve('synthese-word.js'),nom(couleursWord(lire('synthese-word.js'))));
for(const f of ['scope-44-85.js','server.js'])ecrire(path.resolve(f),nom(lire(f)));

/* ---------- nouveaux fichiers ---------- */
fs.mkdirSync(path.join(PUB,'fonts'),{recursive:true});
for(const f of fs.readdirSync(path.join(SRC,'fonts')))fs.copyFileSync(path.join(SRC,'fonts',f),path.join(PUB,'fonts',f));
for(const f of ['index.html','atlas-accueil.js','atlas-ouverture.js','atlas-cadre.js','atlas-theme.css'])fs.copyFileSync(path.join(SRC,f),path.join(PUB,f));
console.log(faits.length+' fichiers convertis, accueil, animation, thème et polices copiés.');
