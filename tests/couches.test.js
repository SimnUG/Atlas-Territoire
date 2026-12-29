'use strict';
/* Les couches (road book 11, étape 17) : un seul ordre, lu partout ; ce qui est caché ne se dessine pas, et la terre n'est comptée qu'une fois. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),P=require(D+'projet'),B=require(D+'bibliotheque'),CO=require(D+'couches'),PT=require(D+'perspective-terrain'),X=require('./exemples/relief-exemple');
const {aire,dans,centre,add}=G,copie=x=>JSON.parse(JSON.stringify(x)),rect=(x,y,l,h)=>[[x,y],[x+l,y],[x+l,y+h],[x,y+h]],lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8');
const memoire=()=>{const m=new Map();return()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})};
function vide(stockage=memoire()){const p=P.creer({stockage});p.etat.S.objs=p.etat.S.objs.filter(o=>o.kind==='terrain');p.etat.S.horsTerrain=true;p.etat.sel=null;p.valider();return{p,stockage}}
function ajouter(p,kind,pts){p.prendre('tracer',kind);if(kind==='vert'){p.etat.trace.pts=copie(pts);assert.equal(p.finirTrace(),true)}else{const o={...copie(p.terrains()[0]),id:p.etat.nid++,kind,pts:copie(pts),nom:kind==='parking'?'Parking':'Voirie',src:'libre'};delete o.de;p.etat.S.objs.push(o);p.etat.sel=o.id;p.prendre('choisir');p.valider()}return p.choisi()}
const trois=()=>{const {p,stockage}=vide(),v=ajouter(p,'vert',rect(10,5,14,10)),r=ajouter(p,'voirie',rect(14,2,5,20)),k=ajouter(p,'parking',rect(8,8,20,5));return{p,stockage,v,r,k}};
const ORDRES=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]],ids=p=>p.couches().map(o=>o.id);
const ranger=(p,l)=>{l.forEach((o,i)=>p.placerCouche(o.id,i));assert.deepEqual(ids(p),l.map(o=>o.id))};
/* L'élément qui se voit en q : le seul dont un morceau le contient. */
const vus=(p,q)=>p.couches().filter(o=>p.visible(o).pieces.some(([c,...t])=>dans(q,c)&&!t.some(h=>dans(q,h)))).map(o=>o.id);

