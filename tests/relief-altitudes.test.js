'use strict';
/* Road book 8, étape 1 : les altitudes de l'IGN, côté serveur, puis leur passage dans la maquette. */
const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../maquette-3d-relief'),ign=require('../maquette-3d-batiments'),R=require('../public/maquette-3d/relief'),T=require('../public/maquette-3d/terrain-reel');
const LAT=47.2,Y=1/111195,X=Y/Math.cos(LAT*Math.PI/180),boite=(l,h=l,lon=-1.6)=>[lon-l/2*X,LAT-h/2*Y,lon+l/2*X,LAT+h/2*Y];
/* Un faux service de l'IGN : z(lon, lat) donne l'altitude ; la date de chaque demande est gardée. */
function service(z=()=>12.34,avant=()=>null){
 const dates=[],lots=[];
 return{dates,lots,async fetcher(u,o){dates.push(Date.now());const d=JSON.parse(o.body),lon=d.lon.split('|').map(Number),lat=d.lat.split('|').map(Number);lots.push(lon.length);assert.equal(o.method,'POST');assert.equal(d.resource,'ign_rge_alti_wld');assert.equal(new URL(u).hostname,'data.geopf.fr');
  return avant(dates.length)||new Response(JSON.stringify({elevations:lon.map((x,i)=>z(x,lat[i]))}))}};
}
test('Une emprise invalide ou trop grande est refusée, sans rien demander à l’IGN',async()=>{
 for(const x of ['','-1.6,47.2,-1.59','a,b,c,d','-1.6,47.3,-1.6,47.2','2.3,48.8,2.4,48.9','-1.7,47.1,-1.5,47.3'])assert.throws(()=>A.lire(x),{status:422},x);
 const s=service();await assert.rejects(A.relief(boite(200),boite(50,50,-1.7),s),{status:422});assert.equal(s.dates.length,0);
});
test('Deux trames : tous les points de l’IGN sur le terrain et 20 m autour, puis 10 m au plus, sans dépasser 10 000 points',()=>{
 const metres=g=>[g.dx/X,g.dy/Y];
 for(const cote of [20,60,200,400,900,2800]){
  const terrain=boite(cote),emprise=boite(cote+90),{fine,large,ecart,espace}=A.trames(emprise,terrain),n=g=>g.nx*g.ny;assert.ok(n(fine)+n(large)<=A.MAX,cote+' m');
  for(const [g,b] of [[fine,boite(cote+40)],[large,emprise]]){const fin=1e-9;assert.ok(g.ouest<=b[0]+fin&&g.sud<=b[1]+fin&&g.ouest+(g.nx-1)*g.dx>=b[2]-fin&&g.sud+(g.ny-1)*g.dy>=b[3]-fin,'couvre tout')}
  // Chaque point tombe au milieu d'un vrai point de l'IGN, et la trame large reprend des points de la trame fine.
  for(const g of [fine,large])for(const [a,o] of [[g.ouest,180],[-g.sud,90]]){const k=(a+o)/A.TRAME-.5;assert.ok(Math.abs(k-Math.round(k))<1e-3)}
  assert.ok(Math.abs((large.ouest-fine.ouest)/fine.dx-Math.round((large.ouest-fine.ouest)/fine.dx))<1e-3);
  assert.equal(espace,cote>=400);if(cote<400){assert.ok(Math.max(...metres(fine))<5&&Math.max(...metres(large))<10);assert.equal(ecart,4.8)}else assert.ok(ecart>9);
 }
});
test('Jamais plus de 4 demandes par seconde, 1 000 points au plus, et une même trame n’est demandée qu’une fois',async()=>{
 A.oublier();const s=service((x,y)=>Math.round((x+2)*1000)/100),grand=[boite(450),boite(330)];
 const [a,b]=await Promise.all([A.relief(...grand,s),A.relief(...grand,s)]);assert.deepEqual(a,b);
 const points=a.fine.z.length+a.large.z.length;assert.equal(s.lots.reduce((x,y)=>x+y,0),points);assert.ok(s.lots.every(n=>n<=1000)&&s.lots.length>=6);
 for(const d of s.dates)assert.ok(s.dates.filter(e=>e>=d&&e<d+1000).length<=4,'4 par seconde au plus');
 const avant=s.dates.length;await A.relief(...grand,s);assert.equal(s.dates.length,avant,'gardé en mémoire');
 // Les altitudes sont rangées ligne par ligne, du sud-ouest vers l'est puis vers le nord.
 assert.ok(a.fine.z[1]>=a.fine.z[0]&&a.fine.z[a.fine.nx]===a.fine.z[0]);
});
test('Un refus : un nouvel essai, puis un échec clair ; une réponse incomplète n’est jamais complétée',async()=>{
 const pts=[[-1.6,47.2],[-1.61,47.2]],o={pause:5};
 const une=service(undefined,n=>n===1?new Response('',{status:429}):null);assert.deepEqual(await A.altitudes(pts,{...une,...o}),[12.34,12.34]);assert.equal(une.dates.length,2);
 const jamais=service(undefined,()=>new Response('',{status:503}));await assert.rejects(A.altitudes(pts,{...jamais,...o}));assert.equal(jamais.dates.length,2);
 for(const corps of ['{}','{"elevations":[12.3]}','{"elevations":[12.3,null]}','<html>'])await assert.rejects(A.altitudes(pts,{...service(undefined,()=>new Response(corps)),...o}),corps);
 A.oublier();const panne=service(undefined,()=>new Response('',{status:500}));await assert.rejects(A.relief(boite(120),boite(30),{...panne,...o}));const ok=service();await A.relief(boite(120),boite(30),{...ok,...o});assert.ok(ok.dates.length>0,'un échec n’est pas gardé');
});
test('−99999 : l’altitude est absente, et rien ne la remplace',async()=>{
 A.oublier();const s=service((x)=>x<-1.6?-99999:7.5),d=await A.relief(boite(120),boite(30),s);assert.ok(d.fine.z.includes(null)&&d.fine.z.includes(7.5));assert.ok(!d.fine.z.some(v=>v<0));
 const sol=R.sol(R.preparer(d,T.repere([-1.6,LAT]),[-15,-15,15,15]));assert.equal(R.manque(sol,[[[4,-9],[12,-9],[12,9],[4,9]]]),false);assert.equal(R.manque(sol,[[[-12,-9],[12,-9],[12,9],[-12,9]]]),true);
});
test('BD TOPO : l’altitude de la gouttière est gardée, à part du plan',async()=>{
 const bati=(z,plus)=>({type:'Feature',properties:{hauteur:6,...plus},geometry:{type:'MultiPolygon',coordinates:[[[[-1.6,47.2],[-1.5999,47.2],[-1.5999,47.2001],[-1.6,47.2]].map(a=>z===undefined?a:[...a,z])]]}});
 const l=ign.extraire({features:[bati(28.7),bati(-1000),bati(undefined)]});assert.deepEqual(l.map(b=>b.toit),[28.7,null,null]);assert.ok(l.every(b=>b.geometry.coordinates.flat(3).length===8));
 const v=T.voisins({batiments:l},[-1.6,47.2]);assert.equal(v[0].toit,28.7);assert.ok(!('toit' in v[1])&&v[1].h===6);
});
test('Le sol passe par chaque altitude relevée, et les deux trames se rejoignent sans marche',async()=>{
 A.oublier();const c=[-1.6,LAT],plan=T.repere(c),relief=(x,y)=>20+8*Math.sin(x*4000)+5*Math.cos(y*5000),s=service((x,y)=>Math.round(relief(x,y)*100)/100);
 const d=await A.relief(boite(260),boite(60),s),r=R.preparer(d,plan,[-30,-30,30,30]),sol=R.sol(JSON.parse(JSON.stringify(r)));
 d.fine.z.forEach((z,k)=>{const p=plan([d.fine.ouest+k%d.fine.nx*d.fine.dx,d.fine.sud+Math.floor(k/d.fine.nx)*d.fine.dy]),[a,b,e,f]=sol.fin;if(p[0]<a+5||p[0]>e-5||p[1]<b+5||p[1]>f-5)return;assert.ok(Math.abs(sol.alt(p)-z)<.005,p+' '+sol.alt(p)+' '+z)});
 d.large.z.forEach((z,k)=>{const p=plan([d.large.ouest+k%d.large.nx*d.large.dx,d.large.sud+Math.floor(k/d.large.nx)*d.large.dy]),[a,b,e,f]=sol.fin;if(p[0]>=a&&p[0]<=e&&p[1]>=b&&p[1]<=f)return;assert.ok(Math.abs(sol.alt(p)-z)<.005)});
 // D'un bout à l'autre, aucun saut : pas plus de 12 cm tous les 10 cm sur ce relief déjà très raide.
 for(const y of [-20,3,41]){let v=null;for(let x=-125;x<=125;x+=.1){const z=sol.alt([x,y]);if(v!==null)assert.ok(Math.abs(z-v)<.12,x+' '+y);v=z}}
 assert.equal(sol.REF,Math.round(sol.alt([0,0])));
});
test('Les altitudes tiennent dans un caractère chacune, au centimètre près',()=>{
 const z=Array.from({length:3000},(_,i)=>i%17?Math.round((Math.sin(i)*140+140)*100)/100:null),s=R.serrer(z);assert.deepEqual(R.ouvrir(JSON.parse(JSON.stringify(s))),z);assert.equal(s.z.length,3000);
 assert.equal(R.sol(null),null);assert.equal(R.sol({grilles:[{x0:0,y0:0,px:2,py:2,nx:9,ny:9,b:0,z:'abc'}]}),null,'un enregistrement abîmé n’est pas lu');
});
test('Les rectangles demandés : le terrain, puis jusqu’au bout des bâtiments voisins affichés',()=>{
 const t=[[0,0],[40,0],[40,30],[0,30]];assert.deepEqual(R.cadres([t],[]),{terrain:[0,0,40,30],tout:[-45,-45,85,75]});
 assert.deepEqual(R.cadres([t],[{ps:[[[[60,0],[120,0],[120,20]]]]}]).tout,[-45,-45,123,75]);
});
