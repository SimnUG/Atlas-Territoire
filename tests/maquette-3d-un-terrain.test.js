'use strict';
/* Road book 3, étape 1 : une nouvelle recherche n'affiche que le nouveau terrain.
 * Le vrai code de l'écran Parcelles tourne ici dans une page, une carte et un serveur imités. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const B=require('../public/maquette-3d/bibliotheque'),P=require('../public/maquette-3d/projet'),R=require('../public/maquette-3d/terrain-reel');

const RACINE=path.join(__dirname,'..'),ETAT='atlas-maquette-3d-choix-v1',PASSAGE='atlas-maquette-3d-ouvrir-v1';
const CODE=['node_modules/clipper-lib/clipper.js',...['geometrie','union','toits','separer','etages','terrain-reel','calculs','relief','donnees','plan-calculs','plans','bibliotheque','projet','choix-terrain'].map(n=>'public/maquette-3d/'+n+'.js')]
 .map(f=>new vm.Script(fs.readFileSync(path.join(RACINE,f),'utf8'),{filename:f}));

/* Deux terrains à 70 km l'un de l'autre, deux parcelles sur chacun. */
const adresse=(texte,commune,code_insee,longitude,latitude,type='housenumber')=>({adresse:texte,commune,code_insee,code_postal:code_insee.slice(0,2)+'000',type,longitude,latitude});
const HALIMI=adresse('12 Boulevard Gisèle Halimi 44200 Nantes','Nantes','44109',-1.55,47.2),GAULLE=adresse('Rue du Président de Gaulle 85000 La Roche-sur-Yon','La Roche-sur-Yon','85191',-1.43,46.67,'street');
const NOMS={44109:'Nantes',85191:'La Roche-sur-Yon'};
const parcelle=(id,x,y)=>({id,surface_m2:400,geometry:{type:'Polygon',coordinates:[[[x,y],[x+.0002,y],[x+.0002,y+.0002],[x,y+.0002],[x,y]]]}});
const N1=parcelle('44109000HP0001',-1.55,47.2),N2=parcelle('44109000HP0002',-1.5498,47.2),Y1=parcelle('85191000AM0001',-1.43,46.67),Y2=parcelle('85191000AM0002',-1.4298,46.67),CADASTRE=[N1,N2,Y1,Y2];
const dedans=p=>{const [x,y]=p.geometry.coordinates[0][0];return[x+.0001,y+.0001]};
const lots=ids=>({code_insee:ids[0].slice(0,5),commune:[...new Set(ids.map(i=>NOMS[i.slice(0,5)]))].join(' et '),parcelles:CADASTRE.filter(p=>ids.includes(p.id)),voisines:[],manquantes:ids.filter(i=>!CADASTRE.some(p=>p.id===i)),
 communes:[...new Set(ids.map(i=>i.slice(0,5)))].map(code=>({code,nom:NOMS[code],etat:'a_jour',date:'2026-10-01'})),cadastre:{date:'2026-10-01',ancien:false},emprise:[0,0,1,1]});
const SERVEUR={
 '/api/recherche':q=>({resultats:[HALIMI,GAULLE].filter(a=>a.adresse.startsWith(q.get('adresse')))}),
 '/api/maquette-3d/terrain':q=>lots(q.get('parcelles').split(',')),
 '/api/maquette-3d/parcelles'(q){
  const [w,s,e,n]=q.get('emprise').split(',').map(Number),l=CADASTRE.filter(p=>{const [x,y]=dedans(p);return x>w&&x<e&&y>s&&y<n});
  return{parcelles:l,communes:l.length?lots(l.map(p=>p.id)).communes:[]};
 }
};

