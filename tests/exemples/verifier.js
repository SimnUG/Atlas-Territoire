'use strict';
/* Contrôle d'un niveau composé, sans rien reprendre du calcul qui l'a dessiné : tout est relu dans le plan.
 * Rend la liste des défauts, vide si tout est bon. */
const C=require('../../public/maquette-3d/plan-calculs'),P=require('../../public/maquette-3d/plans'),{add,dans}=require('../../public/maquette-3d/geometrie');
const BALCON={T1:5,T2:6,T3:7,T4:8,T5:9};
function verifier({contour,niveau:n,demande,dedans=false,seul=false}){
 const d=[],lu=C.lire(n,contour),par={},dit=t=>d.push(t);
 if(lu.perdues.length)dit('pièce perdue');if(lu.pieces.some(p=>!p.t))dit('pièce sans nom');
 if(Math.abs(C.difference(lu,contour))>.1)dit('pièces + murs + façade ≠ contour : '+C.difference(lu,contour).toFixed(2));
 // De chaque côté d'une ouverture : la plus petite pièce qui contient ce point.
 const ici=q=>lu.pieces.filter(p=>dans(q,p.face)).sort((a,b)=>a.s-b.s)[0],mur=id=>lu.murs.find(m=>m.id===id);
 const ouv=n.ouvertures.map(o=>{const m=mur(o.mur);if(!m){dit('ouverture sans mur');return null}const u=C.sens(m),q=add(m.a,u,o.d),v=[-u[1],u[0]];if(o.d-o.l/2<-.01||o.d+o.l/2>C.long(m)+.01)dit('ouverture hors du mur');return{o,m,c:[ici(add(q,v,.3)),ici(add(q,v,-.3))].filter(Boolean)}}).filter(Boolean);
 const jour=p=>ouv.some(x=>x.o.type==='fenetre'&&x.c.includes(p)&&(/^f\d/.test(x.m.id)||x.c.some(y=>y!==p&&/^balcon/i.test(y.t.nom))));
 const palier=lu.pieces.filter(p=>p.t.log==='commun'&&/^palier/i.test(p.t.nom));if(!seul&&!palier.length)dit('pas de palier');
 for(const l of n.logements){
  const ps=lu.pieces.filter(p=>p.t.log===l.id),b=C.logement(l,n,lu),t='logement '+l.nom+' ('+b.type+') : ';(par[b.type]??=[]).push(b.s);
  const sej=ps.filter(p=>/^séjour/i.test(p.t.nom)),ch=ps.filter(p=>/^chambre/i.test(p.t.nom)),eau=ps.filter(p=>/^sd[be]$/i.test(p.t.nom));
  if(sej.length!==1||!jour(sej[0]))dit(t+'séjour sans fenêtre');if(!eau.length)dit(t+'pas de salle d’eau');
  if('T'+(ch.length+1)!==b.type)dit(t+ch.length+' chambres');
  for(const c of ch)if(c.s<8.995||!jour(c))dit(t+c.t.nom+' '+c.s.toFixed(2)+' m²'+(jour(c)?'':' sans fenêtre'));
  // Entrer depuis le palier (ou, dans une maison, depuis l'escalier ou dehors), puis atteindre chaque pièce par ses portes.
  const portes=ouv.filter(x=>x.o.type!=='fenetre'||x.c.some(p=>/^balcon/i.test(p.t.nom))),entree=portes.filter(x=>x.o.type!=='fenetre'&&x.c.some(p=>ps.includes(p))&&(seul?x.c.length===1||x.c.some(p=>/^escalier/i.test(p.t.nom)):x.c.some(p=>palier.includes(p))));
  if(!entree.length)dit(t+'aucune porte sur le palier');
  const vus=new Set(entree.flatMap(x=>x.c.filter(p=>ps.includes(p))).slice(0,1));let k=-1;while(k!==vus.size){k=vus.size;for(const x of portes)if(x.c.length===2&&x.c.every(p=>ps.includes(p))&&x.c.some(p=>vus.has(p)))x.c.forEach(p=>vus.add(p))}
  for(const p of ps)if(!vus.has(p))dit(t+p.t.nom+' sans accès');
  // Le balcon : dehors, accroché à la façade ; coché, dans l'emprise. Toujours hors SHAB.
  const dh=n.balcons.filter(x=>x.log===l.id),dd=ps.filter(p=>/^balcon/i.test(p.t.nom)),s=dedans?dd.reduce((a,p)=>a+p.s,0):dh.reduce((a,x)=>a+x.l*x.p,0);
  if(dedans?dh.length||dd.length!==1:dd.length||dh.length!==1)dit(t+dh.length+' balcon dehors, '+dd.length+' dedans');else if(Math.abs(s-BALCON[b.type])>Math.max(1.6,BALCON[b.type]*.31))dit(t+'balcon de '+s.toFixed(1)+' m²');
  for(const x of dh){const m=mur(x.mur),u=C.sens(m),v=[-u[1],u[0]];if(sej[0]&&![-.45,-.2,0,.2,.45].some(e=>[.5,-.5].some(k=>dans(add(add(m.a,u,x.d+e*x.l),v,k),sej[0].face))))dit(t+'balcon loin du séjour')}
  if(Math.abs(b.b-s)>.05)dit(t+'balcon compté hors des annexes');
 }
 for(const q of demande){
  const s=par[q.type]||[],tot=s.reduce((a,b)=>a+b,0);
  if(s.length!==q.n)dit(s.length+' '+q.type+' au lieu de '+q.n);else if(Math.abs(tot-q.n*q.m)>.1)dit(q.type+' : total '+tot.toFixed(2)+' au lieu de '+(q.n*q.m).toFixed(2));
  if(s.some(v=>Math.abs(v-q.m)>3.01))dit(q.type+' : écart de plus de 3 m²');
 }
 if(n.logements.length!==demande.reduce((s,q)=>s+q.n,0))dit('nombre de logements');
 // Le niveau s'enregistre et se relit tel quel.
 const o={id:1,pts:contour,n:1};let relu=true;P.controler({format:1,variantes:[{id:'v1',nom:'A',plans:[{bat:1,r:P.repere(o),n:1,haut:false,niv:[n],contours:[contour],reserve:{}}]}]},[1],()=>{relu=false});if(!relu)dit('niveau refusé à la relecture');
 return d;
}
module.exports={verifier,BALCON};
