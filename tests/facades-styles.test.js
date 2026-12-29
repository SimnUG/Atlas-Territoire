'use strict';
/* Road book Façades et styles, étapes 3 et 4 : un style ne change que l'apparence. */
const test=require('node:test');
const assert=require('node:assert/strict');
const J='../public/maquette-3d/';
const {aire,sub,lg}=require(J+'geometrie'),K=require(J+'calculs'),L=require(J+'plans'),S=require(J+'styles'),F=require(J+'facades'),B=require(J+'bibliotheque'),P=require(J+'projet');
const E=require('./exemples/facades-exemple'),{FORMES,construire,bat,percer,rectangles}=require('./exemples/facades-outils');

const net=({style,...o})=>JSON.stringify(o);
/* Tous les habillages possibles : chaque style, puis chaque choix de chaque réglage, seul. */
const HABILLAGES=[...Object.keys(S.STYLES).map(id=>({id})),...Object.entries(S.CHOIX).flatMap(([k,l])=>Object.keys(l).map(v=>({id:'blanche',plus:{[k]:v}})))];
const nom=x=>x.id+' '+JSON.stringify(x.plus||{});
/* Place de chaque vitre et de chaque porte, sans la hauteur. */
const places=r=>[...rectangles(r.lots.vitre),...rectangles(r.lots.porte)].map(v=>v.m.concat(v.l).map(x=>x.toFixed(3)).join()).sort().join(' ');
const sommet=r=>{let h=-1e9;for(const l of Object.values(r.lots))for(let i=1;i<l.p.length;i+=3)h=Math.max(h,l.p[i]);return h};
/* Des nombres corrects, et chaque triangle tourné du côté de sa normale : sinon il disparaît à l'écran. */
function sain(r,ou){
 for(const [k,l] of Object.entries(r.lots)){
  assert.equal(l.p.length,l.n.length);assert.equal(l.p.length/3,l.u.length/2,ou+k);assert.ok(l.p.every(Number.isFinite)&&l.n.every(Number.isFinite)&&l.u.every(Number.isFinite),ou+' '+k);
  for(let i=0;i<l.p.length;i+=9){
   const p=l.p,n=l.n,a=p[i+3]-p[i],b=p[i+4]-p[i+1],c=p[i+5]-p[i+2],d=p[i+6]-p[i],e=p[i+7]-p[i+1],f=p[i+8]-p[i+2],x=b*f-c*e,y=c*d-a*f,z=a*e-b*d,g=Math.sqrt(x*x+y*y+z*z);
   if(g>1e-6&&x*n[i]+y*n[i+1]+z*n[i+2]<.99*g)assert.fail(ou+' : une face de « '+k+' » est à l’envers');
  }
 }
}