const memoire=()=>{const m=new Map();return{m,plein:false,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},setItem(k,v){if(this.plein)throw Error('QuotaExceededError');m.set(k,String(v))}}};
/* Juste ce qu'il faut d'une page pour cet écran. */
class Element{
 constructor(){Object.assign(this,{enfants:[],attributs:{},ecoutes:{},textContent:'',value:'',hidden:false,disabled:false,open:false,style:{},parts:{}});const c=new Set();this.classList={toggle:(n,v)=>v?c.add(n):c.delete(n),add:n=>c.add(n),remove:n=>c.delete(n),contains:n=>c.has(n)}}
 get children(){return this.enfants}
 querySelector(s){return this.parts[s]??=new Element()}
 append(...l){this.enfants.push(...l)}
 replaceChildren(...l){this.enfants=l}
 setAttribute(k,v){this.attributs[k]=String(v)}
 getAttribute(k){return this.attributs[k]??null}
 removeAttribute(k){delete this.attributs[k]}
 addEventListener(n,f){(this.ecoutes[n]??=[]).push(f)}
 envoyer(n,e={}){const x={preventDefault(){this.defaultPrevented=true},target:this,...e};for(const f of [...this.ecoutes[n]||[],this['on'+n]].filter(Boolean))f.call(this,x);return x}
 contains(){return false}focus(){}select(){}blur(){}scrollIntoView(){}
 click(){if(!this.disabled)this.envoyer('click')}
 showModal(){this.open=true}
 close(){if(this.open){this.open=false;this.envoyer('close')}}
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
/* Ouvrir l'écran. local : le stockage du navigateur ; session : celui de l'onglet. */
function ecran({url='/maquette-3d/terrain.html',local=memoire(),session=memoire()}={}){
 const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 const location={reload(){},assign(u){this.demandee=u}},aller=u=>{const x=new URL(u,'https://atlas.test'+(location.pathname||''));Object.assign(location,{pathname:x.pathname,search:x.search,hash:x.hash})};aller(url);
 const history={pushState:(a,b,u)=>aller(u),replaceState:(a,b,u)=>aller(u)},requetes=[],couche=()=>({addTo(){return this},remove(){},setStyle(){}});
 let carte=null;
 const L={map(id,o){
   const e={},c={lat:o.center[0],lng:o.center[1]};let z=o.zoom;const boite=new Element();
   return carte={on(n,f){(e[n]??=[]).push(f)},envoyer(n,x){for(const f of e[n]||[])f(x)},setView([lat,lng],zoom){Object.assign(c,{lat,lng});z=zoom;this.envoyer('moveend')},fitBounds(l,{maxZoom}){const m=i=>l.reduce((a,q)=>a+q[i],0)/l.length;this.setView([m(0),m(1)],maxZoom)},
    getCenter:()=>c,getZoom:()=>z,getBounds(){const d=.0015*2**(19-z);return{getWest:()=>c.lng-d,getEast:()=>c.lng+d,getSouth:()=>c.lat-d/2,getNorth:()=>c.lat+d/2}},
    attributionControl:{setPrefix(){},addAttribution(){}},createPane:()=>({style:{}}),getPane:()=>({style:{}}),getContainer:()=>boite,invalidateSize(){},latLngToLayerPoint:([lat,lng])=>({x:lng*1e6,y:-lat*1e6})};
  },control:{zoom:couche,scale:couche},canvas:couche,polygon:couche,marker:couche,divIcon:()=>({})};
 const w={L,location,history,localStorage:local,sessionStorage:session,document:{getElementById:$,createElement:()=>new Element(),addEventListener(){},querySelector:()=>null},navigator:{userAgent:''},
  matchMedia:()=>({matches:false}),requestAnimationFrame:f=>setTimeout(f,0),addEventListener(){},setTimeout:(f,ms,...a)=>{const t=setTimeout(f,ms<1000?0:ms,...a); // les courtes attentes de l'écran ne ralentissent pas les tests
   t.unref?.();return t},clearTimeout,AbortController,URLSearchParams,URL,console,
  fetch:async u=>{const x=new URL(u,'https://atlas.test');requetes.push(x.pathname);return{ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(SERVEUR[x.pathname](x.searchParams)))}}};
 w.window=w;vm.createContext(w);
 const biblio=B.creer({stockage:()=>local});w.MesMaquettes={biblio,afficher(){},dire(){}};
 for(const s of CODE)s.runInContext(w);
 return{$,local,session,location,biblio,requetes,get carte(){return carte},
  etat:()=>JSON.parse(session.getItem(ETAT)),choisies:()=>$('liste').children.map(li=>li.children[0].children[0].textContent.split(',')[0]),
  async chercher(q,boite=location.hash==='#parcelles'?'recherche2':'recherche1'){const i=$(boite).querySelector('input');i.value=q;i.envoyer('input');await pause(25);i.envoyer('keydown',{key:'Enter'});await pause(25)},
  cliquer(p){const [lng,lat]=dedans(p);carte.envoyer('click',{latlng:{lng,lat}})},
  valider(){$('valider').click();return location.demandee}};
}
/* Ce que fait la page de la maquette quand on y arrive : elle enregistre le terrain et prévient la carte. */
function ouvrirMaquette(e,dessiner=()=>{}){
 const ids=new URL(e.location.demandee,'https://atlas.test').searchParams.get('parcelles').split(','),passage=JSON.parse(e.session.getItem(PASSAGE)),p=P.creer({stockage:()=>e.local});
 const depuis=passage.maquette&&p.biblio.lire(passage.maquette);
 p.ouvrirTerrain(R.preparer(lots(ids)),{adresse:passage.adresse,surPlace:!!depuis&&B.vierge(depuis)&&p.reprendre(depuis.id)});
 e.session.setItem(ETAT,JSON.stringify({...e.etat(),origine:p.etat.fiche.id}));dessiner(p);return p;
}
const changerDeTerrain=(e,p)=>ecran({local:e.local,session:e.session,url:'/maquette-3d/terrain.html?parcelles='+p.parcelles().join(',')+'&maquette='+p.etat.fiche.id+'#parcelles'});

