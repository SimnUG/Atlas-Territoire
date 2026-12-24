'use strict';
/* Road book 3, étape 2 : surface de plancher, surface habitable, ratios et détail par niveau. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../public/maquette-3d/calculs'),P=require('../public/maquette-3d/projet'),B=require('../public/maquette-3d/bibliotheque');

const a2=x=>Math.round(x*100+1e-7)/100;
/* Totaux du projet, au centième comme dans le road book : [plancher, habitable]. */
const surfaces=p=>{const t=C.totaux(p.etat.S.objs,p.ratio());return[a2(t.plancher),a2(t.habitable)]};
const rect=(L,l)=>[[0,0],[L,0],[L,l],[0,l]];
/* Un projet vide avec un seul bâtiment de 30 × 15 m. */
const trente=(o={})=>{const p=P.creer();p.vider();p.poser('barre');Object.assign(p.choisi(),{pts:rect(30,15),n:1,toit:'plat',...o});p.valider();return p};
const lignes=(p,o=p.choisi())=>C.etages(o,p.ratio()).map(e=>[e.nom,a2(e.plancher),a2(e.habitable)]);
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)}}};

test('Jeu d’essai : le tableau des surfaces',()=>{
 for(const [action,faire,attendu] of [
  ['Exemple au départ',()=>{},[2477.52,2304.09]],
  ['Un niveau de plus',p=>p.niveaux(p.choisi(),1),[3147.12,2926.82]],
  ['Toit plat',p=>p.regler('toit','plat'),[2008.8,1868.18]],
  ['Retrait de l’attique : 3 m',p=>p.regler('ret','3'),[2477.52,2304.09]],
  ['Retrait de l’attique : 7 m, avec alerte',p=>p.regler('ret','7'),[2008.8,1868.18]],
  ['Côté A : 39 → 42 m, « Garder les angles » coché',p=>{p.etat.angles=true;p.regler(0,'42')},[2597.4,2415.58]],
  ['Projet vide, puis Maison',p=>{p.vider();p.poser('maison')},[122.4,113.83]],
  ['Projet vide, puis En U',p=>{p.vider();p.poser('u')},[1814.4,1687.39]]
 ]){const p=P.creer();faire(p);assert.deepEqual(surfaces(p),attendu,action)}
 const p=trente();assert.deepEqual(surfaces(p),[405,376.65]);
 assert.equal(p.reglerRatio('0,90'),true);assert.deepEqual(surfaces(p),[405,364.5]);
 assert.deepEqual(surfaces(trente({toit:'attique'})),[688.5,640.31],'640,305 m²');
});
test('Le retrait de l’attique change le dessin, mais plus la surface',()=>{
 const p=P.creer(),o=p.choisi(),avant=JSON.stringify(C.hauts(o));p.regler('ret','3');
 assert.notEqual(JSON.stringify(C.hauts(o)),avant);
});
test('Jeu d’essai : détail par niveau',()=>{
 const p=P.creer(),n=[669.6,622.73];
 assert.deepEqual(lignes(p),[['RDC',...n],['R+1',...n],['R+2',...n],['Attique',468.72,435.91]]);
 p.niveaux(p.choisi(),1);assert.deepEqual(lignes(p)[3],['R+3',...n]);
 p.regler('toit','plat');assert.deepEqual(lignes(p).map(l=>l[0]),['RDC','R+1','R+2','R+3']);
 p.poser('maison');assert.deepEqual(lignes(p).map(l=>l.slice(0,2)),[['RDC',72],['Combles',50.4]]);
 p.regler('z0','3');assert.deepEqual(lignes(p).map(l=>l[0]),['Niveau 1','Combles'],'un volume posé en hauteur n’a pas de rez-de-chaussée');
 const q=trente({n:2,toit:'attique'});
 assert.deepEqual(lignes(q),[['RDC',405,376.65],['R+1',405,376.65],['Attique',283.5,263.66]]);assert.deepEqual(surfaces(q),[1093.5,1016.96]);
});
test('Le total d’un bâtiment est toujours la somme de ses niveaux',()=>{
 for(const toit of ['plat','attique','pente'])for(const pts of [rect(30,15),[[0,0],[20,0],[26,9],[20,17],[0,17]]])for(const n of [1,7]){
  const o={kind:'bat',pts,n,toit,h1:3,h:2.8,z0:0,ret:2,pente:35},s=k=>C.etages(o,.87).reduce((a,e)=>a+e[k],0);
  assert.ok(Math.abs(s('plancher')-C.plancher(o))<1e-6&&Math.abs(s('habitable')-C.habitable(o,.87))<1e-6);
  assert.equal(C.etages(o).length,n+(toit==='plat'?0:1),'un niveau sous le toit, sur toutes les formes');
 }
});
test('Ratio du projet : de 0,50 à 1,00, avec une virgule ou un point',()=>{
 const p=P.creer();assert.equal(p.ratio(),.93);
 for(const [t,v] of [['0,9',.9],['0.85',.85],['0,50',.5],['1,00',1],[' 0,935 ',.935]]){assert.equal(p.reglerRatio(t),true,t);assert.equal(p.ratio(),v)}
 for(const t of ['0,49','1,01','93','abc',''])assert.equal(p.reglerRatio(t),false,t);
 assert.equal(p.ratio(),.935,'une valeur refusée laisse l’ancienne');
 p.annuler();assert.equal(p.ratio(),1,'« Annuler » le prend en compte');p.retablir();assert.equal(p.ratio(),.935);
});
test('Ratio propre à un bâtiment : gardé quand celui du projet change',()=>{
 const p=P.creer(),a=p.choisi().id;p.poser('barre');const b=p.choisi().id;
 assert.equal(p.regler('ratio','0,93'),true);assert.equal(p.choisi().ratio,undefined,'la valeur du projet ne devient pas un ratio propre');
 assert.equal(p.regler('ratio','0,80'),true);assert.equal(p.regler('ratio','1,2'),false);assert.equal(p.choisi().ratio,.8);
 const autre=lignes(p,p.obj(a));p.reglerRatio('0,90');
 assert.equal(C.ratioDe(p.obj(b),p.ratio()),.8);assert.equal(C.ratioDe(p.obj(a),p.ratio()),.9);
 assert.notDeepEqual(lignes(p,p.obj(a)),autre);assert.ok(lignes(p).every(l=>a2(l[1]*.8)===l[2]),'toutes ses lignes');
 const t=C.totaux(p.etat.S.objs,.9);assert.ok(Math.abs(t.habitable-C.plancher(p.obj(a))*.9-C.plancher(p.obj(b))*.8)<1e-6);
 p.dupliquer();assert.equal(p.choisi().ratio,.8);
 p.etat.sel=b;p.reprendreRatio();assert.equal('ratio' in p.obj(b),false);assert.equal(C.ratioDe(p.obj(b),p.ratio()),.9);
 p.annuler();assert.equal(p.obj(b).ratio,.8);
});
test('Ratios enregistrés, copiés, exportés et importés',()=>{
 const s=memoire(),p=P.creer({stockage:()=>s});p.reglerRatio('0,88');p.regler('ratio','0,75');
 const lu=()=>{const q=P.creer({stockage:()=>s});q.reprendre();return[q.ratio(),q.bats()[0].ratio]};
 assert.deepEqual(lu(),[.88,.75]);p.variante();assert.deepEqual(lu(),[.88,.75],'variante');
 const fichier=B.exporter([p.complete()]),ailleurs=B.creer({stockage:(m=>()=>m)(memoire())}),[f]=ailleurs.importer(fichier).ajoutees;
 assert.equal(f.S.ratio,.88);assert.equal(f.S.objs.find(o=>o.kind==='bat').ratio,.75);
 // Une valeur impossible venue d'un fichier modifié ne passe pas ; le reste de la maquette, si.
 const abime=JSON.parse(fichier);abime.maquettes[0].S.ratio=93;abime.maquettes[0].S.objs.find(o=>o.kind==='bat').ratio='x';abime.maquettes[0].id=null;
 const [g]=ailleurs.importer(JSON.stringify(abime)).ajoutees;assert.equal('ratio' in g.S,false);assert.ok(g.S.objs.every(o=>!('ratio' in o)));
});
test('Une maquette enregistrée sans ratio s’ouvre avec 0,93, sans être modifiée',()=>{
 const s=memoire(),p=P.creer({stockage:()=>s});p.poser('plot');const avant=JSON.stringify(p.etat.S);assert.doesNotMatch(avant,/ratio/);
 const q=P.creer({stockage:()=>s});assert.equal(q.reprendre(),true);assert.equal(q.ratio(),.93);assert.equal(JSON.stringify(q.etat.S),avant);
});
test('« Projet vide » garde le ratio choisi, « Exemple » repart de 0,93',()=>{
 const p=P.creer();p.reglerRatio('0,85');p.vider();assert.equal(p.ratio(),.85);p.exemple();assert.equal(p.ratio(),.93);
});
test('Affichage : une décimale au plus, et deux au moins pour le ratio',()=>{
 const sans=t=>t.replace(/[\u202f\u00a0]/g,' ');
 for(const [v,t] of [[405,'405 m²'],[376.65,'376,7 m²'],[1016.955,'1 017 m²'],[1093.5,'1 093,5 m²'],[263.655,'263,7 m²'],[0,'0 m²']])assert.equal(sans(C.enM2(v)),t);
 for(const [v,t] of [[.93,'0,93'],[1,'1,00'],[.9,'0,90'],[.935,'0,935']])assert.equal(C.enRatio(v),t);
});
test('Les coefficients sont écrits une seule fois, et « Plancher brut » a disparu',()=>{
 const code=fs.readdirSync('public/maquette-3d').filter(f=>f.endsWith('.js')).map(f=>[f,fs.readFileSync('public/maquette-3d/'+f,'utf8')]);
 assert.equal(code.find(([f])=>f==='calculs.js')[1].match(/PART_SOUS_TOIT=\.7,PART_PLANCHER=\.9\b/g).length,1);
 for(const [f,t] of [...code,['page',fs.readFileSync('public/maquette-3d.html','utf8')],['terrain',fs.readFileSync('public/maquette-3d/terrain.html','utf8')]])assert.doesNotMatch(t,/plancher brut/i,f);
});
