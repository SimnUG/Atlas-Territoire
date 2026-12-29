'use strict';
/* Road book 11, étape 12 : tourner sans cran, et poser un étage dans l'alignement de ses voisins.
 * Les vrais gestes et le vrai dessin des cotes tournent dans une page imitée : vue de dessus, K pixels par mètre. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),H=require(D+'etages'),PR=require(D+'projet');
const L=6000,copie=x=>JSON.parse(JSON.stringify(x)),RECT=[[-20,-6],[20,-6],[20,6],[-20,6]];
function ecran(K=10,pts=RECT,o={}){
 const ici={},el=id=>ici[id]||={id,checked:id==='c_poi',hidden:false,innerHTML:'',textContent:'',addEventListener(){},querySelectorAll:()=>[]};
 const suites={},scene={getBoundingClientRect:()=>({left:0,top:0}),addEventListener:(t,f)=>(suites[t]||=[]).push(f),setPointerCapture(){},append(){}};
 class V3{set(x,y,z){return Object.assign(this,{x,y,z})}copy(v){return this.set(v.x,v.y,v.z)}project(){const {x,z}=this;return this.set(x*K*2/L,-z*K*2/L,0)}}
 const projet=PR.creer(),M={$:el,fr:(v,n=2)=>v.toFixed(n).replace('.',','),esc:s=>s,scene,A:{monde:true,larg:L,haut:L,sale:false},oeil:{mode:'3d',ortho:true,az:0,pol:.0001,d:100,c:[0,0]},
  V:(x,y,z=0)=>({x,y:z,z:-y}),vue:()=>null,projet,relief:projet.relief,auSol:q=>[(q[0]-L/2)/K,(L/2-q[1])/K],touche:()=>null,parcelleSous:()=>undefined,zoomer(){},decaler(){},maj(){},bandeau(){},boutonsVue(){},
  hautEtage:()=>9,contourEtage:()=>{const e=projet.etage();return e&&G.morceaux(projet.contourNiveau(e.o,e.i))[e.m]},tirerEtage:p=>{const e=projet.etage();return projet.tirerEtage(e.o,e.i,e.m,p)}};
 const ctx=vm.createContext({window:{Maquette3D:M,MaquetteGeometrie:G,MaquetteCalculs:C,MaquetteEtages:H,MaquetteProjet:PR,THREE:{Vector3:V3}},document:{getElementById:el,createElement:()=>({})},Math,Date,JSON,Object,Map});
 for(const f of ['cotes.js','gestes.js'])vm.runInContext(fs.readFileSync('public/maquette-3d/'+f,'utf8'),ctx,{filename:f});
 const E=projet.etat,b=projet.bats()[0];E.S.horsTerrain=true; // ces formes débordent du terrain d'exemple
 Object.assign(b,{pts:copie(pts),n:3,toit:'plat',...o});E.S.objs=E.S.objs.filter(x=>x.kind!=='bat'||x===b);E.sel=b.id;projet.valider();
 const envoyer=(t,q,cible)=>suites[t].forEach(f=>f({type:t,pointerId:1,pointerType:'mouse',button:0,timeStamp:0,clientX:q[0],clientY:q[1],target:cible||{closest:()=>null}}));
 const px=a=>[L/2+a[0]*K,L/2-a[1]*K],poignee=(h,i=0)=>{const c={dataset:{h,i:String(i)}};return{closest:s=>s==='[data-h]'?c:null}};
 /* Prendre une poignée en a et l'amener en z, par étapes. */
 const glisser=(h,i,a,z,fin=true)=>{envoyer('pointerdown',px(a),poignee(h,i));for(const t of [.4,.8,1])envoyer('pointermove',px([a[0]+(z[0]-a[0])*t,a[1]+(z[1]-a[1])*t]));M.dessiner();const vu=el('dessin').innerHTML+el('etiq').innerHTML;if(fin)envoyer('pointerup',px(z));return vu};
 return{M,E,projet,b,el,envoyer,px,poignee,glisser,contour:i=>projet.contourNiveau(projet.obj(b.id),i)};
}
const deg=Math.PI/180,tourner=(e,w,o=e.projet.choisi(),r=40)=>{const c=o.kind==='bat'?e.projet.pivot(o):G.centre(o.pts),a=G.add(c,[r,0]);return e.glisser('tourner',0,a,G.tour(a,w*deg,c))};

