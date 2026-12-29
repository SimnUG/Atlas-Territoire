'use strict';
/* Road book 9, étape 1 : le point se pose exactement où l'on clique, et les étiquettes laissent passer le clic.
 * Les vrais gestes et le vrai dessin des cotes tournent ici dans une page imitée : vue de dessus, 10 pixels par mètre. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../public/maquette-3d/geometrie'),H=require('../public/maquette-3d/etages'),C=require('../public/maquette-3d/calculs'),D=require('../public/maquette-3d/donnees'),PR=require('../public/maquette-3d/projet');
const lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8'),page=fs.readFileSync('public/maquette-3d.html','utf8');
const K=10,L=1000;

function ecran(){
 const ici={},el=id=>ici[id]||={id,checked:false,hidden:false,innerHTML:'',textContent:'',addEventListener(){},querySelectorAll:()=>[]};
 const suites={},scene={getBoundingClientRect:()=>({left:0,top:0}),addEventListener:(t,f)=>(suites[t]||=[]).push(f),setPointerCapture(){},append(){}};
 // Le point (0, 0) du terrain est au milieu de l'écran.
 class V3{set(x,y,z){return Object.assign(this,{x,y,z})}copy(v){return this.set(v.x,v.y,v.z)}project(){const {x,z}=this;return this.set(x*K*2/L,-z*K*2/L,0)}}
 const projet=PR.creer(),M={$:el,fr:(v,n=2)=>v.toFixed(n).replace('.',','),esc:s=>s,scene,A:{monde:true,larg:L,haut:L,sale:false},oeil:{mode:'plan',ortho:true,az:0,pol:.0001,d:100,c:[0,0]},
  V:(x,y,z=0)=>({x,y:z,z:-y}),vue:()=>null,projet,relief:projet.relief,auSol:q=>[(q[0]-L/2)/K,(L/2-q[1])/K],touche:()=>null,parcelleSous:()=>undefined,zoomer(){},decaler(){},maj(){},bandeau(){},boutonsVue(){}};
 M.finirTrace=()=>projet.finirTrace();
 const w={Maquette3D:M,MaquetteGeometrie:G,MaquetteCalculs:C,MaquetteEtages:H,MaquetteProjet:PR,THREE:{Vector3:V3}},ctx=vm.createContext({window:w,document:{createElement:()=>({})},Math,Date,JSON,Object,Map});
 for(const f of ['cotes.js','gestes.js'])vm.runInContext(lire(f),ctx,{filename:f});
 const libre={closest:()=>null},E=projet.etat;E.S.horsTerrain=true; // ces points débordent du terrain d'exemple
 const envoyer=(t,q,o={})=>suites[t].forEach(f=>f({type:t,pointerId:1,pointerType:'mouse',button:0,clientX:q[0],clientY:q[1],target:libre,...o}));
 const etiquettes=()=>[...ici.etiq.innerHTML.matchAll(/<button type="button" class="([^"]*)" data-l="(\d+)" style="left:([\d.-]+)px;top:([\d.-]+)px">([^<]*)</g)].map(m=>({classe:m[1],l:+m[2],q:[+m[3],+m[4]],t:m[5],cible:{dataset:{l:m[2]},style:{left:m[3]+'px',top:m[4]+'px'},closest(s){return s.startsWith('[data-l]')&&!(s.includes(':not(.passe)')&&/\bpasse\b/.test(m[1]))?this:null}}}));
 return{M,E,projet,el,bouger:(q,o)=>{envoyer('pointermove',q,o);M.dessiner()},cliquer(q,o){this.bouger(q,o);envoyer('pointerdown',q,o);envoyer('pointerup',q,o);M.dessiner()},envoyer,etiquettes,px:a=>[L/2+a[0]*K,L/2-a[1]*K]};
}
const pres=(a,b,k=.0051)=>assert.ok(Math.abs(a[0]-b[0])<=k&&Math.abs(a[1]-b[1])<=k,a+' au lieu de '+b);

test('Un clic quelconque donne exactement ce point, au centimètre, même tout près de l’axe d’un autre',()=>{
 for(const kind of ['bat','vert','terrain']){
  const e=ecran();e.projet.prendre('tracer',kind);
  // 3 cm, 40 cm puis 69 cm à côté de l'axe d'un point déjà posé ; rien n'est au demi-mètre.
  const voulu=[[-20.31,-12.17],[8.46,-12.14],[8.86,11.73],[-3.27,12.42],[-20.7,3.08]];
  voulu.forEach((a,i)=>{e.bouger(e.px(a));const cur=e.E.trace.cur;e.cliquer(e.px(a));pres(e.E.trace.pts[i],a);if(i)assert.deepEqual([...cur],[...e.E.trace.pts[i]],'le trait vu et le point posé')});
  for(const p of e.E.trace.pts)for(const x of p)assert.ok(Math.abs(x*100-Math.round(x*100))<1e-6,'au centimètre');
  // À moins de 16 pixels du premier point, la forme se ferme ; à 17 pixels, non.
  const a=e.px(voulu[0]);e.bouger([a[0]+12,a[1]+12.1]);assert.notDeepEqual([...e.E.trace.cur],[...e.E.trace.pts[0]]);
  e.cliquer([a[0]+11,a[1]+11]);assert.equal(e.E.trace,null);assert.equal(e.projet.choisi().kind,kind);assert.equal(e.projet.choisi().pts.length,5);
 }
});
test('Le trait suit la souris à chaque image, même quand la vue change sans qu’elle bouge',()=>{
 const e=ecran();e.projet.prendre('tracer','vert');e.cliquer([300,300]);e.bouger([420,333]);assert.deepEqual([...e.E.trace.cur],[-8,16.7]);
 const f=lire('cotes.js');assert.match(f,/function dessiner\(\)\{\n {2}const souris=M\.viserTrait/);assert.match(lire('scene.js'),/placer\(\);rendu\.render\([^;]+;M\.dessiner\(\)/);
 e.envoyer('pointerdown',[420,333],{pointerType:'touch'});e.envoyer('pointerup',[420,333],{pointerType:'touch'});e.M.dessiner();assert.equal(e.E.trace.cur,null,'au doigt, aucun trait en attente');assert.equal(e.E.trace.pts.length,2);
});
test('« Angles droits » : éteint au départ, il garde chaque trait parallèle ou perpendiculaire au premier',()=>{
 const e=ecran();e.projet.prendre('tracer','bat');assert.equal(e.E.droits,false);
 e.cliquer(e.px([-10,0]));e.cliquer(e.px([5,5]));e.E.droits=true;
 for(const a of [[4,14.3],[-9,11],[-14,20],[7,24]]){
  e.cliquer(e.px(a));const t=e.E.trace.pts,d=G.sub(t.at(-1),t.at(-2)),n=G.uni(d);
  assert.ok(Math.min(Math.abs(G.dot(n,G.uni(G.sub(t[1],t[0])))),Math.abs(G.cro(n,G.uni(G.sub(t[1],t[0])))))<1e-9,'ni parallèle ni perpendiculaire');
  assert.ok(Math.abs(G.lg(d)*100-Math.round(G.lg(d)*100))<1e-6);
 }
 e.bouger(e.px([0,3]));assert.match(e.el('dessin').innerHTML,/class="equerre"/);e.E.droits=false;e.bouger(e.px([0,3]));assert.doesNotMatch(e.el('dessin').innerHTML,/class="equerre"/);pres(e.E.trace.cur,[0,3]);
 e.E.droits=true;e.projet.prendre('tracer','vert');assert.equal(e.E.droits,false,'éteint à chaque nouveau tracé');
 assert.match(page,/<button id="droits" aria-pressed="false"[^>]* hidden>/);assert.match(lire('page.js'),/\$\('droits'\)\.hidden=!E\.trace/);
});
test('Un clic au centre de n’importe quelle étiquette pose un point pendant un tracé',()=>{
 const e=ecran();e.el('c_ter').checked=e.el('c_tout').checked=true;e.projet.prendre('tracer','vert');e.cliquer([310,420]);e.cliquer([520,431]);e.bouger([505,640]);
 let n=2;const l=e.etiquettes();assert.ok(l.length>4&&l.some(x=>/\br\b/.test(x.classe)));
 for(const x of l){assert.match(x.classe,/\bpasse\b/);const p=e.px(e.E.trace.pts[0]);if(n>2&&Math.hypot(x.q[0]-p[0],x.q[1]-p[1])<17)continue;e.cliquer(x.q,{target:x.cible});assert.equal(e.E.trace.pts.length,++n,x.t);pres(e.E.trace.pts.at(-1),[(x.q[0]-500)/10,(500-x.q[1])/10])}
 assert.match(lire('style.css'),/#etiq button\.passe\{pointer-events:none\}/);
});
test('L’étiquette du trait en cours s’écarte de la souris',()=>{
 const e=ecran();e.E.S.objs=[];e.E.sel=null;e.projet.prendre('tracer','vert');e.cliquer([500,500]);
 for(let i=0;i<60;i++){const a=i/6,r=15+i*4,q=[500+Math.cos(a)*r,500+Math.sin(a)*r];e.bouger(q);for(const x of e.etiquettes())assert.ok(Math.abs(x.q[0]-q[0])>=x.t.length*4+10||Math.abs(x.q[1]-q[1])>=12,x.t+' sur la souris')}
});
test('Arbre, parcelles, couper et second point d’une mesure : les étiquettes laissent passer ; une mesure terminée s’efface d’un clic',()=>{
 const e=ecran();e.el('c_ter').checked=true;for(const o of ['arbre','parcelles','couper']){e.projet.prendre(o);e.M.dessiner();assert.ok(e.etiquettes().length&&e.etiquettes().every(x=>/passe/.test(x.classe)),o)}
 e.projet.prendre('arbre');e.M.dessiner();const x=e.etiquettes()[0];e.cliquer(x.q,{target:x.cible});assert.equal(e.projet.choisi().kind,'arbre');
 e.projet.prendre('mesurer');e.cliquer([200,200]);assert.ok(e.E.mesure);e.M.dessiner();const y=e.etiquettes()[1];e.cliquer(y.q,{target:y.cible});assert.equal(e.E.S.mes.length,1);assert.equal(e.E.mesure,null);
 const m=e.etiquettes().filter(x=>!/passe/.test(x.classe));assert.equal(m.length,1);
 e.cliquer([700,150]);e.M.dessiner();assert.ok(e.etiquettes().every(x=>/passe/.test(x.classe)),'mesure commencée');
 e.projet.prendre('mesurer');e.M.dessiner();const z=e.etiquettes().find(x=>!/passe/.test(x.classe));e.cliquer(z.q,{target:z.cible});assert.equal(e.E.S.mes.length,0);assert.equal(e.E.mesure,null);
 e.projet.prendre('choisir');e.M.dessiner();assert.ok(e.etiquettes().every(x=>!/passe/.test(x.classe)),'en « Choisir », rien ne change');
});
test('Déplacer un coin ou un « + » : au centimètre sur une forme tracée librement, comme avant sur une forme prête',()=>{
 for(const libre of [true,false]){
  const e=ecran();e.projet.poser('barre');const o=e.projet.choisi();o.pts=[[0,0],[20,0],[20,12],[0,12]];if(libre)o.src='libre';e.projet.valider();
  const tirer=(h,i,de,vers)=>{const cible={dataset:{h,i:String(i)},closest:s=>s==='[data-h]'?cible:null};e.envoyer('pointerdown',e.px(de),{target:cible});e.envoyer('pointermove',e.px(vers));e.envoyer('pointerup',e.px(vers))};
  // 38 cm à côté de l'axe du voisin : attiré sur une forme prête, exact sur une forme libre.
  tirer('coin',2,[20,12],[23.13,12.38]);
  if(libre)pres(o.pts[2],[23.13,12.38],1e-9);else assert.deepEqual(o.pts[2].map(x=>Math.round(x*1e6)/1e6),[23,12]);
  e.projet.annuler();assert.deepEqual(e.projet.choisi().pts[2],[20,12]);
  const o2=e.projet.choisi();tirer('milieu',0,[10,0],[11.27,-3.33]);assert.equal(o2.pts.length,5);
  if(libre)pres(o2.pts[1],[11.27,-3.33],1e-9);else assert.deepEqual(o2.pts[1].map(x=>Math.round(x*1e6)/1e6),[11.5,-3.5]);
 }
});
test('Une ancienne maquette garde ses points au même endroit',()=>{
 const m=new Map(),s={get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const a=PR.creer({stockage:()=>s});a.etat.S.horsTerrain=true;a.prendre('tracer','bat');a.etat.trace.pts=[[0,0],[17.123456,.004],[16.5,9.777],[.333,8]];a.finirTrace();const avant=JSON.stringify(a.etat.S),b=PR.creer({stockage:()=>s});assert.ok(b.reprendre(a.etat.fiche.id));assert.equal(JSON.stringify(b.etat.S),avant);
});
