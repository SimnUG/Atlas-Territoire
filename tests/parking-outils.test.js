'use strict';
/* Les outils du parking : poser, aligner, modeler, prévenir. Sans écran. */
const test=require('node:test'),assert=require('node:assert/strict');
const {G,K,C,L,S,exemple,bat,FORMES,tourner}=require('./exemples/parking-outils'),{avis,pmrDemandees}=require('../public/maquette-3d/parking-avis');
const {add,sub,lg,tour}=G,contour=[[0,0],[30,0],[30,16],[0,16]],P0={l:2.75,L:5},pres=(a,b,t,e=1e-6)=>assert.ok(Math.abs(a-b)<e,(t||'')+' : '+a+' au lieu de '+b);
const niveau=(plus={})=>({...S.parking(),pieces:[{id:'p',p:[15,8],nom:'Parking',log:null}],...plus}),lireN=(x,c=contour)=>C.lire(x,c),num=l=>l.map((e,i)=>({...e,id:'a'+i}));

test('Place : près d’un mur, le dos au mur ; à côté d’une place, contre elle et dans le même sens',()=>{
 const x=niveau(),lu=lireN(x),a=S.poserPlace([10,2],P0,x,lu);pres(a.p[1],.3+2.5,'dos au mur');pres(a.p[0],10);pres(a.rot,0);
 const h=S.poserPlace([10,14.5],P0,x,lu);pres(h.p[1],16-.3-2.5);pres(h.rot,180);const g=S.poserPlace([1,8],P0,x,lu);pres(g.p[0],.3+2.5);pres(g.rot,270);
 x.places.push({...a,id:'a'});const b=S.poserPlace([12.4,3],P0,x,lu);pres(b.p[0],12.75);pres(b.p[1],a.p[1]);const c=S.poserPlace([8,2],P0,x,lu);pres(c.p[0],7.25);
 const pmr=S.poserPlace([12.6,2.5],{l:3.3,L:5.5,pmr:true},x,lu);assert.equal(pmr.pmr,true);pres(pmr.p[0],10+2.75/2+3.3/2);pres(pmr.p[1]-pmr.L/2,.3,'dos aligné');
 // Dans l'angle, la place touche les deux murs.
 const coin=S.poserPlace([1.9,1.2],P0,niveau(),lu);pres(coin.p[0],.3+2.75/2);pres(coin.p[1],2.8);
 for(const e of [a,h,g,coin]){const y=niveau({places:[{...e,id:'z'}]});assert.equal(S.controler(y,contour,lu,[]).get('z').ok,true)}
});
test('Une place posée dans un bâtiment tourné suit ses murs',()=>{
 for(const w of [.3,1.2,-2]){const c=tourner(contour,w),x=niveau({pieces:[]}),lu=lireN(x,c),q=add(tour([10,2],w),[31.7,-12.3]),e=S.poserPlace(q,P0,x,lu);
  pres(((e.rot-w*180/Math.PI)%360+360)%360%360,0,'sens',1e-4);assert.equal(S.controler(niveau({places:[{...e,id:'z'}]}),c,lu,[]).get('z').ok,true)}
});
test('Aimant : contre un mur, contre une voisine, dans l’alignement ; rien au-delà de sa portée',()=>{
 const x=niveau({places:[{id:'a',p:[10,5],rot:0,...P0}],poteaux:[{id:'t',p:[20,8],rot:0,l:.3,L:.3}]}),lu=lireN(x),f=S.formes(x,lu);
 const m=S.aimanter({p:[12.9,5.2],rot:0,...P0},f,.3);pres(m.p[0],12.75);pres(m.p[1],5);assert.equal(m.guides.length,2);
 const loin=S.aimanter({p:[15,9],rot:0,...P0},f,.3);assert.deepEqual(loin.p,[15,9]);assert.equal(loin.guides.length,0);
 const file=S.aimanter({p:[20.1,12],rot:0,l:.3,L:.3},f,.2);pres(file.p[0],20,'poteaux en file');
 assert.ok(!S.formes(x,lu,[],new Set(['a'])).some(z=>z.e?.id==='a'),'l’élément déplacé ne s’aimante pas à lui-même');
 const e=S.pencher([{id:'a',p:[10,5],rot:0,...P0},{id:'b',p:[12.75,5],rot:0,...P0}],45),y=niveau({places:[e[0]]}),z=S.aimanter({...e[1],p:add(e[1].p,[.2,-.1])},S.formes(y,lu),.4);pres(lg(sub(z.p,e[1].p)),0,'en épi, contre la voisine');
});
test('Rangée : le long du mur, du bon côté, sans les places gênées ; sinon du côté où il y a le plus de place',()=>{
 const x=niveau(),lu=lireN(x),r=S.tracerRangee([.4,.6],[29.6,.9],x,contour,lu);assert.equal(r.places.length,10);for(const e of r.places){pres(e.p[1],2.8);pres(e.rot,0)}pres(r.places[0].p[0],.3+2.75/2,'depuis l’angle');
 const inverse=S.tracerRangee([29.6,15.7],[.4,15.6],x,contour,lu);assert.equal(inverse.places.length,10);pres(inverse.places[0].p[1],16-2.8);
 const y=niveau({poteaux:[{id:'t',p:[10,2],rot:0,l:.3,L:.3}]}),s=S.tracerRangee([.4,.6],[29.6,.6],y,contour,lireN(y));assert.equal(s.places.length,9,'un poteau : une place de moins');
 const milieu=S.tracerRangee([3,12],[20,12.2],x,contour,lu);assert.ok(milieu.places.length===6&&milieu.places.every(e=>e.p[1]<12),'au milieu, du côté le plus libre');
 assert.equal(S.tracerRangee([3,3],[3.2,3],x,contour,lu).places.length,0);
 const q=S.controler(niveau({places:num([...r.places,...inverse.places])}),contour,lu,[]);assert.ok([...q.values()].every(v=>v.ok&&!v.sansAllee));
});
test('Rangées retrouvées, mises en épi puis redressées ; dimensions appliquées sans chevauchement',()=>{
 const l=num([...S.rangee([.3,.3],[14.1,.3],1),...S.rangee([.3,15.7],[14.1,15.7],-1)]);assert.deepEqual(S.rangees(l).map(g=>g.length).sort(),[5,5]);
 const ep=S.pencher(l.slice(0,5),45);assert.equal(S.rangees(ep).length,1);
 for(const dim of [{large:2.5,long:5.5},{large:3,long:6}])for(const places of [l,ep]){
  const r=S.redimensionner(places,dim);assert.equal(r.length,places.length);assert.deepEqual(new Set(r.map(e=>e.id)),new Set(places.map(e=>e.id)));for(const e of r){assert.equal(e.l,dim.large);assert.equal(e.L,dim.long)}
  r.forEach((a,i)=>r.slice(0,i).forEach(b=>assert.equal(S.touche(S.coins(a),S.coins(b)),false)));assert.ok(r.flatMap(S.coins).every(q=>q[1]>.299&&q[1]<15.701),'le dos reste au mur');
  const back=S.redimensionner(r,K.PLACE);for(const e of back){const o=places.find(z=>z.id===e.id);assert.ok(lg(sub(e.p,o.p))<1e-6,'retour exact')}
 }
 const p=S.redimensionner([{id:'x',p:[5,2.65],rot:0,l:3.3,L:5,pmr:true},{id:'y',p:[8.025,2.65],rot:0,...P0}],{large:2.5,long:4.5});assert.deepEqual(p.map(e=>[e.l,e.L]),[[3.3,5],[2.5,4.5]],'une place PMR garde 3,30 m et au moins 5 m');
});
test('Changer une place dans une rangée : elle seule si elle tient, sinon la rangée se décale ; jamais de chevauchement en épi',()=>{
 const f=num(S.rangee([.3,.3],[29.7,.3],1)),x=niveau({places:f}),lu=lireN(x),bonnes=l=>{const m=new Map(l.map(e=>[e.id,e]));return[...S.controler({...x,places:x.places.map(e=>m.get(e.id)||e)},contour,lu,[]).values()].filter(e=>e.ok).length};
 assert.equal(f.length,10);const large=S.changerPlace(f[4],e=>({...e,l:3.3,pmr:true}),x,contour,lu);assert.equal(bonnes(large),10,'il reste 1,90 m au bout');assert.equal(large.find(e=>e.id==='a4').l,3.3);
 assert.equal(S.changerPlace(f[9],e=>({...e,l:3.3}),x,contour,lu).length,1,'la dernière s’élargit seule');assert.equal(S.changerPlace(f[4],e=>({...e,l:2.5}),x,contour,lu).length,1);
 for(const epi of [30,45,60,-45]){const l=S.pencher(large.concat(f.filter(e=>!large.some(q=>q.id===e.id))),epi);assert.equal(S.rangees(l).length,1,'une seule rangée à '+epi);l.forEach((a,i)=>l.slice(0,i).forEach(b=>assert.equal(S.touche(S.coins(a),S.coins(b)),false,'épi '+epi)))}
});
test('Dupliquer : la copie va là où tout tient',()=>{
 const f=num(S.rangee([.3,.3],[14.1,.3],1)),x=niveau({places:f}),lu=lireN(x),d=S.decalage(f,x,contour,lu);assert.ok([...S.controler({...x,places:[...f,...f.map(e=>({...e,id:e.id+'c',p:add(e.p,d)}))]},contour,lu,[]).values()].every(e=>e.ok));
 const un=S.decalage([f[4]],x,contour,lu);pres(un[0],2.75);pres(un[1],0);
});
test('Tourner à plusieurs : autour de leur milieu, sans se déformer',()=>{
 const l=num(S.rangee([3,3],[14,3],1)),r=S.tournerLot(l,90);pres(lg(sub(r[0].p,r[1].p)),2.75);assert.equal(r[0].rot,90);const m=q=>q.reduce((s,e)=>add(s,e.p,1/q.length),[0,0]);pres(lg(sub(m(l),m(r))),0);
 S.tournerLot(S.tournerLot(r,-45),-45).forEach((e,i)=>{pres(lg(sub(e.p,l[i].p)),0);pres(e.rot,l[i].rot)});
});
test('Rampe : posée dans le sens où elle tient dans le bâtiment',()=>{
 const x=niveau(),e=S.poserRampe([15,8],{l:3.5,L:18.7,pente:15},x,contour,lireN(x));assert.ok(S.coins(e).every(q=>G.dans(q,contour)));
 const c=[[0,0],[12,0],[12,30],[0,30]],y=niveau({pieces:[]}),f=S.poserRampe([6,15],{l:3.5,L:18.7,pente:15},y,c,lireN(y,c));assert.ok(S.coins(f).every(q=>G.dans(q,c)));
});

