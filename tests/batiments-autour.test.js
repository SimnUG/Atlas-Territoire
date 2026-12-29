'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const bdnb=require('../batiments-bdnb');
const ligne=(n,code='85191')=>({batiment_groupe_id:'bdnb-bg-'+n,code_commune_insee:code,latitude:46.67,longitude:-1.43});
async function avec(repondre,faire){const f=global.fetch;global.fetch=repondre;const w=console.warn;console.warn=()=>{};try{return await faire()}finally{global.fetch=f;console.warn=w}}
test('Lambert 93 : point d’origine et mairie connue',()=>{
 const o=bdnb.versLambert93(3,46.5);assert.ok(Math.abs(o.x-700000)<.05&&Math.abs(o.y-6600000)<.05);
 const p=bdnb.versLambert93(2.3522,48.8566);assert.ok(Math.abs(p.x-652469)<5&&Math.abs(p.y-6862035)<5,JSON.stringify(p));
});
test('Bâtiments : carré de 500 mètres, quatre pages, voisin d’une autre commune gardé',async()=>{
 const urls=[];
 const d=await avec(async u=>{u=new URL(String(u));urls.push(u);const o=Number(u.searchParams.get('offset'));
  const n=o<20?10:o===20?3:0;return {ok:true,json:async()=>Array.from({length:n},(_,i)=>ligne(o+i,i===0?'85155':'85191'))}},
  ()=>bdnb.autour(-1.4264,46.6705));
 const q=urls[0].searchParams;
 assert.match(urls[0].pathname,/batiment_groupe_complet\/bbox$/);
 assert.equal(q.get('xmax')-q.get('xmin'),500);assert.equal(q.get('ymax')-q.get('ymin'),500);assert.equal(q.get('limit'),'10');
 assert.equal(urls.length,4);assert.equal(d.batiments.length,23);assert.equal(d.suite,null);assert.equal(d.exhaustif,true);
 assert.ok(d.batiments.some(b=>b.code_insee==='85155'));
});
test('Bâtiments : une page perdue se dit, sans message technique',async()=>{
 const d=await avec(async u=>Number(new URL(String(u)).searchParams.get('offset'))===10?{ok:false,status:500}:{ok:true,json:async()=>Array.from({length:10},(_,i)=>ligne(String(u)+i))},
  ()=>bdnb.autour(-1.5,47.2));
 assert.equal(d.exhaustif,false);assert.equal(d.suite,40);assert.doesNotMatch(JSON.stringify(d),/HTTP/);
 await assert.rejects(avec(async()=>({ok:false,status:500}),()=>bdnb.autour(-1.6,47.2)),e=>!/HTTP|500/.test(e.message));
 await assert.rejects(bdnb.autour('x',47),e=>e.status===400);
});