test('La rotation suit la souris, sans cran ni arrondi',()=>{
 for(const w of [.4,2.5,12.3,14,16,-7.7]){
  const e=ecran();const vu=tourner(e,w),o=e.projet.choisi();
  assert.ok(Math.abs(C.orientation(o)-w)<.05,w+' donne '+C.orientation(o));assert.match(vu,new RegExp('>'+w.toFixed(1).replace('.',',')+'°<'),'l’angle s’affiche');
  assert.equal(e.E.hist.length,2,'un seul « Annuler »');e.M.dessiner();assert.doesNotMatch(e.el('etiq').innerHTML,/°/,'l’angle disparaît au relâchement');
  o.pts.forEach((a,i)=>assert.ok(Math.abs(G.lg(G.sub(o.pts[(i+1)%4],a))-(i%2?12:40))<1e-9));e.projet.annuler();assert.deepEqual(e.projet.choisi().pts,RECT);
 }
});
test('Parking, voirie et espace vert tournent de la même façon ; un tour complet rend le contour',()=>{
 for(const kind of ['parking','voirie','vert']){const e=ecran(),o=e.E.S.objs.find(x=>x.kind===kind),w0=C.orientation(o);e.E.sel=o.id;tourner(e,3.3);assert.ok(Math.abs(C.orientation(o)-w0-3.3)<.05,kind)}
 const e=ecran(),c=e.projet.pivot(e.b),a=[c[0]+40,c[1]];e.envoyer('pointerdown',e.px(a),e.poignee('tourner'));
 for(let w=5;w<=360;w+=5)e.envoyer('pointermove',e.px(G.tour(a,w*deg,c)));e.envoyer('pointerup',e.px(a));
 e.b.pts.forEach((p,i)=>assert.ok(G.lg(G.sub(p,RECT[i]))<.001,p+' ≠ '+RECT[i]));
});
const etage=(e,i)=>{assert.ok(e.projet.choisirEtage(e.b,i))},est=c=>Math.max(...c.map(a=>a[0]));
test('Une façade à moins de 5 cm d’un étage voisin se pose exactement dans son alignement',()=>{
 // R+1 avancé de 2 m à l'est ; R+2 tiré vers lui.
 const pret=K=>{const e=ecran(K);assert.equal(e.projet.tirerEtage(e.b,1,0,G.pousser(RECT,1)(2)),null);e.projet.valider();etage(e,2);return e};
 let e=pret(100),vu=e.glisser('cote',1,[20,0],[21.96,0]);assert.equal(est(e.contour(2)),22);assert.match(vu,/class="aligne"/);assert.match(vu,/Aligné sur R\+1/);e.M.dessiner();assert.doesNotMatch(e.el('dessin').innerHTML,/class="aligne"/);
 e=pret(100);vu=e.glisser('cote',1,[20,0],[21.94,0]);assert.ok(Math.abs(est(e.contour(2))-21.94)<1e-9);assert.doesNotMatch(vu,/class="aligne"/);
 // De loin, un pixel vaut 25 cm : on trouve encore l'alignement.
 e=pret(4);e.glisser('cote',1,[20,0],[21.75,0]);assert.equal(est(e.contour(2)),22);e=pret(4);e.glisser('cote',1,[20,0],[21.25,0]);assert.ok(Math.abs(est(e.contour(2))-21.25)<1e-9);
 // Sur l'étage du dessus aussi.
 e=ecran(100);e.projet.tirerEtage(e.b,2,0,G.pousser(RECT,1)(-1.5));e.projet.valider();etage(e,1);vu=e.glisser('cote',1,[20,0],[18.53,0]);assert.equal(est(e.contour(1)),18.5);assert.match(vu,/Aligné sur R\+2/);
});
test('Entre deux étages différents, le plus proche gagne ; à égalité, celui du dessous',()=>{
 const v=[{i:0,c:RECT},{i:2,c:G.pousser(RECT,1)(.06)}],pres=(a,b)=>G.lg(G.sub(a,b))<.0499;
 assert.equal(H.alignerCote(RECT,1,.02,v,pres).i,0);assert.equal(H.alignerCote(RECT,1,.04,v,pres).i,2);assert.equal(H.alignerCote(RECT,1,.03,v,pres).i,0);
 assert.equal(H.alignerCote(RECT,1,.2,v,pres),null);
});
test('Seules des façades presque parallèles s’alignent',()=>{
 const pres=(a,b)=>G.lg(G.sub(a,b))<.0499,biais=w=>RECT.map(a=>G.tour(a,w*deg,[20,0]));
 const r=H.alignerCote(RECT,1,.03,[{i:0,c:biais(.5)}],pres);assert.ok(r);const [a,b]=r.sur,u=G.uni(G.sub(b,a));for(const q of [r.p[1],r.p[2]])assert.ok(Math.abs(G.cro(u,G.sub(q,a)))<1e-9,'exactement sur la façade');
 assert.equal(H.alignerCote(RECT,1,.03,[{i:0,c:biais(1.5)}],pres),null);
});
test('Un coin s’aligne sur un coin, ou dans le prolongement d’une façade',()=>{
 const e=ecran(100);etage(e,1);e.glisser('coin',1,[20,-6],[21.5,-5.97]);assert.deepEqual([...e.contour(1)[1]],[21.5,-6]);
 etage(e,1);const vu=e.glisser('coin',1,[21.5,-6],[20.03,-6.02]);assert.match(vu,/Aligné sur RDC/);assert.equal(e.projet.obj(e.b.id).propres,undefined,'remis partout dans l’alignement : un étage ordinaire');
});
test('Un étage remis dans l’alignement perd son contour propre, même avec des points en plus',()=>{
 const e=ecran(100);etage(e,1);let p=G.creerAngle(RECT,1,[20,0]);p=G.propre(G.pousser(p,1)(2));assert.equal(e.projet.tirerEtage(e.b,1,0,p),null);e.projet.valider();etage(e,1);
 const k=e.contour(1).findIndex((a,i,c)=>a[0]===22&&c[(i+1)%c.length][0]===22);e.glisser('cote',k,[22,-3],[20.03,-3]);assert.equal(e.projet.obj(e.b.id).propres,undefined);
});
test('Une longueur saisie au clavier n’est jamais modifiée par le cran',()=>{
 const e=ecran(100);const p=e.projet.mesurer(RECT,0,40.03);assert.equal(e.projet.tirerEtage(e.b,1,0,p),null);e.projet.valider();assert.ok(Math.abs(G.lg(G.sub(e.contour(1)[1],e.contour(1)[0]))-40.03)<1e-6);
});