/* ---------- avis ---------- */
const projet=(sous=0)=>{const t=exemple();if(sous){t.A.sous=sous;t.P.brancher()}return t};
const lireAvis=(t,i,plus={})=>{const b=K.totaux(t.e.S.objs,.93,{info:o=>t.P.info(t.P.active,o)});return avis(t.plan(),i,t.A,{plans:t.P,allee:5,projet:{places:b.places,pmr:b.pmr},nom:j=>j?'R+'+j:'RDC',...plus})},a=(l,m)=>l.filter(x=>m.test(x.texte));

test('Avis : sous-sol sans rampe, RDC sans porte de parking, places PMR',()=>{
 assert.deepEqual([0,1,20,21,40,41,100].map(pmrDemandees),[0,1,1,2,2,3,5]);
 const t=projet(1);t.P.rdcParking(t.plan(),true,[]);assert.equal(a(lireAvis(t,-1),/Aucune rampe/).length,1);assert.equal(a(lireAvis(t,0),/porte de parking/).length,0);
 t.plan().ss[0].rampes.push({id:'r',p:[25,6],rot:90,l:3.5,pente:15});assert.equal(a(lireAvis(t,-1),/Aucune rampe/).length,0);assert.equal(a(lireAvis(t,-1,{dansTerrain:()=>false}),/Aucune rampe/).length,1,'une rampe hors du terrain ne mène nulle part');
 const n=t.plan().niv[0];n.ouvertures=n.ouvertures.filter(q=>q.type!=='parking');assert.equal(a(lireAvis(t,0),/n’a pas de porte de parking/).length,1);
 const b=a(lireAvis(t,0),/PMR/);assert.equal(b.length,1);assert.match(b[0].texte,/0 sur 10 places du projet. Il en faut au moins 1, soit 5 % \(arrêté du 24 décembre 2015, article 3\)/);
 t.plan().ss[0].places.push({id:'q',p:[5,20],rot:0,l:3.3,L:5,pmr:true});assert.equal(a(lireAvis(t,0),/PMR/).length,0);
});
test('Avis : rampe trop raide, place en rouge, place sans circulation, chacun avec ses éléments à montrer',()=>{
 const t=projet(1),s=t.plan().ss[0];s.rampes.push({id:'r',p:[25,3],rot:90,l:3.5,pente:18});assert.equal(a(lireAvis(t,-1),/pente/).length,0);s.rampes[0].pente=20;assert.deepEqual(a(lireAvis(t,-1),/plus de 18 %/)[0].l,[{k:'rampe',id:'r'}]);
 s.places=[{id:'x',p:[2,30],rot:0,l:2.75,L:5},{id:'y',p:[3,30],rot:0,l:2.75,L:5}];assert.deepEqual(a(lireAvis(t,-1),/pas comptées/)[0].l.map(e=>e.id),['x','y']);
 s.places=[{id:'x',p:[6,32.2],rot:0,l:2.75,L:5}];assert.equal(a(lireAvis(t,-1),/circulation/).length,0,'on peut y entrer par l’autre côté');
 s.places=[{id:'x',p:[2.8,32],rot:90,l:2.75,L:5},{id:'y',p:[7.8,32],rot:90,l:2.75,L:5}];assert.deepEqual(a(lireAvis(t,-1),/2 places n’ont pas 5 m de circulation devant/)[0].l.map(e=>e.id),['x','y']);
});
test('Avis : poteaux, escaliers et ascenseurs qui ne tombent pas l’un sur l’autre',()=>{
 const t=projet(2),[h,b]=t.plan().ss,T=(id,p)=>({id,p,rot:0,l:.3,L:.3});h.poteaux.push(T('a',[5,20]),T('b',[5,25]));assert.equal(a(lireAvis(t,-1),/poteau/).length,0,'le niveau voisin n’a pas de poteau');
 b.poteaux.push(T('c',[5,20.2]));assert.deepEqual(a(lireAvis(t,-1),/1 poteau ne tombe pas au même endroit/)[0].l,[{k:'poteau',id:'b'}]);
 assert.equal(a(lireAvis(t,-1),/escalier|ascenseur/).length,0);h.meubles.find(m=>m.type==='ascenseur').p[0]+=1;assert.equal(a(lireAvis(t,-1),/1 ascenseur ne tombe pas/).length,2,'au-dessus et en dessous');
});
test('Avis : une partie du parking où aucune voiture ne peut entrer',()=>{
 const t=projet(1),s=t.plan().ss[0];s.murs.push({id:'m9',type:'mur',a:[0,25],b:[12,25]});s.pieces=s.pieces.filter(p=>p.nom!=='Parking');S.nommer(s,t.plan().contours[0]);
 s.rampes.push({id:'r',p:[25,6],rot:90,l:3.5,pente:15});s.places=[{id:'x',p:[2,32.2],rot:180,l:2.75,L:5},{id:'y',p:[2.8,3],rot:270,l:2.75,L:5}];
 const l=a(lireAvis(t,-1),/pas d’entrée pour les voitures/);assert.equal(l.length,1);assert.deepEqual(l[0].l,[{k:'place',id:'x'}]);
});