test('Chaque style et chaque réglage : ni surface, ni hauteur, ni plan, ni place des fenêtres ne changent',()=>{
 for(const [forme,pts] of Object.entries(FORMES))for(const toit of ['plat','attique','pente']){
  const o=bat(pts,{toit,n:3}),p=percer(o),blanc=construire(o,p),ref={o:net(o),p:JSON.stringify(p),t:JSON.stringify(K.totaux([o],.93)),h:K.hautTout(o),places:places(blanc),compte:JSON.stringify(blanc.compte)};
  for(const x of HABILLAGES){
   const ou=forme+' '+toit+' '+nom(x);S.poser(o,x);const r=construire(o,p);
   assert.equal(net(o),ref.o,ou);assert.equal(JSON.stringify(p),ref.p,ou);assert.equal(JSON.stringify(K.totaux([o],.93)),ref.t,ou);assert.equal(K.hautTout(o),ref.h,ou);
   assert.equal(places(r),ref.places,ou+' : une fenêtre a bougé');assert.equal(JSON.stringify(r.compte),ref.compte,ou);
   assert.ok(sommet(r)<=o.z0+K.hautTout(o)+.004,ou+' : un décor dépasse la hauteur du bâtiment');sain(r,ou);
  }
 }
});
test('L’exemple du road book garde ses chiffres dans les neuf styles',()=>{
 const bats=E.batiments(),P=E.plans(bats),compter=()=>P.variantes.map(v=>[Math.round(P.total(v).s),...bats.map(o=>{const c=construire(o,P.vue(v,o).p).compte;return[c.fenetres,c.portes,c.balcons+c.loggias]})]),avant=compter();
 assert.deepEqual(avant,[[2167,[77,1,31],[24,0,8]],[2097,[98,1,31],[24,0,6]]]);
 for(const id of Object.keys(S.STYLES)){for(const o of bats)S.poser(o,{id});assert.deepEqual(compter(),avant,id);assert.ok(Math.abs(K.totaux(bats,.93).plancher-3172.5)<.01)}
});
test('Balcon arrondi : la même surface que le balcon du plan, sans dépasser sa longueur',()=>{
 for(const l of [.6,1,1.4,2.2,3.3,4,6,9.5])for(const p of [.4,.8,1.2,1.5,2,3]){
  const a=F.arrondi(l,p);assert.ok(Math.abs(Math.abs(aire(a.pts))-l*p)<=.01,l+' × '+p+' : '+aire(a.pts));
  assert.ok(a.pts.every(([x,y])=>x>=-1e-9&&x<=l+1e-9&&y>=-1e-9&&y<=a.q+1e-9));assert.ok(a.pts.every((q,i,t)=>!i||lg(sub(q,t[i-1]))>1e-6));
 }
});
test('Un niveau sans plan reste indicatif : pas d’encadrement ni de volets autour de fenêtres qui n’existent pas',()=>{
 const o=bat(FORMES.barre);S.poser(o,{id:'mineral',plus:{volets:'oui',montants:'oui'}});const r=construire(o,null);
 assert.ok(r.lots.indicatif);for(const k of ['encadre','volet','vitre','cadre'])assert.equal(r.lots[k],undefined,k);assert.equal(r.compte.sansPlan,2);
});
test('Le rez-de-chaussée et le dernier niveau n’ont leur matière que si le bâtiment a d’autres niveaux',()=>{
 const plus={rdc:'pierre',haut:'metal'},de=x=>{const o=bat(FORMES.barre,x);S.poser(o,{id:'economique',plus});const r=construire(o,null);return['mur','rdc','haut'].filter(k=>r.lots[k]).join()};
 assert.equal(de({n:1}),'mur');assert.equal(de({n:2}),'rdc,haut');assert.equal(de({n:3}),'mur,rdc,haut');assert.equal(de({n:1,toit:'attique'}),'rdc,haut');assert.equal(de({n:2,toit:'pente'}),'mur,rdc,haut');
});
test('Débord de toit : 45 cm devant la façade, le faîtage à sa hauteur, les versants dans le même plan',()=>{
 const o=bat(FORMES.maison,{toit:'pente'}),blanc=construire(o,null);S.poser(o,{id:'regional'});const r=construire(o,null),x=l=>{const v=[];for(let i=0;i<l.p.length;i+=3)v.push(-l.p[i+2]);return[Math.min(...v),Math.max(...v)]};
 const [a,b]=x(blanc.lots.toit),[c,d]=x(r.lots.toit);assert.ok(Math.abs(a-c-F.DEBORD)<1e-6&&Math.abs(d-b-F.DEBORD)<1e-6);
 assert.deepEqual(r.lots.toit.n.slice(0,3).map(v=>v.toFixed(6)),blanc.lots.toit.n.slice(0,3).map(v=>v.toFixed(6)));assert.ok(Math.abs(sommet(r)-sommet(blanc))<.004);
});