test('Nantes, puis La Roche-sur-Yon : seul le nouveau terrain est gardé et validé',async()=>{
 const un=ecran();await un.chercher('12 Boulevard');un.cliquer(N1);un.cliquer(N2);
 assert.deepEqual(un.choisies(),[N1.id,N2.id]);assert.equal(un.valider(),'/maquette-3d.html?parcelles='+N1.id+','+N2.id);
 const nantes=ouvrirMaquette(un,p=>p.poser('barre')),dessin=JSON.stringify(nantes.etat.S);
 // « Changer de terrain », sans revenir à l'accueil d'Atlas.
 const deux=changerDeTerrain(un,nantes);await pause(25);assert.deepEqual(deux.choisies(),[N1.id,N2.id]);
 await deux.chercher('Rue du Président');
 assert.deepEqual(deux.choisies(),[],'les parcelles de Nantes ne sont plus choisies');
 deux.cliquer(Y1);assert.deepEqual(deux.choisies(),[Y1.id]);
 assert.equal(deux.valider(),'/maquette-3d.html?parcelles='+Y1.id,'aucune parcelle de Nantes');
 const roche=ouvrirMaquette(deux);
 assert.deepEqual(roche.terrains().map(t=>t.de),[[Y1.id]]);
 // « Mes maquettes » contient les deux terrains, et celui de Nantes a gardé son bâtiment.
 assert.equal(deux.biblio.toutes().length,2);assert.equal(JSON.stringify(deux.biblio.lire(nantes.etat.fiche.id).S),dessin);
});

