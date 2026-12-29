/* Granulométrie : composer un niveau à partir d'un nombre de logements et d'une surface moyenne par typologie.
 * Trois règles : 1. la surface totale de chaque typologie est exacte ; 2. les logements d'une typologie sont égaux à la
 * moyenne quand c'est possible ; 3. sinon aucun ne s'en écarte de plus de 3 m², et les écarts sont les plus petits possible.
 * Ce fichier garde l'escalier et les locaux, choisit le calcul selon le bâtiment, contrôle le résultat et explique les refus. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,cro,lg,uni,aire,dans,pied}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./plan-calculs'):root.PlanCalculs,K=node?require('./plan-circulation'):root.PlanCirculation;
 const F=node?require('./plan-formes'):root.PlanFormes,D=node?require('./plan-droit'):root.PlanDroit,M=node?require('./plan-maison'):root.PlanMaison;
 const TYPES=['T1','T2','T3','T4','T5'],ECART=3,PETIT=200,TOTAL=2400,REPERE=85; // m² : au-delà, un logement seul a droit à un palier
 const m2=(v,n=0)=>v.toLocaleString('fr-FR',{minimumFractionDigits:n,maximumFractionDigits:n})+' m²',metres=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';

 /* ---------- ce qui reste en place ---------- */
 /* Le contour d'une pièce sans ses points inutiles : quelques centimètres de trop laisseraient un trou dans un mur. */
 function net(p){
  p=p.slice();for(let i=0;i<p.length&&p.length>3;){const a=p[(i-1+p.length)%p.length],b=p[i],c=p[(i+1)%p.length];if(lg(sub(c,b))<.05||pied(b,a,c).d<.015){p.splice(i,1);i=0}else i++}return p;
 }
 /* Escalier, ascenseur et locaux communs gardent leur place ; seul le palier est redessiné. */
 function communs(niveau,contour,tout=true){
  if(!niveau||!niveau.murs.length)return[];
  const lu=C.lire(niveau,contour);
  return lu.pieces.filter(p=>p.t&&p.t.log==='commun'&&!p.t.auto&&!/^palier/i.test(p.t.nom)&&(tout||/^(escalier|ascenseur)/i.test(p.t.nom))).map(p=>({
   nom:p.t.nom,face:net(p.face),c:p.c,coeur:/^(escalier|ascenseur)/i.test(p.t.nom),meubles:niveau.meubles.filter(m=>dans(m.p,p.face)),
   ouvertures:niveau.ouvertures.map(o=>{const m=lu.murs.find(w=>w.id===o.mur);return m&&{...o,p:add(m.a,C.sens(m),o.d),u:C.sens(m)}}).filter(o=>o&&p.face.some((a,i)=>C.surMur(o.p,{a,b:p.face[(i+1)%p.face.length]},.05)))
  }));
 }
 const tient=(face,contour)=>face.every(q=>dans(q,contour)||contour.some((a,i)=>pied(q,a,contour[(i+1)%contour.length]).d<.2));
 /* Les pièces gardées du niveau ; sur un niveau sans escalier, celui d'un autre étage, à la même place.
  * etages : contours des autres niveaux, où un escalier neuf doit pouvoir continuer. */
 const AUTRE='L’escalier des autres étages ne tient pas dans ce niveau avec ces logements : un autre a été placé. À vérifier avant de continuer.';
 function gardes(o){
  const {contour,niveau,autres=[]}=o,g=communs(niveau,contour);if(g.some(x=>x.coeur))return g;let dehors=false;
  for(const a of autres){const c=communs(a.niveau,a.contour,false);if(!c.length)continue;if(c.every(x=>tient(x.face,contour))){o.sans=g;return[...g,...c]}dehors=true}
  if(dehors)o.avis=AUTRE;
  return g;
 }

 /* ---------- composer ---------- */
 const items=demande=>demande.filter(d=>d.n>0).flatMap(d=>Array.from({length:d.n},()=>({i:d.type,k:+d.type[1]-1,m:d.m}))).sort((a,b)=>b.m-a.m||b.k-a.k);
 /* Chaque pièce gardée est toujours là, à la même place et de la même taille. */
 const intactes=(lu,g)=>g.every(x=>lu.pieces.some(p=>p.t.nom===x.nom&&dans(x.c,p.face)&&Math.abs(aire(p.face)-aire(x.face))<.4+aire(x.face)*.02));
 /* Un mur commun avec une autre partie du bâtiment n'a pas de fenêtre : elles sont ôtées, si chaque pièce qui en avait une en garde une autre. murs : les façades du niveau. */
 function boucher(r,murs){
  const n=r.niveau,au=q=>{const m=murs.find(w=>w.id===q.mur);if(!m)return false;const u=C.sens(m),L=C.long(m);for(let d=Math.max(0,q.d-q.l/2+.03);d<=Math.min(L,q.d+q.l/2-.03)+1e-9;d+=.1)if(K.cachee(add(m.a,u,d),.02))return true;return false};
  const ici=q=>{const m=murs.find(w=>w.id===q.mur),u=C.sens(m),p=add(add(m.a,u,q.d),[-u[1],u[0]],.4);return r.lu.pieces.find(x=>dans(p,x.face))};
  if(n.balcons.some(au))return false;const l=n.ouvertures.filter(au);if(!l.length)return true;if(l.some(q=>q.type!=='fenetre'))return false;
  const reste=n.ouvertures.filter(q=>!l.includes(q)),claires=new Set(reste.filter(q=>q.type==='fenetre'&&murs.some(m=>m.id===q.mur)).map(ici));
  if(l.some(q=>{const p=ici(q);return p&&!claires.has(p)&&!reste.some(x=>x.type==='fenetre'&&p.face.some((a,i)=>{const m=r.lu.murs.find(w=>w.id===x.mur);return m&&C.surMur(add(m.a,C.sens(m),x.d),{a,b:p.face[(i+1)%p.face.length]},.05)}))}))return false;
  n.ouvertures=reste;return true;
 }
 const bienPlace=(n,g)=>g.some(x=>x.coeur)||K.permis(n.meubles.filter(m=>/^(escalier|ascenseur)/.test(m.type)).map(m=>m.p));
 const valable=(r,g,seul)=>r&&r.niveau&&bienPlace(r.niveau,g)&&(!r.murs||boucher(r,r.murs))&&intactes(r.lu,g)&&!F.controle(r.niveau,r.lu,r.tous,seul)&&(seul||F.acces(r.niveau,r.lu))?r:null;
 const reperer=o=>F.reperer({contour:o.contour,gardes:o.g,etages:o.etages});
 /* Les recherches s'arrêtent au bout d'un temps donné. Sur un appareil lent, ce temps s'allonge : un refus ne doit jamais
  * venir de la vitesse de l'appareil. Mesure faite une fois, sur une petite maison. */
 let lenteur=0;
 function mesurer(){
  if(lenteur)return lenteur;const p=[[0,0],[10,0],[10,8],[0,8]];
  const f=()=>{const t=Date.now();for(let i=0;i<3;i++)M.composer({contour:p,etage:0,gardes:[],item:{i:'T3',k:2,m:55},dedans:false,limite:5000});return Date.now()-t};
  f();return lenteur=Math.max(1,Math.min(4,Math.min(f(),f())/REPERE));
 }
 let dernier=null; // le dernier niveau trouvé en cherchant un conseil : « Appliquer » le reprend tel quel
 const cleDe=(o,l)=>JSON.stringify([o.contour,o.murs||0,o.etage,!!o.balconDedans,l.map(x=>[x.i,x.m]),(o.g||[]).map(g=>[g.nom,g.face])]);
 function chercher(o,demande,limite){
  const {contour,etage,g}=o,dedans=!!o.balconDedans,l=items(demande),x=o.temps,fin=Math.min(Date.now()+limite*x,o.fin),seul=l.length===1,petit=aire(contour)<PETIT,cle=cleDe(o,l);
  if(dernier?.cle===cle)return dernier.r;
  const murs=o.murs?.length&&C.facades(contour),avec=r=>r&&murs?{...r,murs}:r;
  const maison=()=>seul&&g.every(x=>x.coeur)?valable(avec(M.composer({contour,etage,gardes:g,item:l[0],dedans,limite:Math.min(700,limite)*x})),g,true):null;
  let r=petit?maison():null;
  // Barre, L, U : le calcul droit d'abord. Bâtiment ramassé ou forme libre : le calcul général d'abord.
  const droit=()=>{const d=D.composer({contour,etage,gardes:g,etages:o.etages,permis:K.permis,demande,dedans,limite:Math.min(900*x,(fin-Date.now())*(o.compact?.5:.65))});o.libre=!!d.refus;r=valable(avec(d),g,false)};
  if(!r&&!o.compact)droit();
  if(!r&&Date.now()<fin)r=valable(avec(F.composer({contour,etage,gardes:g,items:l,dedans,limite:Math.max(Date.now()+250*x<o.fin?250*x:60*x,(fin-Date.now())*(o.compact?.7:1)),ou:o.L??=reperer(o)})),g,false);
  if(!r&&o.compact)droit();
  if(!r&&!petit)r=maison();
  if(r)dernier={cle,r};return r;
 }
 /* demande : [{type:'T2', n:4, m:42}, …]. Rend {niveau, resultat}, ou {refus, conseil} et le plan ne change pas. */
 /* murs : les murs communs avec une autre partie du bâtiment, en segments [a, b]. */
 /* haute : « Le même bâtiment », les contours de sa partie la plus haute, où va l'escalier s'il n'y en a pas encore. */
 const AILLEURS='L’escalier ne tient pas dans la partie la plus haute avec ces logements : il a été placé dans une autre partie. À vérifier avant de continuer.';
 function composer(o){
  try{
   K.murer(o.murs||[]);if(!o.haute||gardes({...o}).some(g=>g.coeur))return calculer(o);
   K.tenir(o.haute);dernier=null;const r=calculer({...o});if(r.niveau)return r;K.tenir(null);dernier=null;const x=calculer({...o});if(x.niveau)x.avis=x.avis||AILLEURS;return x;
  }finally{K.murer([]);K.tenir(null)}
 }
 function calculer(o){
  const demande=o.demande.filter(d=>d.n>0);if(!demande.length)return{refus:'Indiquer au moins un logement.'};
  o={...o,demande};o.g=gardes(o);o={...o,compact:K.compact(C.facades(o.contour).map(f=>f.a)),temps:o.temps||mesurer()};o.fin=Date.now()+TOTAL*o.temps;
  const un=demande.length===1&&demande[0].n===1;let r=chercher(o,demande,un?800:o.sans?1100:1400);
  if(!r&&o.sans){const p={...o,g:o.sans,L:null};r=chercher(p,demande,700);if(r)o.avis=AUTRE}
  if(!r)return refuser(o);
  const lignes=demande.map(d=>{const s=r.tous.filter(x=>x.i===d.type).map(x=>x.s);return{type:d.type,n:s.length,m:d.m,total:s.reduce((a,b)=>a+b,0),mini:Math.min(...s),maxi:Math.max(...s)}});
  if(lignes.some(l=>Math.abs(l.total-l.n*l.m)>.06||l.maxi-l.m>ECART+.01||l.m-l.mini>ECART+.01))return refuser(o);
  return{niveau:r.niveau,avis:o.avis||'',resultat:{lignes,shab:lignes.reduce((s,l)=>s+l.total,0),reste:r.reste}};
 }

 /* ---------- refuser en expliquant ---------- */
 const bandesDe=o=>(o.L??=reperer(o)).flatMap(F.casesDe);
 /* Plus petite SHAB d'une typologie ici : estimée, puis vérifiée en composant ce logement seul. */
 function minimum(o,type,verifier=true,depuis=0){
  o.minis??={};const cle=type+verifier+depuis;if(cle in o.minis)return o.minis[cle];
  const k=+type[1]-1,dedans=!!o.balconDedans,l=bandesDe(o).filter(c=>c.l>3).map(c=>F.cout(k,c.d,dedans)).filter(Boolean).map(c=>c.mini),d=D.minimum({contour:o.contour,gardes:o.g,k,dedans});if(d)l.push(d);
  let m=l.length?Math.ceil(Math.min(...l)-.05):[22,33,45,60,75][k];
  if(verifier){m=Math.max(m,depuis);
   // En montant par pas de plus en plus grands, puis en redescendant au mètre carré près.
   const fin=Math.min(Date.now()+(depuis?1100:600)*o.temps,o.fin-350*o.temps),va=v=>chercher(o,[{type,n:1,m:v}],180);let rate=depuis?m:m-1,bon=null;
   for(let pas=depuis?3:0;Date.now()<fin&&pas<40;pas=pas*2+1){if(va(m+pas)){bon=m+pas;break}rate=m+pas}
   while(bon!==null&&bon-rate>1&&Date.now()<fin+250*o.temps){const v=Math.round((bon+rate)/2);if(va(v))bon=v;else rate=v}
   m=bon}
  return o.minis[cle]=m;
 }
 /* Les mêmes nombres avec des moyennes réduites ensemble, au demi-mètre carré : les plus grandes qui tiennent. */
 function conseiller(o,limite=1300){
  const fin=Math.min(Date.now()+limite*o.temps,o.fin-250*o.temps),bas=o.demande.map(d=>Math.min(d.m,minimum(o,d.type,false)??d.m)),demi=v=>Math.round(v*2)/2;
  const avec=d=>o.demande.map((x,i)=>({...x,m:Math.max(Math.ceil(bas[i]*2)/2,x.m-d)>x.m?x.m:Math.max(Math.ceil(bas[i]*2)/2,x.m-d)}));
  const max=demi(Math.max(0,...o.demande.map((x,i)=>x.m-bas[i])));if(max<.5)return null;
  // D'abord une estimation, sans rien dessiner ; ensuite de vrais essais autour d'elle.
  const entre=d=>F.enGros(o.L,items(avec(d)),!!o.balconDedans),pas=[1,2,3,5,8,12,16,20,30].filter(d=>d<max).concat(max);let b=pas.find(entre);
  if(b===undefined)b=o.compact?null:1;else{let a=pas[pas.indexOf(b)-1]||0;while(b-a>.5){const d=demi((a+b)/2);if(entre(d))b=d;else a=d}}
  if(b===null)return null;b=Math.min(b,max);
  let bon=null,haut=null,rate=0;const essai=d=>{const l=avec(d);return chercher(o,l,o.compact||o.libre?450:800)?l:null};
  for(let d=b,pas=1;Date.now()<fin;d=Math.min(max,d+pas),pas*=2){const l=essai(d);if(l){bon=l;haut=d;break}rate=d;if(d>=max)break}
  if(!bon)return null;
  const bout=o.fin-(o.balconDedans?500:100)*o.temps;while(haut-rate>.5&&Date.now()<bout){const d=demi((haut+rate)/2),l=essai(d);if(l){bon=l;haut=d}else rate=d}
  return bon;
 }
 /* Profondeur du bâtiment devant chaque côté, au milieu. */
 function profondeurs(contour){
  return contour.map((a,i)=>{const b=contour[(i+1)%contour.length],u=uni(sub(b,a)),n=[-u[1],u[0]],m=add(a,u,lg(sub(b,a))/2);let d=1e9;
   contour.forEach((p,j)=>{if(j===i)return;const q=contour[(j+1)%contour.length],e=sub(q,p),k=cro(n,e);if(Math.abs(k)<1e-9)return;const w=sub(p,m),t=cro(w,e)/k,s=cro(w,n)/k;if(t>.05&&s>=0&&s<=1)d=Math.min(d,t)});
   return{i,d,l:lg(sub(b,a))}});
 }
 /* Un seul logement dans un petit bâtiment : chercher la surface qui tient, plus petite puis plus grande. */
 function seulDans(o){
  const {type,m}=o.demande[0],S=aire(o.contour),fin=Date.now()+1100*o.temps,tient=v=>chercher(o,[{type,n:1,m:v}],200);
  for(let v=Math.floor(m-.5);v>m-15&&v>=[18,28,40,55,70][+type[1]-1]&&Date.now()<fin-500*o.temps;v--)if(tient(v)){const d=v+.5<m&&tient(v+.5)?v+.5:v;tient(d);return{refus:'Ce logement ne tient pas dans ce niveau à cette surface. Le plan n’a pas changé.',conseil:[{type,n:1,m:d}]}}
  for(let v=Math.floor(m+1);v<S*.9&&Date.now()<fin;v++)if(tient(v))return{refus:`Un ${type} demande au moins ${m2(v)} dans ce bâtiment.`};
  return{refus:`Un ${type} ne tient pas dans ce niveau avec son escalier : il fait ${m2(S)} dans ses murs extérieurs. Le plan n’a pas changé. Choisir une typologie plus petite, ou agrandir le bâtiment.`};
 }
 function refuser(o){
  const {demande,contour}=o,dedans=!!o.balconDedans,seul=demande.length===1&&demande[0].n===1;
  if(seul&&aire(contour)<PETIT&&o.g.every(x=>x.coeur))return seulDans(o);bandesDe(o);
  if(!o.L.length&&!(seul&&aire(contour)>45)){
   // La largeur du bâtiment se lit devant ses longs côtés.
   const l=profondeurs(contour).filter(x=>x.l>2),p=(l.some(x=>x.l>=x.d)?l.filter(x=>x.l>=x.d):l).sort((a,b)=>b.d-a.d)[0]||{d:0,i:0},faut=6.4;
   if(p.d<faut)return{refus:`Ce niveau est trop étroit pour un palier et des logements : devant le côté ${lettre(p.i)}, il fait ${metres(p.d)} de profondeur et il en faut ${metres(faut)}. Il manque ${metres(faut-p.d)}.`};
   if(o.g.some(g=>g.coeur)&&F.reperer({contour,gardes:[]}).length)return{refus:'L’escalier et les locaux gardés ne laissent pas la place d’un palier et de logements autour d’eux. Les déplacer dans le plan, puis appliquer de nouveau.'};
   return{refus:`Ce niveau est trop petit pour un palier et plusieurs logements : il fait ${m2(aire(contour))} dans ses murs extérieurs. Demander un seul logement, ou agrandir le bâtiment.`};
  }
  for(const d of demande){const bas=minimum(o,d.type,false);if(bas===null||d.m>=bas+(seul?20:4))continue;const mini=minimum(o,d.type,true,seul?Math.ceil(d.m):0);if(mini!==null&&d.m<mini-.05)return{refus:`Un ${d.type} demande au moins ${m2(mini)} dans ce bâtiment.`}}
  const conseil=conseiller(o,seul?500:dedans?900:1200);
  if(!conseil&&seul){const mini=minimum(o,demande[0].type,true,Math.ceil(demande[0].m));if(mini!==null)return{refus:`Un ${demande[0].type} demande au moins ${m2(mini)} dans ce bâtiment.`}}
  // Un balcon dans l'emprise prend de la place : dire si la même demande tient quand il est dehors.
  const garde=dernier,dehors=dedans&&chercher({...o,balconDedans:false},demande,500)?' Avec les balcons à l’extérieur de l’emprise, cette demande tient telle quelle.':'';if(dedans)dernier=garde;
  if(conseil)return{refus:'Ces logements ne tiennent pas dans ce niveau, même avec 3 m² d’écart. Le plan n’a pas changé.'+dehors,conseil};
  if(!dehors){const l=unDeMoins(o);if(l)return{refus:'Ces logements ne tiennent pas dans ce niveau, même avec des surfaces plus petites. Le plan n’a pas changé.'+(manque(o,dedans).match(/ (?:Il faudrait|Un T\d demande).*?manque [^.]*\./)?.[0]||'')+` Avec un ${l.type} de moins, cette demande tient.`}}
  return{refus:dehors?'Ces logements ne tiennent pas dans ce niveau avec leurs balcons dans l’emprise. Le plan n’a pas changé.'+dehors:manque(o,dedans)};
 }
 /* Quel logement retirer pour que le reste tienne : le plus petit d'abord. */
 function unDeMoins(o){
  for(const d of [...o.demande].sort((a,b)=>a.m-b.m)){
   const l=o.demande.map(x=>x===d?{...x,n:x.n-1}:x).filter(x=>x.n>0);if(!l.length||Date.now()>o.fin-200*o.temps)return null;
   if(F.enGros(o.L,items(l),!!o.balconDedans)&&chercher(o,l,250))return d;
  }
  return null;
 }
 const lettre=i=>String.fromCharCode(65+i%26);
 /* Même avec les plus petites surfaces, tout n'entre pas : dire ce qui manque. */
 function manque(o,dedans){
  const cases=bandesDe(o),l=items(o.demande),debut='Ces logements ne tiennent pas dans ce niveau, même avec des surfaces plus petites. Le plan n’a pas changé. ';
  const longue=Math.max(0,...cases.map(c=>c.l)),grand=l.map(x=>({x,w:Math.min(...cases.map(c=>F.cout(x.k,c.d,dedans)?.W??99))})).sort((a,b)=>b.w-a.w)[0];
  if(grand&&grand.w<99&&grand.w>longue)return debut+`Un ${grand.x.i} demande ${metres(grand.w)} de façade d’un seul tenant ; la plus longue partie libre en fait ${metres(longue)}. Il manque ${metres(grand.w-longue)}.`;
  const cap=Math.max(0,...o.L.map(x=>x.cap)),besoin=l.reduce((s,x)=>{const c=cases.map(y=>F.cout(x.k,y.d,dedans)).filter(Boolean).map(y=>y.c0+y.c1*y.mini);return s+(c.length?Math.min(...c):0)},0);
  if(besoin>cap)return debut+`Il faudrait environ ${m2(Math.ceil(besoin))} autour du palier, il y en a ${m2(Math.floor(cap))} : il manque ${m2(Math.ceil(besoin-cap))}. Retirer un logement, ou choisir des typologies plus petites.`;
  return debut+'Retirer un logement, ou choisir des typologies plus petites.';
 }
 const api={composer,communs,gardes,minimum:(o,type)=>{const temps=o.temps||mesurer();return minimum({...o,g:gardes(o),temps,fin:Date.now()+TOTAL*temps},type)},TYPES,ECART,BALCON:{T1:5,T2:6,T3:7,T4:8,T5:9}};
 if(node)module.exports=api;
 else root.PlanGranulometrie=api;
})(typeof window==='undefined'?globalThis:window);
