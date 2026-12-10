'use strict';
// Lors d'un build Render, amorcer les villes les plus sollicitées.
// L'absence de réseau ou d'espace disque ne bloque pas le démarrage des études.
(async()=>{
 if(process.env.RENDER!=='true'&&!process.argv.includes('--verify'))return;
 const {prepare}=require('../foncier-index');
 const t=Date.now();
 const towns=require('../foncier-service').towns().then(r=>console.log('INDEX communes',r.items.length)).catch(()=>{});

 for(const code of ['44109','85081','44184','85191']){
  if(Date.now()-t>85000)break;
  const start=Date.now();
  try{
   const {db,meta}=await prepare(code,{edges:true,signal:AbortSignal.timeout(21000)});
   const count=Number(meta.count),relations=db.prepare('SELECT count(*) n FROM voisin').get().n;
   console.log('INDEX',code,count,relations,Date.now()-start+'ms',Math.round(process.memoryUsage().rss/1048576)+'Mo');
   db.close();if(count<100||relations<50)throw Error('Index incomplet');
  }catch(e){console.warn('INDEX différent',code,e.message);if(process.argv.includes('--verify'))process.exitCode=1}
 }
 await towns;
})().catch(e=>{console.warn('Initialisation différée',e.message);if(process.argv.includes('--verify'))process.exitCode=1});
