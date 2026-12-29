'use strict';
/* Road book 7 : « Remplir de places », sur toutes les formes. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {G,K,C,S,bat,FORMES,tourner,compose,exemple}=require('./exemples/parking-outils');
const id=l=>l.map((e,i)=>({...e,id:'e'+i}));
/* Toutes les règles, vérifiées à part : entière dans le contour, sans chevauchement, loin des murs, de l'escalier et des rampes, avec sa bande libre devant. */
function controle(x,c,places,rampes,dim,nom){
 const lu=C.lire(x,c),corps=places.map(S.coins),libre=lu.pieces.filter(p=>S.estParking(p.t)),dedans=q=>libre.some(p=>G.dans(q,p.net[0])&&p.net.slice(1).every(t=>!G.dans(q,t)||C.surContour(q,t,.01)));
 const serrer=(p,k)=>{const m=[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];return p.map(q=>G.add(q,G.sub(m,q),k))};
 corps.forEach((p,i)=>{
  for(const q of [...serrer(p,.01),...serrer(p,.5)])assert.ok(dedans(q),`${nom} : la place ${i} sort du parking`);
  corps.slice(0,i).forEach((q,j)=>assert.equal(S.touche(p,q),false,`${nom} : les places ${i} et ${j} se chevauchent`));
  for(const r of rampes)assert.equal(S.touche(p,S.coins(r)),false,`${nom} : la place ${i} touche une rampe`);
  for(const m of x.meubles)assert.ok(!G.dans(m.p,p),`${nom} : la place ${i} touche ${m.type}`);
  const v=serrer(S.devant(places[i],dim.allee),.02);for(const q of [...v,...[0,1,2,3].map(k=>G.mil(v[k],v[(k+1)%4]))]){assert.ok(dedans(q),`${nom} : devant la place ${i}, la bande est coupée`);corps.forEach((w,j)=>assert.ok(!G.dans(q,serrer(w,.02)),`${nom} : la place ${j} est dans la bande de la place ${i}`))}
 });
 const r=S.controler({...x,places},c,lu,rampes,dim.allee);assert.ok([...r.values()].every(v=>v.ok&&!v.sansAllee),nom+' : le contrôle de l’outil est d’accord');
}
const DIMS=[K.PLACE,{...K.PLACE,large:2.5},{...K.PLACE,allee:5.5}];
for(const [nom,pts] of Object.entries(FORMES))test('Remplir : '+nom,()=>{
 let total=0;
 for(const w of [0,.6]){
  const o=bat(tourner(pts,w)),p=compose(o),c=p.contours[0];
  for(const [quoi,x] of [['sous-sol',S.enSousSol(p.niv[0],c)],['rez-de-chaussée',S.enParking(p.niv[0],c)]])for(const dim of w?[K.PLACE]:DIMS){
   const lu=C.lire(x,c),avant=JSON.stringify(x),l=id(S.remplir(x,c,lu,{},dim)),ou=`${nom}, ${quoi}, tourné de ${w}, places de ${dim.large} m, bande de ${dim.allee} m`;
   assert.equal(JSON.stringify(x),avant,'le plan donné ne change pas');assert.ok(l.every(e=>e.l===dim.large&&e.L===dim.long));controle(x,c,l,[],dim,ou);if(quoi==='sous-sol'){total+=l.length;if(nom!=='maison')assert.ok(l.length>=G.aire(c)/65,`${ou} : ${l.length} places seulement`)}
   if(w)assert.deepEqual(id(S.remplir(x,c,lu,{},dim)),l,'deux fois le même résultat');
  }
 }
 if(nom!=='maison')assert.ok(total);
});
test('Remplir garde les places PMR posées, contourne les rampes, les poteaux et les murs ajoutés',()=>{
 const {P,A,plan}=exemple();A.sous=1;P.brancher();const p=plan(),x=p.ss[0],c=p.contours[0];
 x.rampes.push({id:'r',p:[29,9.5],rot:90,l:3.5,pente:15});x.poteaux.push({id:'t',p:[20,6],rot:0,l:.3,L:.3},{id:'t2',p:[5,20],rot:0,l:.3,L:.3});x.murs.push({id:'c',type:'cloison',a:[0,31],b:[12,31]});x.pieces.push({id:'cave',p:[6,33],nom:'Cave',log:null});
 const pmr={id:'h',p:[2.85,28],rot:270,l:3.3,L:5,pmr:true};x.places=[pmr];const lu=C.lire(x,c),r=P.rampes(p,-1,A),l=id(S.remplir(x,c,lu,r,K.PLACE,[pmr]));
 assert.ok(l.length>=8);controle(x,c,[...l,{...pmr}],[...r.propres,...r.dessous],K.PLACE,'avec rampe, poteaux, cave et place PMR');
 const lu2=C.lire(p.niv[0],c);assert.ok(lu2.pieces.length);
});
test('Remplir reste rapide sur un grand sous-sol',()=>{
 const c=[[0,0],[70,0],[70,40],[0,40]],x=S.parking();x.pieces=[{id:'p',p:[5,5],nom:'Parking',log:null}];const lu=C.lire(x,c),d=Date.now(),l=S.remplir(x,c,lu,{});assert.ok(l.length>=100,l.length+' places');assert.ok(Date.now()-d<8000,'moins de 8 s, même sur un ordinateur chargé');
});