test('Dimensions changées depuis le plan : « Annuler » les rend, dans l’ordre, avec le dessin',()=>{
 let d='{}';const {A,P:_}=exemple(),P=L.creer({batiments:()=>[A],reglage:{lire:()=>d,ecrire:t=>{d=t}}});P.brancher();const p=P.active.plans.get(A.id);
 assert.equal(P.changerReglage(p,()=>{}),false);assert.equal(p.hist.length,0,'rien n’a changé');P.changerReglage(p,()=>{d='{"large":2.5}'});
 const avant=P.photo(p);p.niv[0].murs.push({id:'z1',type:'mur',a:[0,5],b:[4,5]});P.noter(p,avant);P.changerReglage(p,()=>{d='{"large":2.5,"long":5.5}'});
 P.aller(p,'hist','futur');assert.equal(d,'{"large":2.5}');assert.equal(p.niv[0].murs.length,1);P.aller(p,'hist','futur');assert.equal(p.niv[0].murs.length,0);P.aller(p,'hist','futur');assert.equal(d,'{}');assert.equal(P.aller(p,'hist','futur'),false);
 for(let i=0;i<3;i++)P.aller(p,'futur','hist');assert.equal(d,'{"large":2.5,"long":5.5}');assert.equal(p.niv[0].murs.length,1);
});

test('Un bâtiment sans parking : ses chiffres ne relisent pas son plan, même quand il change de forme',()=>{
 const {A,P}=exemple();P.brancher();const p=P.active.plans.get(A.id),n0=p.niv[0];let lus=0;
 Object.defineProperty(p,'contours',{get(){lus++;return this.c},set(c){this.c=c},configurable:true});p.c=[A.pts];
 A.pts=A.pts.map(q=>[q[0]+1,q[1]]);assert.equal(P.info(P.active,A),null);assert.equal(lus,0);delete p.contours;assert.equal(p.niv[0],n0);
});
