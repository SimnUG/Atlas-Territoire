'use strict';
/* « Rendre réaliste », côté serveur. Tout passe par un faux service : aucun test ne joint Gemini, chaque image est payante. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const R=require('../maquette-3d-rendu'),auth=require('../site-auth');
const CLE='cle-de-test-A1b2C3d4E5f6G7',JPEG=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(400,7)]),PNG=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),Buffer.alloc(300,9)]);
const RENDUE=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe1]),Buffer.alloc(900,3)]);
const image=(b,mime='image/jpeg')=>({type:'image',mime_type:mime,data:b.toString('base64')});
const reussite={status:'completed',steps:[{type:'thought',signature:'abc'},{type:'model_output',content:[{type:'text',text:'Voici.'},image(JPEG)]},{type:'model_output',content:[image(RENDUE)]}]};
const json=(corps,status=200)=>new Response(typeof corps==='string'?corps:JSON.stringify(corps),{status,headers:{'Content-Type':'application/json'}});

/* Un vrai serveur, avec un faux Gemini. */
async function banc(t,faux,{cle=CLE,delai=2000}={}){
 const appels=[],lignes=[],service=R.creer({cle:()=>cle,delai,journal:l=>lignes.push(l),appeler:async(u,o)=>{appels.push({u,o});return faux(o,appels.length)}});
 const s=http.createServer((q,r)=>service.repondre(q,r,new URL(q.url,'http://localhost')));await new Promise(ok=>s.listen(0,'127.0.0.1',ok));t.after(()=>{s.closeAllConnections();s.close()});
 const base='http://127.0.0.1:'+s.address().port;
 const envoyer=(corps=JPEG,{q='format=16:9&taille=2K',type='image/jpeg',tetes={}}={})=>fetch(base+'/api/maquette-3d/rendu-realiste?'+q,{method:'POST',headers:{'Content-Type':type,...tetes},body:corps});
 return{appels,lignes,base,envoyer};
}

