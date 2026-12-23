'use strict';
/* Road book 8 : les calculs du relief, comparés au calcul à la main et aux chiffres de la partie 10. */
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../public/maquette-3d/relief'),P=require('../public/maquette-3d/projet'),C=require('../public/maquette-3d/calculs'),{aire,dans,tour}=require('../public/maquette-3d/geometrie');
const X=require('./exemples/relief-exemple');
const pres=(a,b,e,quoi)=>assert.ok(Math.abs(a-b)<=e,(quoi||'')+' '+a+' au lieu de '+b);
/* Un sol fait à la main : z(x, y), relevé tous les 2 m. */
const pente=(z,k=60)=>{const n=k+1,g={x0:-k,y0:-k,px:2,py:2,nx:n,ny:n,z:[]};for(let j=0;j<n;j++)for(let i=0;i<n;i++)g.z.push(z(-k+2*i,-k+2*j));return R.sol({grilles:[g]})};
const carre=(x,y,l,h)=>[[x,y],[x+l,y],[x+l,y+h],[x,y+h]];
let id=1;const obj=(kind,pts,plus)=>({id:id++,kind,pts,n:2,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,nom:'',...plus});
const sur=(sol,objs,plus)=>{const S={parc:[],mes:[],objs,relief:true,...plus};return{S,...R.creer({dessin:()=>S,autour:()=>sol})}};

