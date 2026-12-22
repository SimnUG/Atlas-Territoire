'use strict';
// Une base locale par commune. Les fichiers contiennent uniquement des données
// publiques, jamais les critères, URL, annotations ou recherches des utilisateurs.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path');
const {Readable,Transform}=require('node:stream');
const {createGunzip}=require('node:zlib');
const {createInterface}=require('node:readline');
const {pipeline}=require('node:stream/promises');
const root=path.join(__dirname,'.foncier');
const version='v2',ttl=7*86400000;
function file(code){
 if(!/^(44|85)\d{3}$/.test(code))throw Error('Commune hors périmètre.');
 return path.join(root,version+'-'+code+'.sqlite');
}
function bounds(geometry){
 let w=180,s=90,e=-180,n=-90;
 const rings=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 for(const poly of rings)for(const ring of poly)for(const [x,y] of ring){
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)throw Error('Coordonnées cadastrales invalides');
  w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y);
 }
 if(w>=e||s>=n)throw Error('Géométrie cadastrale dégénérée');
 return [w,s,e,n];
}
function gcd(a,b){while(b)[a,b]=[b,a%b];return a}
// Une arête est représentée par sa droite orientée de manière canonique
// et son intervalle. Une subdivision en deux segments reste détectable.
function segments(geom,store){
 const polygons=geom.type==='Polygon'?[geom.coordinates]:geom.coordinates;
 for(const poly of polygons)for(const ring of poly)for(let k=1;k<ring.length;k++){
  const [x0,y0]=ring[k-1],[x1,y1]=ring[k];
  const a=Math.round((x0+2)*1e7),b=Math.round((y0-47)*1e7),
        c=Math.round((x1+2)*1e7),d=Math.round((y1-47)*1e7);
  let u=c-a,v=d-b;
  const g=gcd(Math.abs(u),Math.abs(v));if(!g)continue;
  u/=g;v/=g;if(u<0||(!u&&v<0)){u=-u;v=-v}
  const h=u*b-v*a;
  if(!Number.isSafeInteger(h))continue;
  const horiz=Math.abs(u)>Math.abs(v),i=horiz?a:b,j=horiz?c:d;
  store([u,v,h].join('/'),Math.min(i,j),Math.max(i,j),
   Math.hypot(u*.011132*Math.cos(y0*Math.PI/180),v*.011113)/Math.max(Math.abs(u),Math.abs(v)));
 }
}
function create(db){
 db.exec('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA temp_store=FILE; PRAGMA cache_size=-6000;');
 db.exec("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);"+
  "CREATE TABLE parcelle(id TEXT UNIQUE NOT NULL,m REAL,x REAL,y REAL,geo TEXT);"+
  "CREATE VIRTUAL TABLE zone USING rtree(n,w,e,s,h);"+
  "CREATE TABLE voisin(a INTEGER,b INTEGER,metres REAL,PRIMARY KEY(a,b)) WITHOUT ROWID;");
}
function insert(db,code){
 const stmt=db.prepare('INSERT INTO parcelle VALUES(?,?,?,?,?)'),box=db.prepare('INSERT INTO zone VALUES(?,?,?,?,?)');
 return f=>{
  const id=String(f.properties?.id||f.properties?.idu||f.id||''),m=Number(f.properties?.contenance);
  if(!/^[A-Z0-9]{14}$/.test(id)||!id.startsWith(code)||!['Polygon','MultiPolygon'].includes(f.geometry?.type))throw Error('Format cadastral inattendu.');
  const [w,s,e,n]=bounds(f.geometry);
  const rec=stmt.run(id,m>0&&Number.isFinite(m)?m:null,(w+e)/2,(s+n)/2,JSON.stringify(f.geometry));
  box.run(rec.lastInsertRowid,w,e,s,n);
 };
}
function neighbours(db){
 if(db.prepare("SELECT v FROM meta WHERE k='voisinage'").get())return;
 // Le tri sur disque évite de conserver toutes les arêtes d'une grande ville en mémoire.
 db.exec("PRAGMA temp_store=FILE; PRAGMA temp.cache_size=-4096; CREATE TEMP TABLE segment(k TEXT,lo INTEGER,hi INTEGER,p INTEGER,r REAL); BEGIN");
 try{
  const add=db.prepare("INSERT INTO segment VALUES(?,?,?,?,?)");
  for(const a of db.prepare("SELECT rowid,geo FROM parcelle WHERE m>0").iterate()){
   segments(JSON.parse(a.geo),(k,lo,hi,r)=>add.run(k,lo,hi,a.rowid,r));
  }
  const link=db.prepare('INSERT INTO voisin VALUES(?,?,?) ON CONFLICT(a,b) DO UPDATE SET metres=metres+excluded.metres');
  let last='',open=[];
  for(const x of db.prepare('SELECT * FROM segment ORDER BY k,lo').iterate()){
   if(x.k!==last){last=x.k;open=[]}
   else open=open.filter(y=>y.hi>x.lo);
   for(const y of open){
    const len=(Math.min(x.hi,y.hi)-x.lo)*x.r;
    if(x.p!==y.p&&len>.05)link.run(Math.min(x.p,y.p),Math.max(x.p,y.p),len);
   }
   open.push(x);
  }
  db.exec("CREATE INDEX voisin_b ON voisin(b); INSERT INTO meta VALUES('voisinage','1'); COMMIT");
 }catch(e){db.exec('ROLLBACK');throw e}
 finally{db.exec('DROP TABLE IF EXISTS temp.segment')}
}
function cap(limit){
 let total=0;
 return new Transform({transform(chunk,_,cb){total+=chunk.length;cb(total>limit?Error('Archive trop volumineuse.'):null,chunk)}});
}
async function ingest(db,code,response){
 if(!response.ok||!response.body)throw Error('Cadastre HTTP '+response.status);
 const raw=Readable.fromWeb(response.body),input=cap(155*1024*1024);
 const pipe=pipeline(raw,cap(36*1024*1024),...(response.headers.get('content-encoding')==='gzip'?[]:[createGunzip()]),input);
 pipe.catch(()=>{});
 const push=insert(db,code);
 let count=0,started=false,finished=false;
 db.exec('BEGIN');
 try{
  for await(let line of createInterface({input,crlfDelay:Infinity})){
   line=line.trim();
   if(!started){const start=line.match(/"features"\s*:\s*\[/);if(!start)continue;line=line.slice(start.index+start[0].length).trim();started=true}
   if(/\]\s*\}\s*$/.test(line)&&!line.endsWith('}}')){
    const candidate=line.replace(/\]\s*\}\s*$/,'').trim();
    if(!candidate||candidate.endsWith('}')){finished=true;line=candidate}
   }
   line=line.replace(/^,|,$/g,'').trim();if(!line)continue;
   if(line.length>4e6)throw Error('Structure cadastrale non reconnue');
   const f=JSON.parse(line);
   push(f);if(++count>150000)throw Error('Commune très étendue');
  }
  await pipe;
  if(!started||!finished||!count)throw Error('Archive cadastrale incomplète.');
  db.exec('CREATE INDEX surfaces ON parcelle(m); COMMIT');
  return count;
 }catch(e){raw.destroy();db.exec('ROLLBACK');throw e}
}
function connect(name){
 const db=new DatabaseSync(name);
 db.exec("PRAGMA cache_size=-5600; PRAGMA busy_timeout=3000; PRAGMA synchronous=NORMAL");
 return db;
}
function purge(keep){
 let sum=0;
 const files=fs.readdirSync(root).filter(x=>/^v\d+-\d{5}\.sqlite$/.test(x)).map(n=>({n:path.join(root,n),s:fs.statSync(path.join(root,n))}));
 for(const f of files.sort((a,b)=>b.s.atimeMs-a.s.atimeMs)){
  sum+=f.s.size;
  if(sum>525e6&&f.n!==keep)try{fs.unlinkSync(f.n)}catch{}
 }
}
async function prepare(code,{edges=false,fetcher=fetch,signal=AbortSignal.timeout(32000)}={}){
 const name=file(code);fs.mkdirSync(root,{recursive:true});
 let stale=false;
 if(!fs.existsSync(name)||Date.now()-fs.statSync(name).mtimeMs>ttl){
  const temp=name+'.'+process.pid+'.tmp';let db;
  try{
   fs.rmSync(temp,{force:true});db=connect(temp);create(db);
   const url='https://cadastre.data.gouv.fr/data/etalab-cadastre/latest/geojson/communes/'+code.slice(0,2)+'/'+code+'/cadastre-'+code+'-parcelles.json.gz';
   const r=await fetcher(url,{signal,headers:{'accept-encoding':'identity'}});
   const count=await ingest(db,code,r);
   const meta={code,count:String(count),source:r.url||url,charge:new Date().toISOString().slice(0,10),version:r.url?.match(/\/(20\d\d-\d\d-\d\d)\//)?.[1]||r.headers.get('last-modified')||''};
   for(const [k,v] of Object.entries(meta))db.prepare('INSERT INTO meta VALUES(?,?)').run(k,v);
   if(edges)neighbours(db);
   db.close();db=null;fs.renameSync(temp,name);purge(name);
  }catch(e){
   db?.close();fs.rmSync(temp,{force:true});if(!fs.existsSync(name))throw e;stale=true;
  }
 }
 return {...ouvrir(name,code,edges),stale};
}
function ouvrir(name,code,edges){
 const db=connect(name);
 try{
  if(edges)neighbours(db);
  const meta=Object.fromEntries(db.prepare('SELECT * FROM meta').all().map(row=>[row.k,row.v]));
  if(meta.code!==code||!Number(meta.count))throw Error('Index non conforme');
  return {db,meta};
 }catch(e){db.close();throw e}
}
// Index déjà présent sur le serveur, sans aucun téléchargement. null s'il n'y en a pas.
function local(code){
 const name=file(code);
 if(!fs.existsSync(name))return null;
 try{return {...ouvrir(name,code,false),stale:Date.now()-fs.statSync(name).mtimeMs>ttl}}catch{return null}
}
function shape(db,id){
 const r=db.prepare('SELECT id,m,geo FROM parcelle WHERE id=?').get(id);
 return r?{id,surface_m2:r.m,geometry:JSON.parse(r.geo)}:null;
}
module.exports={prepare,local,shape,neighbours,segments,create,insert,ingest,bounds};
