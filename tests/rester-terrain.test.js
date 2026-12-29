'use strict';
/* « Rester dans le terrain » (road book 11, étape 16) : rien ne dépasse, tout glisse, et ce qui dépassait déjà ne bouge pas seul. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),P=require(D+'projet'),B=require(D+'bibliotheque'),LI=require(D+'limites');
const {add,sub,lg,aire,centre,tour,pousser,creerAngle,valide,propre,dot,uni}=G,copie=x=>JSON.parse(JSON.stringify(x));
const memoire=()=>{const m=new Map();return()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})};
const CENT=Array.from({length:100},(_,i)=>{const w=i*Math.PI/50,r=40+4*Math.sin(i*.9);return[Math.cos(w)*r,Math.sin(w)*r]});
const TERRAINS={L:[[[0,0],[60,0],[60,25],[25,25],[25,60],[0,60]]],pointe:[[[0,0],[80,0],[0,55]]],morceaux:[[[0,0],[40,0],[40,40],[0,40]],[[50,0],[95,5],[90,45],[50,40]]],cent:[CENT]};
function depart(l,stockage=memoire()){
 const p=P.creer({stockage}),t=p.terrains()[0];p.etat.S.parc=[];p.etat.S.objs=l.map((pts,i)=>{const o={...copie(t),id:1000+i,pts,src:'libre',nom:'Terrain'};delete o.de;return o});p.etat.nid=2000;p.etat.sel=null;p.valider();return{p,stockage};
}
const limites=p=>p.terrains().map(t=>t.pts),objets=p=>p.etat.S.objs.filter(o=>o.kind!=='terrain');
const formes=(p,o)=>o.kind==='bat'?p.modifiables(o).flatMap(i=>G.morceaux(p.contourNiveau(o,i))):[o.pts];
const dedans=(p,quoi='')=>{for(const o of objets(p))assert.ok(LI.tient(formes(p,o),limites(p),.0101),quoi+' '+o.kind+' '+JSON.stringify(o.pts))};
const hasard=g=>()=>{g|=0;g=g+0x6D2B79F5|0;let t=Math.imul(g^g>>>15,1|g);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

test('Tout le contour est regardé : côtés, angles rentrants, morceaux',()=>{
 const [L]=TERRAINS.L;assert.ok(LI.dedans([[0,0],[25,0],[25,60],[0,60]],L));assert.ok(!LI.dedans([[2,2],[58,2],[2,58]],L),'un côté coupe l’angle rentrant');assert.ok(!LI.dedans([[5,5],[30,5],[30,30],[5,30]],L));
 const U=[[0,0],[30,0],[30,30],[20,30],[20,10],[10,10],[10,30],[0,30]];assert.ok(!LI.dedans([[2,20],[28,20],[28,24],[2,24]],U),'un trait par-dessus le creux');assert.ok(LI.dedans([[2,2],[28,2],[28,8],[2,8]],U));
 assert.ok(!LI.tient([[[30,10],[60,10],[60,20],[30,20]]],TERRAINS.morceaux),'à cheval sur deux morceaux');assert.ok(LI.dedans([[0,0],[10,0],[10,10.009],[0,10.009]],[[0,0],[10,0],[10,10],[0,10]],.01));assert.ok(!LI.dedans([[0,0],[10,0],[10,10.02],[0,10.02]],[[0,0],[10,0],[10,10],[0,10]],.01));
 const {p}=depart([L]);p.poser('barre');const b=p.bats()[0];b.pts=[[2,2],[24,24.9],[24,26],[2,3]];assert.equal(C.deborde(b,p.terrains()),false);b.pts=[[50,2],[2,50],[1,49],[49,1]];assert.equal(C.deborde(b,p.terrains()),true,'coins et milieux dedans ou presque, mais pas tout');
});
test('Pousser contre une limite : l’objet s’arrête dessus et glisse le long',()=>{
 const {p}=depart(TERRAINS.pointe);p.poser('barre');const b=p.choisi();b.pts=[[5,5],[25,5],[25,15],[5,15]];p.valider();const g=b.pts,l=p.suite(b),faire=x=>p.bouger(b,a=>add(a,x),g,l);
 let x=p.limiter(b,faire,[0,0],[-20,0]);assert.ok(lg(sub(x,[-5,0]))<.002,x+'');x=p.limiter(b,faire,x,[-20,8]);assert.ok(Math.abs(x[0]+5)<.002&&Math.abs(x[1]-8)<.002,'le long de la limite : '+x);
 // La limite en biais : le coin (25, 15) la touche, et l'objet suit sa pente.
 x=p.limiter(b,faire,[0,0],[60,0]);const u=uni([80,-55]),coin=add([25,15],x);assert.ok(Math.abs(coin[0]*55+coin[1]*80-4400)/Math.hypot(55,80)<.003);assert.ok(x[0]>20,'il a glissé '+x);assert.ok(u);dedans(p);
 b.pts=[[0,0],[20,0],[20,10],[0,10]];p.valider();assert.equal(p.conclure(),true,'posé exactement sur la limite');const h=b.pts;x=p.limiter(b,x=>p.bouger(b,a=>add(a,x),h,l),[0,0],[12,-3]);assert.ok(lg(sub(x,[12,0]))<.002,x+'');
});
test('Façade, coin et rotation s’arrêtent à la limite ; un objet passe d’un morceau à l’autre',()=>{
 const {p}=depart(TERRAINS.morceaux);p.poser('barre');const b=p.choisi();b.pts=[[5,5],[25,5],[25,15],[5,15]];p.valider();const g=b.pts,l=[];
 let x=p.limiter(b,x=>p.etirer(b,pousser(g,1)(x[0]),g,l),[0,0],[60,0],false);assert.ok(Math.abs(x[0]-15)<.002);assert.ok(Math.max(...b.pts.map(a=>a[0]))<40.002);
 x=p.limiter(b,x=>p.etirer(b,g.map((a,i)=>i===2?add(a,x):a),g,l),[0,0],[30,10]);assert.ok(lg(sub(b.pts[2],[40,25]))<.003,b.pts[2]+'');
 b.pts=[[1,1],[31,1],[31,9],[1,9]];const h=b.pts;x=p.limiter(b,([w])=>p.bouger(b,a=>tour(a,w,centre(h)),h,l),[0,0],[.6,0],false);assert.ok(x[0]>0&&x[0]<.6);dedans(p);
 const k=[[5,5],[25,5],[25,15],[5,15]];b.pts=k;x=p.limiter(b,x=>p.bouger(b,a=>add(a,x),k,l),[0,0],[30,0]);assert.ok(Math.abs(x[0]-15)<.002,'entre les deux, il attend à la limite');x=p.limiter(b,x=>p.bouger(b,a=>add(a,x),k,l),x,[52,5]);assert.deepEqual(x,[52,5]);dedans(p);
});
test('Après 1 000 gestes au hasard sur quatre terrains, rien ne dépasse de plus de 1 cm',()=>{
 let n=0;
 for(const [k,l] of Object.entries(TERRAINS)){
  const {p}=depart(l),r=hasard(k.length*7919+3),R=(a,b)=>a+(b-a)*r(),lieu=()=>[R(-60,110),R(-60,80)];
  for(let i=0;i<250;i++,n++){
   const geste=Math.floor(r()*13),l=objets(p),o=l[Math.floor(r()*l.length)];if(l.length>9){p.etat.sel=l[0].id;p.supprimer();continue}
   if(geste<2||!o)p.poser(['barre','l','u','plot','maison'][Math.floor(r()*5)]);
   else if(geste===2){p.prendre('tracer','parking');if(r()<.5){p.cliquerBande(p.pointDedans(lieu()));p.cliquerBande(p.pointDedans(lieu()))}else{p.attacherBande(1+Math.floor(r()*12));for(const q of [centre(limites(p)[0]),lieu()]){p.etat.trace.cur=q;p.bande()}p.cliquerBande(lieu())}p.prendre('choisir')}
   else if(geste===3){p.prendre('tracer','voirie');for(let j=0;j<4;j++)p.cliquerVoie(j?lieu():p.pointDedans(lieu()));p.finirTrace();p.prendre('choisir')}
   else if(geste===4){p.prendre('tracer',r()<.5?'vert':'bat');for(let j=0;j<4;j++)p.etat.trace.pts.push(p.pointDedans(lieu(),p.etat.trace.pts.at(-1)));p.finirTrace();p.prendre('choisir')}
   else if(geste===5)p.planter(lieu());
   else{
    p.etat.sel=o.id;const g=o.pts,s=p.suite(o),m=g.length,j=Math.floor(r()*m),vers=[R(-30,30),R(-30,30)],e=f=>x=>{const q=f(x);return!!q&&valide(q)&&p.etirer(o,q,g,s)};
    if(geste===6)p.dupliquer();
    else if(geste===7&&m>2)p.regler(j,String(R(1,60)));
    else if(geste===8&&m>2)p.regler('ang',String(R(-90,90)));
    else if(geste===9&&m>2){let x=[0,0];for(const w of [R(-3,3),R(-3,3)])x=p.limiter(o,([w])=>p.bouger(o,a=>tour(a,w,centre(g)),g,s),x,[w,0],false);p.valider()}
    else if(geste===10&&m>2){p.limiter(o,e(x=>propre(pousser(g,j)(x[0]))),[0,0],[R(-20,40),0],false);p.valider()}
    else if(geste===11&&m>2){const c=G.mil(g[j],g[(j+1)%m]);p.limiter(o,r()<.5?e(x=>creerAngle(g,j,add(c,x))):e(x=>g.map((a,i)=>i===j?add(a,x):a)),[0,0],vers);p.valider()}
    else{let x=[0,0];for(let j=1;j<4;j++)x=p.limiter(o,x=>p.bouger(o,a=>add(a,x),g,s),x,vers.map(v=>v*j/2));p.valider()}
   }
   dedans(p,k+' geste '+i+' ('+geste+')');
  }
 }
 assert.equal(n,1000);
});
test('Un étage tiré seul reste dans le terrain, et le bâtiment réuni est contrôlé en entier',()=>{
 const {p}=depart(TERRAINS.L);p.poser('barre');const b=p.choisi();Object.assign(b,{pts:[[5,5],[45,5],[45,17],[5,17]],n:3,toit:'plat'});p.valider();const c=b.pts;
 const x=p.limiter(b,x=>p.tirerEtage(b,1,0,propre(pousser(c,0)(x[0])))===null,[0,0],[9,0],false);assert.ok(Math.abs(x[0]-5)<.002);p.valider();dedans(p);
 const g=b.pts,y=p.limiter(b,x=>p.bouger(b,a=>add(a,x),g,[]),[0,0],[0,-4]);assert.ok(lg(y)<.002,'l’étage touche déjà la limite');p.valider();
 const {ids}=p.separer(b,[25,5],[25,17]);p.memeBatiment(p.obj(ids[0]),p.obj(ids[1]),true);const q=p.obj(ids[0]),h=q.pts,s=p.suite(q),z=p.limiter(q,x=>p.bouger(q,a=>add(a,x),h,s),[0,0],[30,0]);assert.ok(Math.abs(z[0]-15)<.003,z+'');dedans(p);
});
test('Une valeur saisie qui dépasse est refusée avec sa phrase, et rien ne change',()=>{
 const {p}=depart(TERRAINS.pointe),PHRASE='Cette valeur dépasse du terrain. L’ancienne est conservée.';p.poser('barre');const b=p.choisi();b.pts=[[5,5],[25,5],[25,15],[5,15]];p.valider();p.etat.angles=true;const S=JSON.stringify(p.etat.S),n=p.etat.hist.length;
 for(const [k,v] of [[0,'90'],['ang','45']]){assert.equal(p.regler(k,v),PHRASE);assert.equal(JSON.stringify(p.etat.S),S)}assert.equal(p.etat.hist.length,n);assert.equal(p.regler(0,'22'),true);dedans(p);
 p.prendre('tracer','voirie');p.cliquerVoie([10,3]);p.cliquerVoie([40,3]);p.finirTrace();assert.equal(p.choisi().kind,'voirie');assert.equal(p.regler('largeur','11'),PHRASE);assert.equal(p.choisi().largeur,5);assert.equal(p.regler('largeur','4'),true);
});
test('Tracés : le point se pose sur la limite, et la forme ne sort pas',()=>{
 const {p}=depart(TERRAINS.L);p.prendre('tracer','vert');assert.deepEqual(p.pointDedans([10,-8]),[10,0]);assert.deepEqual(p.pointDedans([10,8]),[10,8]);const a=p.pointDedans([20,50],[50,20]);assert.ok(LI.dedans([[50,20],a],limites(p)[0],.0101)&&a[1]<=25.02,'arrêté à l’angle rentrant');
 p.etat.trace.pts=[[2,2],[58,2],[58,24],[24,24],[24,58],[23,58]];assert.equal(p.finirTrace(),true);dedans(p);p.prendre('tracer','vert');p.etat.trace.pts=[[2,58],[2,2],[58,2]];assert.match(p.finirTrace(),/dernier côté sort du terrain/);assert.ok(p.etat.trace,'le tracé reste');
 // Une voie part de la rue, en limite, et longe une limite.
 p.prendre('tracer','voirie');p.cliquerVoie(p.pointDedans([12,-4]));p.cliquerVoie([12,80]);p.finirTrace();const v=p.choisi();assert.equal(v.kind,'voirie');assert.ok(Math.min(...v.pts.map(q=>q[1]))<.02&&Math.max(...v.pts.map(q=>q[1]))>59.98);dedans(p);
 p.prendre('tracer','voirie');p.cliquerVoie([1,10]);p.cliquerVoie([1,50]);p.finirTrace();assert.ok(aire(p.choisi().pts)>150);dedans(p);
 // Une bande le long d'une limite en biais, tirée trop loin.
 const {p:q}=depart(TERRAINS.pointe);q.prendre('tracer','parking');assert.equal(q.cliquerBande(q.pointDedans([70,6.9])),null);q.cliquerBande(q.pointDedans([-6,60]));const o=q.choisi();assert.equal(o.kind,'parking');assert.ok(q.places(o).n>20);dedans(q);
});
test('Formes prêtes et copies : tournées, réduites, ou refusées',()=>{
 const {p}=depart([[[0,0],[14,0],[14,60],[0,60]]]);p.poser('barre');assert.equal(p.bats().length,1);dedans(p);const {p:q}=depart([[[0,0],[9,0],[9,24],[0,24]]]);q.poser('barre');assert.equal(q.bats().length,1);assert.match(q.etat.dit||'',/^Forme réduite à \d\d % pour tenir/);dedans(q);
 const {p:r}=depart([[[0,0],[4,0],[4,4],[0,4]]]);r.poser('barre');assert.equal(r.bats().length,0);assert.equal(r.etat.dit,'Cette forme ne tient pas dans le terrain.');
 const {p:s}=depart([[[0,0],[30,0],[30,30],[0,30]]]);s.poser('plot');s.choisi().pts=[[18,18],[29,18],[29,29],[18,29]];s.valider();s.dupliquer();assert.equal(s.bats().length,2);dedans(s);s.choisi().pts=[[1,1],[29,1],[29,29],[1,29]];s.valider();s.dupliquer();assert.equal(s.bats().length,3);dedans(s);
 s.planter([45,10]);assert.deepEqual(s.choisi().pts,[[30,10]]);
});
test('Ce qui dépasse déjà : intact à l’ouverture et quand on recoche ; il peut rentrer, pas sortir davantage',()=>{
 const {p,stockage}=depart(TERRAINS.L);p.resterDedans(false);p.poser('barre');const b=p.choisi();b.pts=[[-3,5],[20,5],[20,15],[-3,15]];p.valider();const S=JSON.stringify(p.etat.S.objs);
 const r=P.creer({stockage});assert.ok(r.reprendre(p.etat.fiche.id));assert.equal(JSON.stringify(r.etat.S.objs),S);assert.equal(r.etat.S.horsTerrain,true);r.resterDedans(true);assert.equal(r.etat.S.horsTerrain,undefined);assert.equal(JSON.stringify(r.etat.S.objs),S);
 const o=r.bats()[0];assert.equal(C.deborde(o,r.terrains()),true);let g=o.pts,f=x=>r.bouger(o,a=>add(a,x),g,[]);assert.ok(lg(r.limiter(o,f,[0,0],[-5,0]))<.002);let x=r.limiter(o,f,[0,0],[0,4]);assert.ok(lg(sub(x,[0,4]))<.002,'le long, sans sortir davantage');x=r.limiter(o,f,x,[2,0]);assert.ok(Math.abs(x[0]-2)<.002);
 x=r.limiter(o,f,x,[4,0]);r.valider();dedans(r);g=o.pts;x=r.limiter(o,f,[0,0],[-6,0]);assert.ok(Math.abs(x[0]+1)<.003,'rentré, il ne ressort plus : '+x);
 r.annuler();r.annuler();assert.equal(r.bats().length,1);
});
test('Décoché : tout redevient libre ; le choix suit la maquette, ses variantes et ses fichiers',()=>{
 const {p}=depart(TERRAINS.L);p.resterDedans(false);p.poser('barre');const b=p.choisi(),g=b.pts;assert.deepEqual(p.limiter(b,x=>p.bouger(b,a=>add(a,x),g,[]),[0,0],[90,0]),[90,0]);p.valider();p.etat.angles=true;assert.equal(p.regler(0,'70'),true);assert.deepEqual(p.pointDedans([-9,-9]),[-9,-9]);
 const f=JSON.parse(B.exporter([p.complete()])).maquettes[0];assert.equal(B.controler(copie(f)).S.horsTerrain,true);for(const x of ['oui',1,false]){const g=copie(f);g.S.horsTerrain=x;assert.equal('horsTerrain' in B.controler(g).S,false)}assert.equal(p.variante(),true);assert.equal(p.etat.S.horsTerrain,true);
 p.vider();assert.equal(p.etat.S.horsTerrain,true);const v=P.creer();assert.equal(v.etat.S.horsTerrain,undefined,'coché au départ');assert.equal(v.garde(),true);v.vider();assert.equal(v.garde(),false,'sans terrain, rien n’est retenu');v.poser('plot');assert.equal(v.bats().length,1);
});
test('Changer les parcelles ne déplace rien',()=>{
 const p=P.creer(),avant=JSON.stringify(objets(p));p.basculerParcelle(p.etat.S.parc[0]);assert.equal(JSON.stringify(objets(p)),avant);
});
test('Le bouton est dans le menu « Terrain », après « Mon terrain »',()=>{
 const h=fs.readFileSync('public/maquette-3d.html','utf8'),m=h.slice(h.indexOf('id="g_ter"'),h.indexOf('id="droits"'));assert.ok(m.indexOf('Parcelles')<m.indexOf('Mon terrain')&&m.indexOf('Mon terrain')<m.indexOf('Rester dans le terrain'));assert.match(m,/id="rester" role="checkbox" aria-checked="true"/);assert.match(m,/Choisir d’abord les parcelles\./);assert.ok(dot);
});
