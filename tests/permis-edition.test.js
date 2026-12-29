'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const sitadel=require('../permis-sitadel');
const CSV='COMM;Type_DAU;Num_DAU;Etat_DAU;DATE_REELLE_AUTORISATION;NB_LGT_TOT_CREES\n85191;PC;PC1;2;2025-02-20;7';
// Remplace l'horloge et le ministère le temps d'un essai.
async function essai(date,repondre,action){
 const vrais={fetch:global.fetch,now:Date.now},demandes=[];
 sitadel.oublier();
 Date.now=()=>Date.parse(date);
 global.fetch=async input=>{
  const u=new URL(String(input)),voie=/\/(csv|rows)$/.exec(u.pathname)?.[1]||'fiche';
  demandes.push({voie,millesime:u.searchParams.get('millesime'),pageSize:u.searchParams.get('pageSize')});
  const r=repondre(voie,u);
  if(typeof r==='number')return {ok:false,status:r,text:async()=>'refus'};
  return voie==='csv'?{ok:true,arrayBuffer:async()=>new TextEncoder().encode(r).buffer}:{ok:true,json:async()=>r};
 };
 try{return await action(demandes)}
 finally{global.fetch=vrais.fetch;Date.now=vrais.now;sitadel.oublier()}
}
const fiche=(millesime,date_diffusion)=>voie=>voie==='fiche'?{millesime,date_diffusion}:CSV;
test('Édition déposée mais encore fermée : la précédente est demandée et annoncée',()=>
 essai('2026-12-29T10:00:00Z',fiche('2026-12','2026-12-30T07:45:00+01:00'),async demandes=>{
  const d=await sitadel.permits('85191');
  assert.equal(d.edition,'2026-11');assert.equal(d.jusquau,'2026-10-31');assert.equal(d.dossiers.length,1);
  assert.deepEqual(demandes.map(x=>x.voie),['fiche','csv']);
  assert.equal(demandes[1].millesime,'2026-11');
 }));
test('Édition ouverte : elle est utilisée dès sa diffusion',()=>
 essai('2026-12-30T07:00:00Z',fiche('2026-12','2026-12-30T07:45:00+01:00'),async()=>
  assert.deepEqual(await sitadel.editionPubliee(),{millesime:'2026-12',jusquau:'2026-11-30'})));
test('Une édition fermée est relue dès l’heure de son ouverture',()=>
 essai('2026-12-30T06:30:00Z',fiche('2026-12','2026-12-30T07:45:00+01:00'),async()=>{
  assert.equal((await sitadel.editionPubliee()).millesime,'2026-11');
  Date.now=()=>Date.parse('2026-12-30T06:46:00Z');
  assert.equal((await sitadel.editionPubliee()).millesime,'2026-12');
 }));
test('Passage d’une année à l’autre',()=>
 essai('2027-01-20T10:00:00Z',fiche('2027-01','2027-01-28T07:45:00+01:00'),async()=>
  assert.deepEqual(await sitadel.editionPubliee(),{millesime:'2026-12',jusquau:'2026-11-30'})));
test('Fiche illisible : sans édition, puis les deux mois précédents',()=>
 essai('2027-01-10T10:00:00Z',(voie,u)=>voie==='fiche'?500:u.searchParams.get('millesime')==='2026-11'?CSV:400,async demandes=>{
  const d=await sitadel.permits('85191');
  assert.equal(d.edition,'2026-11');
  assert.deepEqual([...new Set(demandes.slice(1).map(x=>x.millesime))],[null,'2026-12','2026-11']);
  assert.ok(demandes.filter(x=>x.voie==='rows').every(x=>x.pageSize==='100'));
 }));
test('Panne complète : une erreur, jamais une commune sans permis',()=>
 essai('2026-12-29T10:00:00Z',voie=>voie==='fiche'?{millesime:'2026-11'}:503,()=>
  assert.rejects(sitadel.permits('85191'),/Sitadel inaccessible/)));
