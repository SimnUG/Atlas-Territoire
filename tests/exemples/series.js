'use strict';
/* Séries de bâtiments et de demandes tirés au hasard, contrôlées une par une. Réparties en plusieurs fichiers de tests
 * pour qu'ils tournent en même temps. temps:8 : une machine chargée ne doit pas faire échouer un essai. */
const assert=require('node:assert/strict');
const G=require('../../public/maquette-3d/plan-granulometrie'),E=require('./plan-exemple'),H=require('./contours'),{verifier}=require('./verifier'),{aire}=require('../../public/maquette-3d/geometrie');
const dire=d=>d.map(x=>x.n+' '+x.type+' de '+x.m).join(', ');
/* Une maison : un seul logement, de la taille que ses murs permettent. */
function maison(h,S){const l=[['T1',24,34],['T2',36,48],['T3',50,62]].filter(x=>x[1]<=S*.66),[type,a,b]=l.length?h.un(l):['T1',22,24];return[{type,n:1,m:Math.round(Math.min(b,Math.max(a,h.entre(a,S*.68)))*2)/2}]}
/* n contours par forme. Rend le nombre de niveaux composés et contrôlés. */
function contours({formes,n,graine,part=.38,dedans=false}){
 let ok=0;
 for(const forme of formes)for(let i=0;i<n;i++){
  const h=H.hasard(graine*1000+i*101+forme.length*13),{p}=H.contour(h,forme,true),demande=forme==='maison'?maison(h,aire(p)):H.demande(h,aire(p),part);
  const nom=`${forme} ${graine}/${i}, ${aire(p).toFixed(0)} m², ${dire(demande)}${dedans?', balcons dans l’emprise':''}`;
  const r=G.composer({contour:p,etage:i%3,niveau:null,demande,balconDedans:dedans,temps:8});
  // Un refus n'est admis que pour une surface trop petite, dite au mètre carré près.
  if(!r.niveau&&/^Un T\d demande au moins \d+ m²/.test(r.refus)&&demande.some(d=>r.refus.startsWith('Un '+d.type)&&d.m<+r.refus.match(/moins (\d+)/)[1]))continue;
  assert.ok(r.niveau,`${nom} : ${r.refus} ${JSON.stringify(r.conseil||'')}`);
  assert.deepEqual(verifier({contour:p,niveau:r.niveau,demande,dedans,seul:!r.niveau.pieces.some(x=>/^palier/i.test(x.nom))}),[],nom);ok++;
 }
 return ok;
}
/* n demandes au R+1 de l'exemple : l'escalier et l'ascenseur restent à leur place. */
function demandes({n,graine}){
 const p=[[0,0],[39,0],[39,12],[12,12],[12,35],[0,35]],depart=E.niveau(p,1),coeur=n=>n.pieces.filter(x=>/^(escalier|ascenseur)/i.test(x.nom)).map(x=>x.nom+' '+x.p.map(v=>v.toFixed(0))).sort();let ok=0;
 for(let i=0;i<n;i++){
  const h=H.hasard(graine*1000+i*17),dedans=i%3===2,demande=H.demande(h,aire(p),h.entre(.2,dedans?.5:.62)),nom=`demande ${graine}/${i} : ${dire(demande)}${dedans?', balcons dans l’emprise':''}`;
  const avant=JSON.stringify(depart),r=G.composer({contour:p,etage:1,niveau:depart,autres:[],demande,balconDedans:dedans,temps:8});assert.equal(JSON.stringify(depart),avant,'le plan de départ ne change pas');
  if(!r.niveau&&/^Un T\d demande au moins/.test(r.refus))continue;
  assert.ok(r.niveau,`${nom} : ${r.refus} ${JSON.stringify(r.conseil||'')}`);
  assert.deepEqual(verifier({contour:p,niveau:r.niveau,demande,dedans}),[],nom);assert.deepEqual(coeur(r.niveau),coeur(depart),nom);ok++;
 }
 return ok;
}
module.exports={contours,demandes};