test('Bas des fenêtres : la valeur choisie vaut pour les fenêtres, pas pour les portes-fenêtres, et survit au style',()=>{
 const o=bat(FORMES.barre),p=percer(o),bas=()=>{const l=rectangles(construire(o,p).lots.vitre).filter(v=>v.bas<3);return[...new Set(l.map(v=>v.bas.toFixed(2)))].sort()};
 assert.deepEqual(bas(),['0.04','0.95']);S.poser(o,{id:'blanche',allege:.6});assert.deepEqual(o.style,{id:'blanche',allege:.6});assert.deepEqual(bas(),['0.04','0.60']);
 S.poser(o,{id:'organique',allege:.6});assert.deepEqual(bas(),['0.04','0.60']);S.poser(o,{id:'organique'});assert.deepEqual(bas(),['0.04']);
});
test('Style relu : seul ce qui est connu passe, un style abîmé redevient une maquette blanche',()=>{
 for(const x of [undefined,null,'regional',7,[],{},{id:'gothique'},{id:'blanche'},{id:'constructor'},{id:'blanche',plus:{}},{id:'blanche',plus:null,allege:'1'},{id:'blanche',allege:NaN},{id:'blanche',allege:3}])assert.equal(S.controler(x),undefined,JSON.stringify(x));
 assert.deepEqual(S.controler({id:'regional',intrus:1,plus:{mur:'brique',rdc:'marbre',toString:'x',murC:'#A1b2c3',toitC:'red',fen:'toString',n:9},allege:.7}),{id:'regional',plus:{mur:'brique',murC:'#A1b2c3'},allege:.7});
 assert.deepEqual(S.controler({id:'inconnu',plus:{mur:'brique'},allege:.3}),{id:'blanche',allege:.3});
 const o=bat(FORMES.barre),avant=JSON.stringify(o);S.poser(o,{id:'blanche'});assert.equal(JSON.stringify(o),avant,'la maquette blanche ne s’écrit pas');
 o.style={id:'<script>',plus:{murC:'url(x)'}};assert.equal(S.complet(o).nom,'Maquette blanche');construire(o,percer(o));
});
test('Changer un détail : seul ce qui diffère du style est écrit, et ce qui n’existe pas est refusé',()=>{
 const o=bat(FORMES.barre);S.poser(o,{id:'regional',allege:.7});S.regler(o,'garde','croix');S.regler(o,'murC','#AABBCC');assert.deepEqual(o.style,{id:'regional',plus:{garde:'croix',murC:'#AABBCC'},allege:.7});assert.ok(S.complet(o).modifie);
 S.regler(o,'garde','verre');S.regler(o,'murC',S.STYLES.regional.murC.toUpperCase());assert.deepEqual(o.style,{id:'regional',allege:.7});
 for(const [k,v] of [['garde','marbre'],['murC','bleu'],['id','mineral'],['hauteur','3'],['nom','x']]){S.regler(o,k,v);assert.deepEqual(o.style,{id:'regional',allege:.7},k)}
 S.poser(o,{id:'regional'});assert.ok(!S.complet(o).modifie);const nu=bat(FORMES.barre);S.regler(nu,'volets','oui');assert.deepEqual(nu.style,{id:'blanche',plus:{volets:'oui'}});S.regler(nu,'volets','non');assert.ok(!('style' in nu));
});
test('Garde-corps plein : il prend la façade, sauf si sa couleur est choisie',()=>{
 const o=bat(FORMES.barre);S.poser(o,{id:'mineral',plus:{garde:'plein'}});assert.deepEqual([S.complet(o).plein,S.complet(o).pleinC],['brique',S.STYLES.mineral.murC]);S.regler(o,'gardeC','#123456');assert.deepEqual([S.complet(o).plein,S.complet(o).pleinC],['lisse','#123456']);
});
test('Tous les choix proposés existent dans chaque style, avec une couleur correcte',()=>{
 for(const [id,s] of Object.entries(S.STYLES))for(const [titre,k,c] of S.REGLAGES){assert.ok(Object.hasOwn(S.CHOIX[k],s[k]),id+' '+titre);if(c)assert.match(s[c],/^#[0-9a-f]{6}$/,id+' '+titre)}
});

/* ---------- enregistrement ---------- */
const memoire=()=>{const m=new Map();return{m,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)}}};
const ouvrir=(s,t=Date.UTC(2026,11,22,9))=>P.creer({stockage:()=>s,maintenant:()=>new Date(t+=60000)});
/* Une maquette de plusieurs bâtiments, le premier habillé. style : ceux des deux premiers. */
function projet(style){
 const s=memoire(),p=ouvrir(s);p.poser('barre');p.poser('plot');const [a]=p.bats();S.poser(a,style);p.valider();return{s,p,a,style:q=>q.bats().slice(0,2).map(o=>o.style)};
}
const STYLE={id:'balneaire',plus:{garde:'verre',murC:'#aabbcc'},allege:.45};
test('Le style est enregistré, s’annule et se rétablit, sans toucher à l’autre bâtiment',()=>{
 const {s,p,style}=projet(STYLE);assert.deepEqual(style(p),[STYLE,undefined]);
 const q=ouvrir(s);assert.equal(q.reprendre(),true);assert.deepEqual(style(q),[STYLE,undefined]);
 p.annuler();assert.deepEqual(style(p),[undefined,undefined]);p.retablir();assert.deepEqual(style(p),[STYLE,undefined]);
});
test('Le style part dans le fichier téléchargé et revient dans un autre navigateur ; abîmé, il ne bloque rien',()=>{
 const {p,style}=projet(STYLE),texte=B.exporter([p.biblio.complete(p.biblio.toutes()[0])]),revient=t=>{const s=memoire(),q=ouvrir(s),r=q.biblio.importer(t);assert.equal(r.ajoutees.length,1);assert.equal(r.abimees,0);q.reprendre(r.ajoutees[0].id);return q};
 assert.deepEqual(style(revient(texte)),[STYLE,undefined]);
 for(const x of [{id:'zzz',plus:7},'<b>',null,{id:'__proto__'},[1]]){
  const d=JSON.parse(texte),o=d.maquettes[0].S.objs.find(o=>o.style);const pts=JSON.stringify(o.pts);o.style=x;const q=revient(JSON.stringify(d));
  assert.deepEqual(style(q),[undefined,undefined]);assert.equal(JSON.stringify(q.bats()[0].pts),pts);assert.ok(q.bats().every(o=>!('style' in o)));
 }
});
test('Une maquette d’avant les styles s’ouvre en « Maquette blanche » et n’est pas modifiée',()=>{
 const {s}=projet(undefined),avant=JSON.stringify([...s.m]);assert.ok(!avant.includes('style'));const q=ouvrir(s);q.reprendre();
 assert.equal(JSON.stringify([...s.m]),avant);assert.ok(q.bats().every(o=>S.complet(o).nom==='Maquette blanche'));assert.ok(q.bats().every(o=>!('style' in o)));
});
test('Copie d’un bâtiment et nouvelle variante de maquette : le style suit, puis chacun vit sa vie',()=>{
 const {p,a}=projet(STYLE);p.etat.sel=a.id;p.dupliquer();p.valider();const c=p.bats().at(-1);assert.notEqual(c.id,a.id);assert.deepEqual(c.style,STYLE);
 S.poser(c,{id:'mineral'});assert.deepEqual(p.bats()[0].style,STYLE);
});