test('L’ordre de départ : espaces verts, voies, parkings ; le plus récent au-dessus ; rien n’est écrit',()=>{
 const {p}=vide(),k=ajouter(p,'parking',rect(0,0,10,5)),v=ajouter(p,'vert',rect(0,0,10,5)),r=ajouter(p,'voirie',rect(0,0,10,5)),k2=ajouter(p,'parking',rect(0,0,10,5)),v2=ajouter(p,'vert',rect(0,0,10,5));
 assert.deepEqual(ids(p),[v.id,v2.id,r.id,k.id,k2.id]);assert.equal('couches' in p.etat.S,false);assert.equal(P.creer().etat.S.couches,undefined);
});
test('Six ordres : l’élément du dessus est le seul vu, dans la scène comme en perspective',()=>{
 for(const n of ORDRES){
  const {p,v,r,k}=trois(),l=n.map(i=>[v,r,k][i]);ranger(p,l);const haut=l[2],q=[16,10];
  assert.deepEqual(vus(p,q),[haut.id]);const z=PT.creer(p),en=x=>x.some(([c,...t])=>dans(q,c)&&!t.some(h=>dans(q,h)));
  for(const [kind,zone] of [['vert','verts'],['voirie','voirie'],['parking','parking']])assert.equal(en(z.zones[zone]),haut.kind===kind,kind+' '+n);
  // Rien ne se superpose : la somme de ce qui se voit est la surface réunie.
  let vu=0;for(const o of p.couches())vu+=CO.surface(p.visible(o).pieces);let grille=0;for(let x=7.05;x<30;x+=.1)for(let y=1.05;y<24;y+=.1){const m=vus(p,[x,y]).length;assert.ok(m<2);grille+=m*.01}assert.ok(Math.abs(vu-grille)<1.5,vu+' '+grille);
 }
});
test('Changer l’ordre ne change ni surface ni place ; le panneau dit ce qui est caché',()=>{
 const {p,v,r,k}=trois(),t=()=>JSON.stringify(C.totaux(p.etat.S.objs,p.ratio(),{dim:p.dimensions(),info:p.info})),avant=t(),n=p.places(k).n;assert.ok(n>3);
 for(const o of ORDRES){ranger(p,o.map(i=>[v,r,k][i]));assert.equal(t(),avant);assert.equal(p.places(k).n,n)}
 ranger(p,[k,r,v]);const c=p.recouvert(k);assert.ok(c.places>0&&c.places<=n);assert.ok(Math.abs(p.recouvert(r).aire-50)<.05);assert.deepEqual(p.recouvert(v),{aire:0,places:0});
});
test('Ajouter, dupliquer, supprimer, annuler : l’ordre reste juste',()=>{
 const {p,v,r,k}=trois();ranger(p,[k,v,r]);const v2=ajouter(p,'vert',rect(12,6,3,3));assert.deepEqual(ids(p),[k.id,v.id,v2.id,r.id],'juste au-dessus des autres du même type');
 p.etat.sel=k.id;p.dupliquer();const c=p.choisi();assert.deepEqual(ids(p),[k.id,c.id,v.id,v2.id,r.id],'la copie au-dessus de son original');p.supprimer();assert.deepEqual(ids(p),[k.id,v.id,v2.id,r.id]);p.annuler();assert.deepEqual(ids(p),[k.id,c.id,v.id,v2.id,r.id]);p.annuler();p.annuler();assert.deepEqual(ids(p),[k.id,v.id,r.id]);p.retablir();assert.equal(ids(p).length,4);
 const s=vide().p,a=ajouter(s,'vert',rect(0,0,5,5)),b=ajouter(s,'vert',rect(20,0,5,5));s.etat.sel=a.id;s.dupliquer();assert.deepEqual(ids(s),[a.id,s.choisi().id,b.id]);
});
test('« Passer au-dessus » saute par-dessus le prochain élément qui se recouvre avec lui',()=>{
 const {p,v,k}=trois(),loin=ajouter(p,'voirie',rect(60,60,5,10));assert.equal(p.sauter(v.id,-1),false);assert.equal(p.sauter(v.id,1),true);assert.equal(ids(p).indexOf(v.id),1);assert.equal(p.sauter(v.id,1),true);assert.deepEqual(ids(p).slice(-2),[k.id,v.id],'la voie du loin est sautée');assert.equal(p.sauter(v.id,1),false);assert.equal(p.sauter(loin.id,1),false);
 const n=p.etat.hist.length;p.annuler();assert.equal(p.etat.hist.length,n-1);assert.notEqual(ids(p).at(-1),v.id);
});
test('L’ordre s’enregistre, suit la variante et le fichier ; abîmé, il est réparé',()=>{
 const {p,stockage,v,r,k}=trois();ranger(p,[k,r,v]);assert.deepEqual(p.etat.S.couches,[k.id,r.id,v.id]);const q=P.creer({stockage});assert.ok(q.reprendre(p.etat.fiche.id));assert.deepEqual(ids(q),[k.id,r.id,v.id]);
 const f=JSON.parse(B.exporter([p.complete()])).maquettes[0],apres=x=>{const g=copie(f);g.S.couches=x;return CO.ordre(B.controler(g).S).map(o=>o.id)};
 assert.deepEqual(apres([k.id,r.id,v.id]),[k.id,r.id,v.id]);assert.deepEqual(apres([k.id,k.id,999,'x',null,v.id]),[k.id,v.id,r.id]);assert.deepEqual(apres([]),[v.id,r.id,k.id]);assert.deepEqual(apres('abc'),[v.id,r.id,k.id]);assert.deepEqual(apres(undefined),[v.id,r.id,k.id]);
 const g=copie(f);g.S.couches=[v.id,r.id,k.id];assert.equal('couches' in B.controler(g).S,false,'l’ordre de départ ne s’écrit pas');assert.equal(p.variante(),true);assert.deepEqual(ids(p),[k.id,r.id,v.id]);
});
test('Un élément entouré, un trou, trente éléments superposés : tout reste exact',()=>{
 const {p}=vide(),g=ajouter(p,'parking',rect(0,0,30,20)),v=ajouter(p,'vert',rect(10,5,6,6));p.placerCouche(v.id,9);const {pieces,cache}=p.visible(g);assert.equal(pieces.length,1);assert.equal(pieces[0].length,2);assert.ok(Math.abs(cache-36)<.01);
 const un=CO.relier(pieces[0]);assert.ok(dans([5,5],un)&&!dans([13,8],un)&&dans([13,3],un)&&dans([20,15],un));
 const {p:q}=vide();for(let i=0;i<30;i++)ajouter(q,['vert','voirie','parking'][i%3],rect(i*.7,i*.4,16,9));const t=performance.now();let s=0;for(const o of q.couches())s+=CO.surface(q.visible(o).pieces);assert.ok(performance.now()-t<400);for(let x=.33;x<38;x+=1.1)for(let y=.27;y<22;y+=.9)assert.ok(vus(q,[x,y]).length<2);assert.ok(s>300);
 assert.deepEqual(CO.dehors([[0,0],[10,0]],[rect(2,-1,3,2),rect(4,-1,2,2)]).map(l=>l.map(a=>+a[0].toFixed(6))),[[0,2],[6,10]]);
});

