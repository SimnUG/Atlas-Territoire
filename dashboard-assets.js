'use strict';
// Les statistiques publiques du Focus sont déjà dans le dépôt. Seuls les
// nombres nécessaires aux premiers indicateurs voyagent avec la page.
const fs=require('node:fs'),path=require('node:path');
const {gzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'public');
const assets=new Map();
let page;
function put(url,raw,type){
 const hash=createHash('sha256').update(raw).digest('hex').slice(0,20);
 assets.set(url,{raw,type,hash});
 return hash;
}
function dashboard(){
 if(page)return;
 const html=fs.readFileSync(path.join(root,'dashboard.html'),'utf8');
 const versioned=html.replace(/(src|href)="(\/[\w-]+\.(js|css))"/g,(match,attr,url,ext)=>{
  const filename=path.join(root,url);
  if(!fs.existsSync(filename))return match;
  const hash=put(url,fs.readFileSync(filename),ext==='css'?'text/css':'application/javascript');
  return attr+'="'+url+'?atlas='+hash+'"';
 });
 let quick={};
 try{quick=require('./focus-commune').reperes()}
 catch(e){console.warn('Atlas : repères communaux indisponibles',e.message)}
 const data=JSON.stringify(quick).replaceAll('<','\\u003c');
 put('/dashboard.html',Buffer.from(versioned.replace('<!-- atlas-reperes -->',
   '<script type="application/json" id="atlasReperes">'+data+'</script>')),'text/html; charset=utf-8');
 page=true;
}
function serve(req,res,url){
 if(!['GET','HEAD'].includes(req.method))return false;
 const html=url.pathname==='/dashboard.html';
 if(!html&&!url.searchParams.has('atlas'))return false;
 dashboard();
 const asset=assets.get(url.pathname);
 if(!asset||!html&&asset.hash!==url.searchParams.get('atlas'))return false;
 const etag='W/"'+asset.hash+'"';
 const headers={'Content-Type':asset.type,'X-Content-Type-Options':'nosniff',
  'Cache-Control':html?'private, no-cache, must-revalidate':'private, max-age=31536000, immutable',
  'ETag':etag,'Vary':'Accept-Encoding'};
 if(req.headers['if-none-match']===etag){
  res.writeHead(304,headers);res.end();return true;
 }
 const gzip=(req.headers['accept-encoding']||'').split(',').some(v=>/^\s*gzip\s*(;\s*q=(?:1(?:\.0+)?|0?\.\d*[1-9]\d*))?\s*$/i.test(v));
 if(gzip){
  asset.zipped??=gzipSync(asset.raw,{level:4});
  headers['Content-Encoding']='gzip';
 }
 const body=gzip?asset.zipped:asset.raw;
 headers['Content-Length']=body.length;
 res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);return true;
}
module.exports={serve};
