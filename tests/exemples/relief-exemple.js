'use strict';
/* Le terrain et le projet de docs/reference/relief-reference.html : quatre parcelles du coteau de Chantenay.
 * Ils servent aux tests, jamais à l'outil. */
const fs=require('node:fs'),path=require('node:path');
const page=fs.readFileSync(path.join(__dirname,'../../docs/reference/relief-reference.html'),'utf8');
const {aire}=require('../../public/maquette-3d/geometrie');
const essai=JSON.parse(page.match(/window\.TERRAIN_ESSAI=(\{.*\})/)[1]);
const grille=({x0,y0,pas,nx,ny,z})=>({x0,y0,px:pas,py:pas,nx,ny,z});
const relief={grilles:[grille(essai.grille)],terrain:null,ecart:7,espace:false};
const terrain={id:'44109:'+essai.parcelles.slice(0,4).map(p=>p.id).sort().join(','),code:'44109',commune:'Nantes',centre:[-1.59571,47.19931],emprise:null,cadastre:{date:null},manquantes:[],absentes:[],choisies:4,parcelles:essai.parcelles,voisins:essai.voisins,batiments:{limites:false}};
// Repère du terrain : u le long de la rue du haut, v vers le bas de la pente.
const O=[-9.55,33.8],lieu=([u,v])=>[O[0]+.8725*u-.4885*v,O[1]-.4885*u-.8725*v].map(x=>Math.round(x*1000)/1000);
const contour=p=>{const pts=p.map(lieu);if(aire(pts)<0)pts.reverse();return pts};
const objet=(id,kind,p,o)=>({id,kind,pts:kind==='arbre'?p.map(lieu):contour(p),n:3,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,nom:'',...o});
const projet=()=>[
 objet(101,'vert',[[2.5,36.5],[16,36.5],[16,43.6],[2.5,45]],{nom:'Jardin',src:'libre'}),
 objet(102,'voirie',[[34.2,24.5],[39,24.5],[39,41.2],[34.2,41.8]],{nom:'Accès',src:'libre'}),
 objet(103,'parking',[[17.6,19.5],[34.2,19.5],[34.2,34.5],[17.6,34.5]],{nom:'Parking',src:'libre'}),
 objet(104,'bat',[[2.5,4],[37.5,4],[37.5,16.5],[16,16.5],[16,34],[2.5,34]],{nom:'Bâtiment A',n:2,toit:'attique'})];
module.exports={essai,relief,terrain,lieu,contour,objet,projet};
