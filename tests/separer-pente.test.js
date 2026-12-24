'use strict';
/* Road book 9, partie 9 : séparer dans la pente, avec un RDJ, des sous-sols, une rampe et un rez-de-chaussée en parking. */
const test=require('node:test'),assert=require('node:assert/strict');
const D='../public/maquette-3d/',P=require(D+'projet'),C=require(D+'calculs'),L=require(D+'plans'),V=require(D+'separer'),G=require(D+'geometrie'),B=require(D+'bibliotheque'),X=require('./exemples/relief-exemple');
const {sub,lg}=G,copie=v=>JSON.parse(JSON.stringify(v)),J=C.RDJ;
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const ouvrir=(s=memoire(),plus={})=>{const p=P.creer({stockage:()=>s});p.ouvrirTerrain(structuredClone(X.terrain));for(const o of X.projet())p.etat.S.objs.push(o);p.poserRelief(X.terrain.id,X.relief);const o=p.bats()[0];Object.assign(o,plus);p.etat.sel=o.id;p.valider();p.plans.brancher();return p};
/* Le trait au milieu d'un des côtés les plus longs : k = 0 le plus long, 1 le suivant qui ne lui est pas parallèle. */
function trait(o,k){const n=o.pts.length,l=o.pts.map((a,i)=>[lg(sub(o.pts[(i+1)%n],a)),i]).sort((a,b)=>b[0]-a[0]),d=i=>{const a=o.pts[i],b=o.pts[(i+1)%n],u=sub(b,a),m=lg(u);return[u[0]/m,u[1]/m]},i=k?l.find(([,j])=>Math.abs(d(j)[0]*d(l[0][1])[1]-d(j)[1]*d(l[0][1])[0])>.5)[1]:l[0][1],a=G.mil(o.pts[i],o.pts[(i+1)%n]);return[a,V.enFace(o.pts,i,a)]}
const chiffres=p=>{const b=p.bilan();return[b.plancher,b.habitable,b.emprise,b.places]},pres=(a,b,e=.01)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,a+' ≠ '+b));

test('Séparer avec un RDJ, des sous-sols, une rampe et un RDC en parking : tout reste, ou le message le dit, et « Annuler » rend tout',()=>{
 for(const k of [0,1]){
  const p=ouvrir(undefined,{sous:2,rdc:'parking'}),o=p.bats()[0],q=p.plans.active.plans.get(o.id),c=q.contours[0],x=c.map(a=>a[0]),y=c.map(a=>a[1]),en=(s,t)=>[Math.min(...x)+(Math.max(...x)-Math.min(...x))*s,Math.min(...y)+(Math.max(...y)-Math.min(...y))*t];
  assert.ok(p.relief.batiment(o).ajoute);
  const garnir=(n,s)=>{n.places=[.12,.3,.7,.88].flatMap((u,i)=>[.15,.85].map((t,j)=>({id:s+i+j,type:'voiture',p:en(u,t),rot:0,l:2.5,L:5}))).filter(e=>G.dans(e.p,c))};
  const photo=p.plans.photo(q);garnir(q.ss[0],'a');garnir(q.ss[1],'b');garnir(L.lireNiv(q,0),'c');q.ss[0].rampes=[{id:'r1',p:en(.15,0),rot:0,l:3.5,pente:15}];p.plans.noter(q,photo,o);
  const liste=(i,b)=>{const n=L.lireNiv(p.plans.active.plans.get(b.id),i);return[(n?.places||[]).length,(n?.rampes||[]).length]},somme=i=>p.bats().map(b=>liste(i,b)).reduce((s,l)=>[s[0]+l[0],s[1]+l[1]],[0,0]);
  const avant=[-1,-2,0].map(somme),chiffre=chiffres(p),plan=JSON.stringify([q.niv,q.ss,q.rdj]);assert.ok(avant[0][0]>2&&avant[0][1]===1);
  const r=p.separer(o,...trait(o,k));assert.ok(r.ids,r.refus);p.plans.brancher();
  assert.equal(p.bats().length,2);for(const b of p.bats()){assert.equal(b.sous,2);assert.equal(b.rdc,'parking');}
  const apres=[-1,-2,0].map(somme),perdues=avant.reduce((s,a,i)=>s+a[0]-apres[i][0],0);
  assert.equal(apres[0][1],1,'la rampe reste');assert.ok(perdues===0||r.perdus.places===perdues||r.perdus.autres,JSON.stringify([avant,apres,r.perdus]));
  pres(chiffres(p).slice(0,3),chiffre.slice(0,3));
  p.annuler();p.plans.brancher();const z=p.plans.active.plans.get(o.id);assert.equal(JSON.stringify([z.niv,z.ss,z.rdj]),plan);assert.deepEqual(chiffres(p),chiffre);
 }
});

test('Le mur commun n’est jamais une façade dégagée ; chaque partie garde son RDJ, puis suit sa propre règle dès qu’elle bouge',()=>{
 let seul=0,murs=0;
 for(const k of [0,1]){
  const s=memoire(),p=ouvrir(s),o=p.bats()[0],R=p.relief,b0=R.batiment(o);assert.ok(b0.ajoute);const r=p.separer(o,...trait(o,k));assert.ok(r.ids,r.refus);
  for(const id of r.ids){const e=R.batiment(p.obj(id));assert.equal(!!e.ajoute,true);assert.ok(Math.abs(e.rdc-b0.rdc)<1e-6);
   // Le côté collé à l'autre partie, sur toute sa longueur, ne compte aucun mètre dégagé.
   const t=e.tour,l=t.map((c,i)=>[c,i]).filter(([c])=>V.contre(c.a,c.b,p.obj(r.ids.find(x=>x!==id)).pts).reduce((s,[a,b])=>s+b-a,0)>c.L-.1);assert.equal(l.length,1);assert.ok(l[0][0].L>5);assert.equal(e.dessous.cotes[l[0][1]].long,0);assert.equal(e.premier.cotes[l[0][1]].long,0);murs++}
  // Chaque partie remonte à son propre sol : le RDJ ne reste que là où la règle le donne.
  for(const id of r.ids){p.etat.sel=id;p.reglerPente('haut')}
  const deux=r.ids.map(id=>!!R.batiment(p.obj(id)).ajoute);if(deux[0]!==deux[1])seul++;
  const f=copie(p.complete()),lu=B.controler(f);assert.deepEqual(copie(lu.S.objs),f.S.objs);
 }
 assert.equal(murs,4);assert.ok(seul>0,'un cas avec le RDJ d’un seul côté');
});