test('Une réussite : la dernière image revient telle quelle, après une seule demande',async t=>{
 const b=await banc(t,()=>json(reussite)),r=await b.envoyer(JPEG,{q:'format=3:2&taille=4K'});
 assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.match(r.headers.get('cache-control'),/no-store/);assert.ok(Buffer.from(await r.arrayBuffer()).equals(RENDUE));
 assert.equal(b.appels.length,1);assert.deepEqual(b.lignes,[]);
 const {u,o}=b.appels[0],d=JSON.parse(o.body);assert.equal(u,'https://generativelanguage.googleapis.com/v1/interactions');assert.equal(o.headers['x-goog-api-key'],CLE);assert.equal(o.redirect,'error');assert.ok(!u.includes(CLE)&&!o.body.includes(CLE),'la clé ne voyage que dans son en-tête');
 assert.equal(d.model,'gemini-nano-banana-3');assert.equal(d.store,false,'Google ne garde pas l’image');assert.deepEqual(d.response_format,{type:'image',aspect_ratio:'3:2',image_size:'4K'});
 assert.deepEqual(d.input.map(x=>x.type),['text','image']);assert.equal(d.input[0].text,fs.readFileSync('maquette-3d-rendu-demande.txt','utf8').trim());assert.ok(Buffer.from(d.input[1].data,'base64').equals(JPEG));assert.equal(d.input[1].mime_type,'image/jpeg');
});
test('Le texte de la demande : un seul fichier, celui du road book, jamais dans la page',()=>{
 const texte=fs.readFileSync('maquette-3d-rendu-demande.txt','utf8');for(const l of ['NE CHANGE PAS, c’est un vrai projet :','REND SEULEMENT PLUS RÉALISTES :','sans effet dessin ni effet 3D.'])assert.ok(texte.includes(l),l);
 for(const f of [...fs.readdirSync('public/maquette-3d').filter(f=>/\.(js|html|css)$/.test(f)).map(f=>'public/maquette-3d/'+f),'maquette-3d-rendu.js','server.js'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/photographie d’architecture réaliste|NE CHANGE PAS/,f);
});
test('Une image PNG, et les quatre formats de la perspective',async t=>{
 const b=await banc(t,()=>json({steps:[{type:'model_output',content:[image(PNG,'image/png')]}]}));
 for(const f of ['16:9','3:2','1:1','4:5'])for(const taille of ['2K','4K']){const r=await b.envoyer(PNG,{q:`format=${f}&taille=${taille}`,type:'image/png'});assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.equal(JSON.parse(b.appels.at(-1).o.body).response_format.aspect_ratio,f)}
 assert.equal(b.appels.length,8);
});
test('Clé absente : le message le dit, et Gemini n’est pas appelé',async t=>{
 for(const cle of [undefined,'','   ']){const b=await banc(t,()=>assert.fail('aucun appel'),{cle:cle??''}),r=await b.envoyer();assert.equal(r.status,503);assert.deepEqual(await r.json(),{erreur:'Le rendu réaliste n’est pas encore activé : il manque la clé Gemini dans Render.',cas:'cle'});assert.equal(b.appels.length,0)}
});
test('Refus, attente, réponse vide : le bon message, une seule demande, et la clé nulle part',async t=>{
 const fuite={error:{code:CLE,message:'API key not valid: '+CLE,status:CLE}},texte=o=>JSON.stringify(o)+CLE;
 const cas=[
  ['refus',()=>json(fuite,400)],['refus',()=>json(fuite,401)],['refus',()=>json({error:{status:'PERMISSION_DENIED',message:CLE}},403)],['refus',()=>json({error:{status:'RESOURCE_EXHAUSTED'}},429)],['refus',()=>json('pas du json '+CLE,404)],
  ['attente',()=>json(fuite,500)],['attente',()=>json('surcharge '+CLE,503)],['attente',()=>json(fuite,504)],['attente',()=>json(fuite,408)],['attente',()=>{throw TypeError('fetch failed '+CLE)}],
  ['attente',o=>new Promise((_,non)=>o.signal.addEventListener('abort',()=>non(o.signal.reason)))],
  ['attente',()=>({ok:true,status:200,json:async()=>{throw TypeError('terminated '+CLE)}})],
  ['vide',()=>json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'Je ne peux pas. '+CLE}]}]})],['vide',()=>json({status:'failed',steps:[]})],['vide',()=>json({})],['vide',()=>json('illisible')],['vide',()=>json(null)],
  ['vide',()=>json({steps:[{type:'model_output',content:[image(Buffer.from('<svg>'+CLE+'</svg>'),'image/svg+xml')]}]})],['vide',()=>json({steps:[{type:'thought',content:[image(JPEG)]}]})]
 ];
 const messages={refus:'Gemini a refusé la demande. Vérifie ta clé et ton crédit sur ton compte Google.',attente:'Gemini ne répond pas. Réessaie dans quelques minutes.',vide:'Gemini n’a pas rendu d’image. Réessaie, ou change légèrement de vue.'};
 for(const [i,[attendu,faux]] of cas.entries()){
  const b=await banc(t,faux,{delai:80}),r=await b.envoyer(),corps=await r.text(),nom=attendu+' '+i;
  assert.equal(r.status,503,nom);assert.deepEqual(JSON.parse(corps),{erreur:messages[attendu],cas:attendu},nom);assert.equal(b.appels.length,1,nom+' : rien n’est relancé');
  assert.ok(!texte([corps,[...r.headers]]).slice(0,-CLE.length).includes(CLE),nom+' : réponse');assert.equal(b.lignes.length,1,nom);assert.ok(!b.lignes[0].includes(CLE),nom+' : journal');
 }
 assert.equal(R.DELAI,180000,'trois minutes au plus');
});
test('Une demande venue d’un autre site est refusée, sans appel payant',async t=>{
 const b=await banc(t,()=>json(reussite)),hote=b.base.slice(7);
 for(const tetes of [{Origin:'https://ailleurs.example'},{Origin:'null'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site',Origin:b.base},{Origin:'http://'+hote+'.ailleurs.example'}])assert.equal((await b.envoyer(JPEG,{tetes})).status,403,JSON.stringify(tetes));
 assert.equal(b.appels.length,0);assert.equal((await b.envoyer(JPEG,{tetes:{Origin:b.base,'Sec-Fetch-Site':'same-origin'}})).status,200);
});
test('Seulement une image JPEG ou PNG de 10 Mo au plus',async t=>{
 const b=await banc(t,()=>json(reussite)),non=async(status,...a)=>{const r=await b.envoyer(...a);assert.equal(r.status,status);assert.ok((await r.json()).erreur)};
 await non(415,JPEG,{type:'application/json'});await non(415,JPEG,{type:'text/plain'});await non(415,JPEG,{type:'image/svg+xml'});await non(415,Buffer.from('<svg></svg>'));await non(415,PNG);await non(415,Buffer.alloc(0));
 for(const q of ['','format=16:9','taille=2K','format=21:9&taille=2K','format=16:9&taille=8K','format=16:9&taille='])await non(422,JPEG,{q});
 const plein=n=>Buffer.concat([JPEG,Buffer.alloc(n-JPEG.length)]);await non(413,plein(R.POIDS_MAX+1));assert.equal(b.appels.length,0);
 assert.equal((await b.envoyer(plein(R.POIDS_MAX))).status,200);assert.equal(b.appels.length,1);
});
test('La route demande toujours l’accès à la Maquette 3D, même sur le site public',()=>{
 const e={...process.env};process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 const code=headers=>{let c=200;const ok=auth.allow({url:'/api/maquette-3d/rendu-realiste?format=16:9&taille=2K',method:'POST',headers},{writeHead:x=>{c=x},setHeader(){},end(){}});return ok?200:c};
 try{assert.equal(code({}),401);assert.equal(code({authorization:'Basic '+Buffer.from('atlas-prive:faux').toString('base64')}),401);assert.equal(code({authorization:'Basic '+Buffer.from('atlas-prive:secret-de-test-assez-long').toString('base64')}),200)}
 finally{for(const k of ['ATLAS_PUBLIC_ACCESS','ATLAS_PRIVE_MOT_DE_PASSE'])if(e[k]===undefined)delete process.env[k];else process.env[k]=e[k]}
});
test('Dans le serveur : la route vient après le contrôle d’accès, et seulement en envoi',()=>{
 const code=fs.readFileSync('server.js','utf8'),acces=code.indexOf('if(!privateAccess.allow(req,res))return;'),route=code.indexOf("if(req.method==='POST'&&url.pathname==='/api/maquette-3d/rendu-realiste')return require('./maquette-3d-rendu').repondre(req,res,url);");
 assert.ok(acces>0&&route>acces);assert.equal(code.split('/api/maquette-3d/rendu-realiste').length,2);
});