/* ---------- en relief ---------- */
function pente(){const p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.horsTerrain=true;p.etat.nid=200;p.poserRelief(p.etat.S.site,X.relief);p.montrerRelief(true);return p}
test('En relief, l’élément du dessus décide du sol, et la terre n’est comptée qu’une fois',()=>{
 const p=pente(),c=centre(p.terrains()[0].pts),R=p.relief,en=(x,y,l,h)=>rect(c[0]+x,c[1]+y,l,h),a=ajouter(p,'parking',en(-8,-3,10,6)),b=ajouter(p,'parking',en(-2,-3,10,6)),q=add(c,[0,.2]);
 a.alt=Math.round((R.alt(q)+1)*100)/100;b.alt=a.alt+.8;p.valider();const seul=o=>{const s=p.etat.S,avant=s.objs;s.objs=avant.filter(x=>x.kind==='terrain'||x===o);const t=R.total();s.objs=avant;return t.remblai+t.deblai};
 for(const [l,z] of [[[a,b],b.alt],[[b,a],a.alt]]){
  ranger(p,l);assert.ok(Math.abs(R.fini(q)-z)<1e-9);const t=R.total(),haut=R.ouvrage(l[1]),bas=R.ouvrage(l[0]);assert.ok(Math.abs(t.deblai+t.remblai-haut.deblai-haut.remblai-bas.deblai-bas.remblai)<1e-6);assert.ok(t.deblai+t.remblai<seul(a)+seul(b)-5);
  // La terre comptée est celle qui se voit : la hauteur finie, relevée point par point.
  let g=0;const e=.2;for(let x=-16;x<16;x+=e)for(let y=-12;y<12;y+=e){const s=add(c,[x+e/2,y+e/2]),f=R.fini(s);if(f!==null)g+=Math.abs(f-R.alt(s))*e*e}assert.ok(Math.abs(g-t.deblai-t.remblai)<.06*g+1,g+' '+(t.deblai+t.remblai));
 }
});
test('Un espace vert au-dessus d’un parking en pente lui reprend le vrai sol, avec une marche autour',()=>{
 const p=pente(),c=centre(p.terrains()[0].pts),R=p.relief,k=ajouter(p,'parking',rect(c[0]-8,c[1]-4,16,8)),v=ajouter(p,'vert',rect(c[0]-2,c[1]-2,4,4));k.alt=Math.round((R.alt(c)+1.2)*100)/100;p.valider();
 const avant=R.total(),m=R.marches(k).length;assert.equal(m,0);assert.ok(Math.abs(R.fini(c)-k.alt)<1e-9);assert.equal(p.sauter(v.id,1),true);
 const w=p.obj(k.id);assert.equal(R.fini(c),null,'le vrai sol');assert.ok(Math.abs(R.fini(add(c,[5,0]))-k.alt)<1e-9);assert.ok(R.marches(w).length>20);const t=R.total();assert.ok(t.remblai<avant.remblai-8&&t.remblai>avant.remblai-30,avant.remblai+' '+t.remblai);
 p.sauter(v.id,-1);assert.deepEqual(R.total(),avant);
});
test('L’ordre n’est écrit qu’à un seul endroit',()=>{
 for(const f of ['scene.js','relief-scene.js','relief.js'])assert.doesNotMatch(lire(f),/(rang|RANG)=\{/,f);
 for(const f of ['relief.js','perspective-terrain.js','projet.js','bibliotheque.js','mes-maquettes.js','scene.js','relief-scene.js','relief-coupe.js'])assert.match(lire(f),/MaquetteCouches/,f);
 const h=fs.readFileSync('public/maquette-3d.html','utf8');assert.ok(h.indexOf('id="g_ter"')<h.indexOf('id="bCouches"')&&h.indexOf('id="bCouches"')<h.indexOf('id="droits"'));assert.match(h,/Les bâtiments et les arbres restent toujours visibles au-dessus\./);assert.match(lire('terrain.html'),/couches\.js/);
});