/* Une parcelle de Nantes choisie, jamais validée, puis une recherche à La Roche-sur-Yon. */
async function nonValide(){const e=ecran();await e.chercher('12 Boulevard');e.cliquer(N1);await e.chercher('Rue du Président');return e}
const ANNONCE='Terrain précédent enregistré dans « Mes maquettes ».';
test('Parcelles non validées : la question s’affiche, « Annuler » ne perd rien',async()=>{
 const e=await nonValide();
 assert.equal(e.$('quitter').open,true);assert.deepEqual(e.choisies(),[N1.id]);assert.equal(e.$('lieu').textContent,HALIMI.adresse);
 e.$('quitterAnnuler').click();
 assert.equal(e.$('quitter').open,false);assert.deepEqual(e.choisies(),[N1.id]);assert.equal(e.carte.getCenter().lat,HALIMI.latitude);
 assert.equal(e.$('recherche2').querySelector('input').value,'','le champ ne garde pas l’adresse abandonnée');
 assert.deepEqual(e.etat().parcelles.map(p=>p.id),[N1.id]);assert.equal(e.biblio.toutes().length,0);
 assert.equal(e.valider(),'/maquette-3d.html?parcelles='+N1.id);
});
test('Parcelles non validées : « Ne pas garder » les retire et continue',async()=>{
 const e=await nonValide();e.$('quitterOublier').click();await pause(25);
 assert.equal(e.$('quitter').open,false);assert.deepEqual(e.choisies(),[]);assert.equal(e.$('lieu').textContent,GAULLE.adresse);assert.equal(e.carte.getCenter().lat,GAULLE.latitude);
 assert.equal(e.biblio.toutes().length,0);e.cliquer(Y1);assert.equal(e.valider(),'/maquette-3d.html?parcelles='+Y1.id);
});
test('Parcelles non validées : « Enregistrer » en fait une maquette sans bâtiment et continue',async()=>{
 const e=await nonValide();e.$('quitterGarder').click();await pause(25);
 assert.deepEqual(e.choisies(),[]);assert.equal(e.$('bref').textContent,ANNONCE);
 const [f,...autres]=e.biblio.toutes();assert.equal(autres.length,0);
 assert.equal(B.nom(f),HALIMI.adresse);assert.equal(f.commune,'Nantes');assert.deepEqual(B.parcelles(f.S),[N1.id]);assert.equal(B.vierge(f),true);
 // Elle s'ouvre comme une maquette validée : même contour, voisines à relire au cadastre.
 const p=P.creer({stockage:()=>e.local}),temoin=P.creer();assert.equal(p.reprendre(f.id),true);assert.equal(p.site().perdu,true);
 temoin.ouvrirTerrain(R.preparer(lots([N1.id])),{adresse:f.adresse});assert.deepEqual(p.etat.S,temoin.etat.S);
 p.remettreTerrain(R.preparer(lots([N1.id]),f.centre));assert.deepEqual(p.etat.S,temoin.etat.S);assert.deepEqual(p.etat.S.parc,[0]);
 // Le nouveau terrain ne prend pas sa place.
 e.cliquer(Y1);e.valider();ouvrirMaquette(e);assert.deepEqual(e.biblio.toutes().map(x=>B.parcelles(x.S)),[[Y1.id],[N1.id]]);
});
test('Enregistrement impossible : c’est dit, et le terrain actuel reste',async()=>{
 const e=await nonValide();e.local.plein=true;e.$('quitterGarder').click();
 assert.equal(e.$('quitter').open,true);assert.equal(e.$('quitterAvis').hidden,false);assert.match(e.$('quitterAvis').textContent,/pas pu être enregistré/);
 assert.deepEqual(e.choisies(),[N1.id]);assert.equal(e.$('lieu').textContent,HALIMI.adresse);
 e.$('quitterAnnuler').click();assert.deepEqual(e.choisies(),[N1.id]);
});
test('Terrain modifié depuis la validation : la question revient, la maquette enregistrée reste',async()=>{
 const un=ecran();await un.chercher('12 Boulevard');un.cliquer(N1);un.valider();const m=ouvrirMaquette(un);
 const e=changerDeTerrain(un,m);await pause(25);e.cliquer(N2);await e.chercher('Rue du Président');
 assert.equal(e.$('quitter').open,true);e.$('quitterOublier').click();await pause(25);
 assert.deepEqual(e.biblio.toutes().map(f=>B.parcelles(f.S)),[[N1.id]]);
 // Le nouveau terrain n'est plus lié à l'ancienne maquette, même vide.
 e.cliquer(Y1);e.valider();assert.equal(JSON.parse(e.session.getItem(PASSAGE)).maquette,null);
 ouvrirMaquette(e);assert.deepEqual(e.biblio.toutes().map(f=>B.parcelles(f.S)),[[Y1.id],[N1.id]]);
});
test('Recharger la page après la seconde recherche ne ramène pas l’ancien terrain',async()=>{
 const un=ecran();await un.chercher('12 Boulevard');un.cliquer(N1);un.valider();const m=ouvrirMaquette(un);
 const deux=changerDeTerrain(un,m);await pause(25);await deux.chercher('Rue du Président');
 const {pathname,search,hash}=deux.location;assert.equal(search,'');
 const trois=ecran({local:un.local,session:un.session,url:pathname+search+hash});await pause(25);
 assert.deepEqual(trois.choisies(),[]);assert.equal(trois.$('lieu').textContent,GAULLE.adresse);assert.equal(trois.carte.getCenter().lat,GAULLE.latitude);
});
test('Même adresse : la carte se recentre, rien ne se vide',async()=>{
 const e=ecran();await e.chercher('12 Boulevard');e.cliquer(N1);e.carte.setView([47.21,-1.56],19);
 await e.chercher('12 Boulevard');
 assert.equal(e.$('quitter').open,false);assert.deepEqual(e.choisies(),[N1.id]);assert.equal(e.carte.getCenter().lat,HALIMI.latitude);
});
test('Déplacer la carte à la main garde les parcelles choisies',async()=>{
 const e=ecran();await e.chercher('12 Boulevard');e.cliquer(N1);e.carte.setView([GAULLE.latitude,GAULLE.longitude],19);await pause(25);e.cliquer(Y1);
 assert.deepEqual(e.choisies(),[N1.id,Y1.id]);
});
test('Une parcelle disparue du cadastre ne fait pas passer le terrain pour modifié',async()=>{
 const parti='44109000HP0099',un=ecran();await un.chercher('12 Boulevard');un.cliquer(N1);un.valider();const m=ouvrirMaquette(un);
 const f=un.biblio.lire(m.etat.fiche.id);f.S.objs[0].de.push(parti);un.biblio.ecrire(f);m.reprendre(f.id);
 const e=changerDeTerrain(un,m);await pause(25);assert.deepEqual(e.choisies(),[N1.id]);assert.match(e.$('avis').textContent,/Absentes du cadastre/);
 await e.chercher('Rue du Président');assert.equal(e.$('quitter').open,false);assert.deepEqual(e.choisies(),[]);
});
test('La question du road book et ses trois réponses sont dans la page',()=>{
 const h=fs.readFileSync(path.join(RACINE,'public/maquette-3d/terrain.html'),'utf8').match(/<dialog id="quitter"[\s\S]*?<\/dialog>/)[0],t=h.replace(/<[^>]+>/g,'\n').split('\n').filter(x=>x.trim());
 assert.equal(t.slice(0,2).join(' '),'Les parcelles choisies ne sont pas validées. Que faire avant de changer de terrain ?');
 assert.deepEqual(t.slice(2),['Enregistrer dans « Mes maquettes »','Ne pas garder','Annuler']);
});

test('La page du terrain et la page 3D chargent tous les fichiers de calcul, avant ceux qui s’en servent',()=>{
 for(const page of ['public/maquette-3d/terrain.html','public/maquette-3d.html']){
  const html=require('node:fs').readFileSync(page,'utf8'),place=f=>html.indexOf(`/maquette-3d/${f}.js"`);
  for(const f of ['separer','etages','calculs','plans','bibliotheque','projet'])assert.ok(place(f)>0,page+' : '+f);
  assert.ok(place('etages')<place('calculs')&&place('calculs')<place('projet'),page);
 }
});
