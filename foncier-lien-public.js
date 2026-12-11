'use strict';

const dns=require('node:dns').promises;
const https=require('node:https');
const {isIP}=require('node:net');
const {Readable}=require('node:stream');
const ipaddr=require('ipaddr.js');

// Les portails connus sont des origines fixes. Les domaines des autres agences
// passent par la résolution vérifiée ci-dessous à chaque nouvelle connexion.
const portals=new Set('leboncoin.fr seloger.com bienici.com ouestfrance-immo.com logic-immo.com immobilier.notaires.fr immonot.com pap.fr orpi.com iadfrance.fr century21.fr laforet.com nestenn.com safti.fr optimhome.com capifrance.fr foncia.com guy-hoquet.com squarehabitat.fr era-immobilier.com human-immobilier.fr efficity.com proprietes-privees.com'.split(' '));
const hostname=u=>u.hostname.toLowerCase().replace(/^www\./,'');
const invalid=()=>Object.assign(Error('Utilisez le lien HTTPS public d’une annonce individuelle.'),{status:422});
function safeUrl(input){
 let u;
 try{u=new URL(String(input||'').trim())}catch{throw invalid()}
 const h=hostname(u);
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.href.length>4096||isIP(h)||!h.includes('.')||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(h)||
    /(?:^|\.)(?:localhost|local|internal|test|invalid|lan|home|onion|intranet)$/.test(h)||
    [...portals].some(p=>('.'+h+'.').includes('.'+p+'.')&&h!==p&&!h.endsWith('.'+p)))throw invalid();
 u.hash='';
 for(const key of [...u.searchParams.keys()])if(/^(?:utm_.+|fbclid|gclid|msclkid)$/i.test(key))u.searchParams.delete(key);
 if(u.pathname==='/'&&!u.search)throw invalid();
 return u;
}
function publicAddress(s){
 if(!isIP(s))return false;
 const a=ipaddr.parse(s);
 return a.range()==='unicast' && (a.kind()==='ipv4'||a.match(ipaddr.parse('2000::'),3));
}
async function publicFetch(u,options){
 if(portals.has(hostname(u)))return fetch(u,options);
 // La socket utilise exclusivement l'adresse validée. TLS vérifie le nom d'origine.
 const signal=options.signal;
 let abort;
 const aborted=new Promise((_,reject)=>{
  abort=()=>reject(signal.reason);
  if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
 });
 let answers;
 try{answers=await Promise.race([dns.lookup(u.hostname,{all:true,verbatim:true}),aborted])}
 finally{signal.removeEventListener('abort',abort)}
 if(options.signal?.aborted)throw options.signal.reason;
 if(!answers.length||answers.some(a=>!publicAddress(a.address)))throw invalid();
 const address=answers.find(a=>a.family===4)||answers[0];
 return new Promise((resolve,reject)=>{
  const req=https.get(u,{agent:false,autoSelectFamily:false,family:address.family,
   signal:options.signal,headers:{...options.headers,'Accept-Encoding':'identity'},
   lookup:(_hostname,opts,cb)=>opts.all?cb(null,[address]):cb(null,address.address,address.family)
  },res=>{
   const headers=new Headers();
   for(const [k,v] of Object.entries(res.headers))if(typeof v==='string')headers.set(k,v);
   resolve({ok:res.statusCode>=200&&res.statusCode<300,status:res.statusCode,headers,body:Readable.toWeb(res)});
  });
  req.once('error',reject);
 });
}
module.exports={safeUrl,publicFetch,publicAddress,hostname};
