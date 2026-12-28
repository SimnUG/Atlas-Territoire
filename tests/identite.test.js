'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const lire=f=>fs.readFileSync(f,'utf8');
const PAGES=['recherche-adresse','chargement','contacts','dashboard','maquette-3d','maquette-3d/terrain'].map(p=>'public/'+p+'.html');
test('Identité : le nom est « Atlas » sur toutes les pages ouvertes',()=>{
 for(const p of [...PAGES,'public/index.html'])assert.doesNotMatch(lire(p),/ATLAS|Atlas(?:\s|&nbsp;|<span>)+Territoires/,p);
});
test('Identité : chaque page prend le thème et sait revenir à l’accueil',()=>{
 for(const p of PAGES){
  const h=lire(p);
  assert.match(h,/href="\/atlas-theme\.css"/,p);assert.match(h,/src="\/atlas-cadre\.js"/,p);
  assert.match(h,/<body class="p-/,p);assert.match(h,/class="atlas-logo[^"]*" href="\/"/,p);
 }
});
test('Identité : l’ancien rose et l’ancien bleu marine ne reviennent pas',()=>{
 const css=['mockup.css','maquette-3d/style.css','maquette-3d/menus.css','atlas-theme.css'].map(f=>lire('public/'+f)).join('');
 assert.doesNotMatch([...PAGES.map(lire),css].join(''),/#(?:d50a71|d80070|e00078|e40078|e00079|13182b|233b67)\b/i);
});
test('Accueil : la Maquette 3D n’est pas préparée d’avance, sinon le mot de passe surgirait sur l’accueil',()=>{
 const js=lire('public/atlas-ouverture.js'),h=lire('public/index.html');
 assert.match(js,/if\(connue\(\)\)preparer\('maquette'\)/);
 assert.equal((js.match(/preparer\('maquette'\)/g)||[]).length,1);
 assert.doesNotMatch(h,/<iframe[^>]*\ssrc=/);
});
test('Accueil : la page grandit par simple déplacement et agrandissement, sans matrice 3D (éclairs blancs)',()=>{
 const js=lire('public/atlas-ouverture.js');assert.doesNotMatch(js,/matrix3d|perspective\(/);assert.match(js,/PAS=120/);
});
test('Accès : Atlas peut s’afficher dans son propre accueil, jamais dans un autre site',()=>{
 const js=lire('site-auth.js');
 assert.match(js,/'X-Frame-Options':'SAMEORIGIN'/);assert.match(js,/ATLAS Territoires prive/); // ce nom garde les mots de passe déjà retenus
});
test('Accueil : avec les animations réduites aussi, la page ouverte passe devant les autres cadres',()=>{
 const js=lire('public/atlas-ouverture.js'),calme=js.slice(js.indexOf('if(calme.matches){'),js.indexOf('const caches=[]'));
 assert.match(calme,/if\(!retour\)f\.classList\.add\('ouvert'\)/);
});
test('Maquette 3D : les matériaux des façades et la lumière de la scène ne changent pas',()=>{
 const peau=lire('public/maquette-3d/peau.js'),scene=lire('public/maquette-3d/scene.js');
 for(const c of ["emissive:'#1b242b'","matiere('#a9c3cf','lisse'","melange(s.murC,'#9a9a98',.28)","'#c9c7c1'","matiere('#23262b')"])assert.ok(peau.includes(c),c);
 assert.ok(scene.includes('HemisphereLight(0xffffff,0xd6d7d8,.74)')&&scene.includes('DirectionalLight(0xfffaf2,.52)'));
});
test('Impression : Ctrl + P depuis un outil ouvert dans l’accueil imprime l’outil en entier',()=>{
 assert.match(lire('public/atlas-cadre.js'),/e\.key\.toLowerCase\(\)==='p'\)\{e\.preventDefault\(\);print\(\)\}/);
});
test('Fond blanc : aucune page ne reprend le fond beige (demande de Simon du 25 décembre 2026)',()=>{
 assert.match(lire('public/atlas-theme.css'),/--a-fond:#fff;/);
 const css=['atlas-theme.css','mockup.css','maquette-3d/style.css','maquette-3d/menus.css'].map(f=>lire('public/'+f));
 for(const t of [...PAGES,'public/index.html','public/atlas-accueil.js'].map(lire).concat(css))assert.doesNotMatch(t,/#(?:ecd9bd|fcf2e4|f7e8d2|fdf5e9|e4cdb4|fdf3e3)/i);
 assert.match(lire('public/maquette-3d/scene.js'),/fond:0xffffff,/);
});
test('Accueil : une fenêtre de navigateur par outil, avec son petit film (demande de Simon du 28 décembre 2026)',()=>{
 const js=lire('public/atlas-accueil.js'),h=lire('public/index.html');
 for(const n of ['etude','contacts','maquette']){
  assert.ok(js.includes(`nom:'${n}'`),n);assert.ok(h.includes(n+'-url="'),n);
  for(const f of [n,n+'-debut']){const b=fs.readFileSync(`public/accueil/${f}.webp`);assert.equal(b.toString('latin1',8,12),'WEBP');assert.ok(b.length<400e3,f+' reste légère')}
  const mp4=fs.readFileSync(`public/accueil/${n}.mp4`),webm=fs.readFileSync(`public/accueil/${n}.webm`);
  assert.equal(mp4.toString('latin1',4,8),'ftyp');assert.equal(webm.readUInt32BE(0),0x1A45DFA3);
  assert.ok(mp4.indexOf('moov')<mp4.indexOf('mdat'),n+' démarre sans attendre la fin du fichier');
  assert.ok(mp4.length<3.5e6&&webm.length<3.5e6,n+' reste léger');
 }
 assert.ok(js.length<40e3,'plus d’illustration ni de police dans le script');
 assert.match(js,/pointerenter/);assert.match(js,/<video muted loop playsinline/);assert.match(js,/prefers-reduced-motion/);
 const o=lire('public/atlas-ouverture.js');assert.match(o,/atlas\.cadrePage\(\)/);assert.match(o,/atlas\.arreter\(\)/);
});
test('Accueil : le serveur envoie un film par morceaux, comme Safari le demande',async()=>{
 const {spawn}=require('node:child_process'),port=18000+process.pid%9000;
 const p=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port),RENDER:'',ATLAS_PUBLIC_ACCESS:'true'},stdio:['ignore','pipe','ignore']});
 try{
  await new Promise((ok,non)=>{p.stdout.on('data',d=>/port/.test(d)&&ok());p.on('exit',()=>non(Error('serveur arrêté')))});
  const u=`http://127.0.0.1:${port}/accueil/contacts.mp4`,tout=fs.readFileSync('public/accueil/contacts.mp4'),lit=range=>fetch(u,{headers:range?{range}:{}});
  const verifier=async(range,a,b)=>{const r=await lit(range);assert.equal(r.status,206,range);assert.equal(r.headers.get('content-range'),`bytes ${a}-${b-1}/${tout.length}`);assert.ok(Buffer.from(await r.arrayBuffer()).equals(tout.subarray(a,b)),range)};
  await verifier('bytes=0-1',0,2);await verifier('bytes=1000-',1000,tout.length);await verifier('bytes=-500',tout.length-500,tout.length);await verifier('bytes=5-99999999',5,tout.length);
  assert.equal((await lit('bytes=99999999-')).status,416);
  const r=await lit();assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'video/mp4');assert.equal(r.headers.get('accept-ranges'),'bytes');assert.equal((await r.arrayBuffer()).byteLength,tout.length);
 }finally{p.kill()}
});
