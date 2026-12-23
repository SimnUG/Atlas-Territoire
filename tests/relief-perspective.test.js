'use strict';
/* Road book 8, étape 6 : la perspective pose l'œil, le sol et les portes sur le même relief que la maquette. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',P=require(D+'projet'),K=require(D+'calculs'),L=require(D+'plans'),PT=require(D+'perspective-terrain'),{centre,add,dans,lg,sub}=require(D+'geometrie'),X=require('./exemples/relief-exemple');
const ouvrir=(plus={},relief=true)=>{const p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.objs.push(...X.projet());p.etat.nid=200;p.poserRelief(p.etat.S.site,X.relief);p.montrerRelief(relief);Object.assign(p.bats()[0],plus);p.etat.sel=p.bats()[0].id;p.valider();p.plans.brancher();return p};
const pres=(a,b,e)=>assert.ok(Math.abs(a-b)<=e,a+' au lieu de '+b),de=(p,k)=>p.etat.S.objs.find(o=>o.kind===k);

test('Sous les pieds : le vrai sol, le talus, puis le parking à plat ; 0 partout en terrain plat',()=>{
 const p=ouvrir();p.etat.sel=de(p,'parking').id;p.reglerPente('haut');const r=p.relief,t=PT.creer(p),k=de(p,'parking'),c=centre(k.pts),REF=r.REF();
 for(const u of [[0,0],[3,2],[-4,3]])assert.equal(t.hauteur(add(c,u)),r.altParking(k)-REF);
 const y=r.ouvrage(k).rayons.filter(y=>y.d>2)[0],q=add(y.a,y.w,y.d/2);pres(t.hauteur(q),y.h-y.d/3-REF,.05);assert.ok(t.hauteur(q)>r.hauteur(q)+.2);
 for(const q of [X.lieu([5,-3]),X.lieu([20,60]),X.lieu([2,42])])pres(t.hauteur(q),r.alt(q)-REF,1e-9);
 const plat=PT.creer(ouvrir({},false));for(const q of [c,[0,0],[30,-20]])assert.equal(plat.hauteur(q),0);
});
test('En marchant, l’œil suit la pente sans à-coup, et la place de l’œil gardée ne contient pas d’altitude',()=>{
 const p=ouvrir(),t=PT.creer(p),haut=X.lieu([42,-4]),bas=X.lieu([42,45]),cap=Math.atan2(bas[1]-haut[1],bas[0]-haut[0]);let q=haut,z=t.hauteur(q),vus=0;const depart=z;
 for(let i=0;i<200&&lg(sub(q,haut))<46;i++){const n=t.avancer(q,cap,.3),h=t.hauteur(n);if(n===q)break;assert.ok(Math.abs(h-z)<.15,'marche de '+(h-z));q=n;z=h;vus++}
 assert.ok(vus>120);assert.ok(z<depart-2,'le sol a baissé de '+(depart-z));
 const code=fs.readFileSync('public/maquette-3d/rendu-reel.js','utf8'),page=fs.readFileSync('public/maquette-3d/perspective.js','utf8');
 assert.match(code,/cam\.position\.copy\(V\(v\.p\[0\],v\.p\[1\],v\.z\+sousLesPieds\(v\.p\)\)\)/);assert.match(page,/const lireVue=\(\)=>\(\{p:v\.p\.slice\(\),z:v\.z,/,'la hauteur gardée est celle des yeux au-dessus du sol');
});
test('Le vrai sol s’arrête au bord d’un parking et de la voie qui le touche ; ailleurs, les surfaces sont celles du terrain plat',()=>{
 const p=ouvrir(),t=PT.creer(p),plat=PT.creer(ouvrir({},false)),dedans=(l,q)=>l.some(([c,...h])=>dans(q,c)&&!h.some(x=>dans(q,x))),surface=l=>l.reduce((s,q)=>s+q.reduce((a,c,i)=>a+(i?-1:1)*Math.abs(require(D+'geometrie').aire(c)),0),0);
 assert.equal(t.zones.creux.length,2);assert.deepEqual(plat.zones.creux,[]);
 for(const o of [de(p,'parking'),de(p,'voirie')])for(const k of ['rue','trottoir','pelouse','autres','bordure','verts'])assert.ok(!dedans(t.zones[k],centre(o.pts)),k);
 for(const k of ['rue','trottoir','autres','verts'])pres(surface(t.zones[k]),surface(plat.zones[k]),.5);assert.deepEqual(t.zones.ter,plat.zones.ter);assert.equal(t.ville,plat.ville);
});
test('Portes et balcons du RDJ : à leur hauteur, avec un chemin seulement là où le sol est devant',()=>{
 const p=ouvrir(),o=p.bats()[0],q=p.plans.active.plans.get(o.id),avant=p.plans.photo(q),murs=require(D+'plan-calculs').facades(q.contours[0]),r=p.relief,b=r.batiment(o);
 // La façade la plus dégagée du RDJ, et la plus enterrée.
 const note=murs.map((m,i)=>{const l=lg(sub(m.b,m.a));return{m,l,e:[.1,.3,.5].map(k=>r.enterree(o,K.RDJ,i,l*k,1,0))}}),libre=note.find(x=>!x.e.includes(true)),cache=note.find(x=>!x.e.includes(false));assert.ok(libre&&cache);
 q.rdj.murs.push({id:'m1',type:'mur',a:[20,17.65],b:[20,29.85]});for(const [k,x] of [libre,cache].entries())q.rdj.ouvertures.push({id:'p'+k,type:'porte',mur:x.m.id,d:x.l*.3,l:.95,cote:1,charn:0});q.rdj.balcons.push({id:'b',mur:libre.m.id,d:libre.l*.3,l:3,p:1.5,log:null});p.plans.noter(q,avant,o);
 const f=PT.facades(p),pose=r.pied(o);assert.equal(f.portes.length,1,'la porte derrière la terre n’a pas de chemin');pres(r.surface(add(f.portes[0].p,f.portes[0].n,.5)),pose-b.hj,1.2);
 assert.equal(f.pots.length,1);pres(f.pots[0].z,pose-b.hj+.05,1e-9);
 p.montrerRelief(false);const g=PT.facades(p);assert.equal(g.portes.length+g.pots.length,0,'en terrain plat, le RDJ est mis de côté');
});
test('L’image reçoit les mêmes façades que la maquette, relief compris, et se refait quand le relief change',()=>{
 const code=fs.readFileSync('public/maquette-3d/rendu-reel.js','utf8'),page=fs.readFileSync('public/maquette-3d/perspective.js','utf8'),peau=fs.readFileSync('public/maquette-3d/peau.js','utf8');
 assert.match(code,/F\.construire\(o,planDe\(o\),P\.lire,s,trianguler,M\.auPied\(o\)\)/);assert.match(peau,/M\.auPied=auPied;/);assert.match(page,/Z\.actif\(\)&&\[Z\.sol\(\)\.REF,Z\.sol\(\)\.cadre,E\.S\.rdj,E\.S\.places\]/);
 for(const f of ['bords','draper','dallage','horizon','lointain','mur','cadre'])assert.match(fs.readFileSync('public/maquette-3d/relief-scene.js','utf8'),new RegExp('M\\.reliefScene=\\{[^}]*\\b'+f+'\\b'));
});
