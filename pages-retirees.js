'use strict';
/* L'Étude graphique et le Radar foncier sont retirés du site à la demande de Simon (23 décembre 2026).
 * Rien n'est effacé : leur code et leurs données restent dans le projet. Une ancienne adresse (favori, historique
 * du navigateur) mène à une page utile. Pour rouvrir une partie, l'enlever d'ici et remettre ses liens.
 * L'index du cadastre (foncier-service.js) reste actif : la maquette 3D s'en sert. */
const {posix}=require('node:path');
const RADAR=new Set(['/recherche-parcelles.html','/parcelle-radar.html']);
// L'écran de choix ne proposait que l'étude de marché et l'étude graphique : il n'a plus de raison d'être.
const ETUDE=new Set(['/etude-graphique.html','/choix-etude.html']);
const SERVICES=['/api/recherche-fonciere','/api/radar-annonce','/api/radar-parcelles','/api/radar-analyse-texte',
 '/api/foncier-veille','/api/foncier-communes','/api/foncier-vue-rue','/api/parcelle-cadastre'];
/* null : l'adresse n'est pas retirée. {vers} : où aller à la place. {ferme} : un service qui ne répond plus. */
function retiree(url){
 let chemin;
 // Même lecture de l'adresse que l'ouverture des fichiers dans server.js.
 try{chemin=posix.normalize(decodeURIComponent(url.pathname))}catch{return null}
 if(RADAR.has(chemin))return{vers:'/'};
 if(ETUDE.has(chemin)){
  const adresse=(url.searchParams.get('adresse')||'').trim(),code=url.searchParams.get('code_insee')||'';
  if(!adresse||!/^(44|85)\d{3}$/.test(code))return{vers:'/recherche-adresse.html'};
  const suite=new URLSearchParams({adresse,code_insee:code});
  for(const cle of ['ban_id','historique']){const v=(url.searchParams.get(cle)||'').trim();if(v)suite.set(cle,v)}
  return{vers:'/dashboard.html?'+suite};
 }
 return SERVICES.some(s=>chemin===s||chemin.startsWith(s+'/'))?{ferme:true}:null;
}
module.exports={retiree};