test('Le terrain et le bâtiment de référence : les chiffres du road book',()=>{
 const sol=R.sol(X.relief),p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));const t=p.terrains();assert.equal(t.length,1);assert.equal(Math.round(aire(t[0].pts)),1831);assert.equal(p.contenance(t[0]).total,1807);
 const objs=[...t,...X.projet()],r=sur(sol,objs),s=r.terrain(t[0].pts),b=objs.find(o=>o.kind==='bat');
 pres(s.haut,21.67,.01);pres(s.bas,17.24,.01);pres(s.pente,8.9,.05);assert.equal(s.descend,'sud-ouest');
 const lire=()=>r.batiment(b),verifier=(alt,haut,bas,deblai,remblai)=>{const x=lire();pres(x.rdc,alt,.001);pres(x.depuisHaut,haut,.01);pres(x.depuisBas,bas,.01);pres(x.deblai,deblai,Math.max(.5,deblai/100));pres(x.remblai,remblai,Math.max(.5,remblai/100));pres(C.plancher(b),1637.1,.05)};
 verifier(21.65,8.64,12.41,998,39);assert.equal(lire().ajoute,true);pres(lire().dessous.long,21.5,.05);
 b.sansRdj=true;verifier(21.65,8.64,12.41,0,927);assert.equal(lire().ajoute,false);assert.equal(lire().possible,true);assert.equal(r.noms(b),null);delete b.sansRdj;
 b.alt=R.rond(lire().bas);verifier(17.85,4.84,8.61,1633,0);assert.equal(lire().lui,true);pres(lire().premier.long,13,.05);assert.deepEqual(r.noms(b),['RDJ','RDC']);assert.equal(r.nomNiveau(b,0),'RDJ');assert.equal(r.nomNiveau(b,1),'RDC');assert.equal(r.nomNiveau(b,2),'Attique');assert.equal(r.nomNiveau({...b,n:3},2),'R+1');
});
test('Le parking et la voie de référence : terre, talus, mur et rampe',()=>{
 const sol=R.sol(X.relief),p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));const objs=[...p.terrains(),...X.projet()],r=sur(sol,objs),k=objs.find(o=>o.kind==='parking'),v=objs.find(o=>o.kind==='voirie');assert.equal(C.places(k).n,12);
 let g=r.ouvrage(k);pres(r.altParking(k),19.5,.001);pres(g.remblai,46,.5);pres(g.talus,7,.5);pres(g.deblai,42,.5);pres(g.murLong,19.7,.05);pres(g.murHaut,.95,.01);pres(r.raccord(v).pente,14.6,.05);
 k.alt=r.niveau(k).haut;g=r.ouvrage(k);pres(k.alt,20.45,.001);pres(g.remblai,286,2.9);pres(g.talus,51.53,.52); // 51,53 dans la référence ; ici, les 0,3 m³ communs avec la voie ne sont comptés qu'une fois
 pres(g.deblai,0,.5);assert.equal(g.murLong,0);pres(r.raccord(v).pente,22.3,.05);assert.ok(r.raccord(v).pente>R.RAIDE);
});
test('Terrain incliné régulier : pente, hauteurs et m³ sont ceux du calcul à la main',()=>{
 // 10 % vers le nord : le sol monte de 1 m tous les 10 m.
 const sol=pente((x,y)=>30+y/10),t=obj('terrain',carre(-40,-40,80,80)),b=obj('bat',carre(-10,-10,20,20)),r=sur(sol,[t,b]),s=r.terrain(t.pts),x=r.batiment(b);
 pres(s.pente,10,.001);assert.equal(s.descend,'sud');pres(s.haut,34,1e-6);pres(s.bas,26,1e-6);pres(s.reelle,6400*Math.sqrt(1.01),.5);
 pres(x.rdc,31,1e-9);pres(x.haut,31,1e-6);pres(x.bas,29,1e-6);pres(x.depuisHaut,5.8,1e-6);pres(x.depuisBas,7.8,1e-6);pres(x.milieu,30,1e-6);
 // Pas de RDJ : 2 m de vide au plus. Le vide est un prisme de 20 × 20 m, de 0 à 2 m de haut.
 assert.equal(x.ajoute,false);pres(x.remblai,400,.01);pres(x.deblai,0,.01);
 b.alt=30;pres(r.batiment(b).deblai,100,1);pres(r.batiment(b).remblai,100,1);
 // Un parking au milieu : 100 m³ de chaque côté, sans le talus.
 const k=obj('parking',carre(-10,-10,20,20),{mur:true}),q=sur(sol,[t,k]),g=q.ouvrage(k);pres(q.altParking(k),30,1e-9);pres(g.remblai,100,1);pres(g.deblai,100,1);assert.equal(g.talus,0);pres(g.haut,1,.01);pres(g.creux,1,.01);
});
test('Le talus : 3 m de large pour 2 m de haut, avec le même volume qu’à la main',()=>{
 // Sol plat à 10 m, parking posé 2 m plus haut : 4 côtés de 20 m, et un quart de cône à chaque coin.
 const sol=pente(()=>10),t=obj('terrain',carre(-40,-40,80,80)),k=obj('parking',carre(-10,-10,20,20),{alt:12}),r=sur(sol,[t,k]),g=r.ouvrage(k);
 const talus=4*20*(3*2/2)+Math.PI*9*2/3;pres(g.talus,talus,talus/100);pres(g.remblai,800+talus,8);pres(g.large,3,.11);assert.equal(g.murLong,0);assert.equal(g.deblai,0);
 pres(r.fini([0,0]),12,1e-9);pres(r.fini([0,-11.5]),11,1e-6);assert.equal(r.fini([0,-14]),null);
});
test('Terrain parfaitement plat : mêmes hauteurs qu’en « Terrain plat », ni RDJ ni terre',()=>{
 const sol=pente(()=>25),t=obj('terrain',carre(-40,-40,80,80));
 for(const plus of [{},{toit:'attique'},{toit:'pente'},{n:5}]){const b=obj('bat',carre(-10,-6,24,12),plus),k=obj('parking',carre(-30,-30,16,15)),v=obj('voirie',carre(-14,-30,5,30)),r=sur(sol,[t,b,k,v]),x=r.batiment(b);
  pres(x.depuisHaut,C.hautTout(b),1e-9);pres(x.depuisBas,C.hautTout(b),1e-9);assert.deepEqual([x.ajoute,x.possible,x.lui,x.sousSol],[false,false,false,false]);assert.equal(r.noms(b),null);
  const s=r.total();pres(s.deblai+s.remblai,0,1e-6);pres(r.pied(b),0,1e-9);pres(r.pied(k),0,1e-9);assert.equal(r.fini([-20,-20]),25);assert.equal(r.raccord(v).pente<1e-6,true)}
});
test('Le RDJ, juste sous et juste au-dessus de la règle : barre, L, U et forme libre',()=>{
 const formes={barre:carre(-10,-6,20,12),L:[[-10,-6],[10,-6],[10,0],[-2,0],[-2,6],[-10,6]],U:[[-12,-8],[-6,-8],[-6,2],[6,2],[6,-8],[12,-8],[12,8],[-12,8]],libre:[[-9,-7],[8,-6],[11,3],[2,8],[-10,5]]};
 for(const [nom,p] of Object.entries(formes))for(const w of [0,.6]){
  // Une marche régulière : le sol monte vers le nord, assez pour enterrer le niveau d'un côté.
  const pts=p.map(a=>tour(a,w)),sol=pente((x,y)=>30+y*.28),b=obj('bat',pts),r=sur(sol,[obj('terrain',carre(-50,-50,100,100)),b]),long=r.batiment(b).dessous.long;assert.ok(long>1,nom+' '+long);
  r.S.rdj={long:Math.max(1,long-.2)};assert.equal(r.batiment(b).ajoute,true,nom+' au-dessus');assert.ok(r.rdj(b));
  r.S.rdj={long:long+.2};assert.equal(r.batiment(b).ajoute,false,nom+' en dessous');assert.equal(r.rdj(b),null);
  r.S.rdj={long:1,h:4};assert.equal(r.batiment(b).ajoute,false,'trop haut pour ce niveau');
  delete r.S.rdj;b.sansRdj=true;assert.equal(r.batiment(b).ajoute,false);
 }
 // Dégagé partout : ce n'est pas un RDJ, il n'est enterré nulle part.
 const b=obj('bat',carre(-10,-6,20,12),{alt:40}),r=sur(pente(()=>30),[b]);assert.equal(r.batiment(b).possible,false);
 // Un volume posé en hauteur ne touche pas le sol.
 const h=obj('bat',carre(-10,-6,20,12),{z0:3}),q=sur(pente((x,y)=>30+y*.28),[h]),x=q.batiment(h);assert.equal(x.ajoute,false);assert.equal(x.deblai+x.remblai,0);
});
test('Avec des sous-sols, le fond et la terre descendent d’autant, sous le RDJ',()=>{
 const sol=pente((x,y)=>30+y*.28),b=obj('bat',carre(-10,-6,20,12)),r=sur(sol,[b]),x=r.batiment(b);assert.equal(x.ajoute,true);
 for(const n of [1,2,3]){b.sous=n;b.hs=2.6;const y=r.batiment(b);pres(y.plancher,x.plancher,1e-9);pres(y.fond,x.plancher-2.6*n,1e-9);assert.equal(y.ajoute,true);const vide=x.remblai-x.deblai;pres(y.deblai-y.remblai,240*2.6*n-vide,.5)}
});
test('Un parking est plat dans tous les sens ; son talus reste sur le terrain et hors des bâtiments',()=>{
 const sol=pente((x,y)=>30+y*.12+x*.05),t=obj('terrain',carre(-30,-30,60,60)),b=obj('bat',carre(12,-8,10,20));
 for(let k=0;k<12;k++){
  const p=obj('parking',carre(-8,-7.5,16.5,15).map(a=>tour(a,k*Math.PI/12,[0,0])),k%3===2?{alt:31}:{}),r=sur(sol,[t,b,p]),g=r.ouvrage(p),z=r.altParking(p);
  for(const q of [...p.pts,[0,0],[3,2]])assert.equal(g.z(q),z);
  for(const y of g.rayons){assert.ok(y.d<.05||dans([y.pied[0]*.999,y.pied[1]*.999],t.pts),'sort du terrain');assert.ok(!dans(y.pied,b.pts.map(a=>tour(a,0))),'entre dans le bâtiment')}
 }
});
test('Contre une limite, un mur est annoncé ; deux parkings voisins ne comptent pas la terre deux fois',()=>{
 const sol=pente(()=>10),t=obj('terrain',carre(-30,-10,60,40)),k=obj('parking',carre(-8,-9,16,15),{alt:12}),g=sur(sol,[t,k]).ouvrage(k);
 pres(g.murLong,16,.6);pres(g.murHaut,2-1/1.5,.08); // 1 m de talus possible jusqu'à la limite
 // Deux parkings à 2 m l'un de l'autre, 2 m au-dessus du sol : la terre entre eux est celle du plus haut talus.
 const large=obj('terrain',carre(-60,-40,120,80)),a=obj('parking',carre(-21,-7.5,20,15),{alt:12}),b=obj('parking',carre(1,-7.5,20,15),{alt:12}),r=sur(sol,[large,a,b]),seul=sur(sol,[large,a]).ouvrage(a).talus,deux=r.ouvrage(a).talus+r.ouvrage(b).talus;
 let attendu=0;const e=.1;for(let x=-26;x<26;x+=e)for(let y=-12.5;y<12.5;y+=e){const q=[x+e/2,y+e/2];if(dans(q,a.pts)||dans(q,b.pts))continue;const h=Math.max(...[a,b].map(o=>2-R.bord(o.pts,q).d/1.5));if(h>0)attendu+=h*e*e}
 pres(deux,attendu,attendu/100);assert.ok(deux<2*seul-20);
 // Deux parkings qui se recouvrent : la partie commune n'est comptée qu'une fois.
 const c=obj('parking',carre(-11,-7.5,20,15),{alt:12,mur:true}),d={...a,mur:true},s=sur(sol,[large,d,c]).total();pres(s.remblai,2*15*30,5);
});
test('De « Terrain plat » à « Relief » et retour : ni surface ni réglage ne change',()=>{
 const p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.objs.push(...X.projet());delete p.etat.S.relief;p.valider();const plat=JSON.stringify(p.etat.S),t=p.bilan();
 assert.equal(p.relief.actif(),false);p.poserRelief(p.etat.S.site,X.relief);assert.equal(p.relief.actif(),false);assert.equal(p.relief.pied(p.bats()[0]),0);
 p.montrerRelief(true);assert.equal(p.relief.actif(),true);assert.deepEqual({...p.bilan(),rdjLibre:0},t);assert.ok(p.bilan().rdjLibre>600,'le RDJ est annoncé, hors total');pres(p.relief.pied(p.bats()[0]),1.65,1e-9);
 p.montrerRelief(false);assert.equal(JSON.stringify(p.etat.S),plat);p.annuler();assert.equal(p.relief.actif(),true);p.annuler();assert.equal(JSON.stringify(p.etat.S),plat);
});
