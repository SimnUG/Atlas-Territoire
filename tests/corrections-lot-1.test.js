'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const rpls=require('../social-rpls');
const permis=require('../permis-sitadel');
const noms=require('../communes-noms');
const auth=require('../site-auth');

test('Parc social : les situations d’occupation totalisent le parc communal',()=>{
 const d=rpls.social('44109').occupation;
 assert.equal(d.association,929);
 assert.equal(d.vacants,1869);
 assert.equal(d.vacants_pct,4.6);
 assert.equal(d.association_pct,2.3);
 assert.ok(Math.abs(d.occupied_pct+d.vacants_pct+d.association_pct-100)<0.11);
 const ecarts=[];
 for(const code of Object.keys(rpls.load().communes)){
  if(!/^(?:44|85)/.test(code))continue;
  const c=rpls.social(code);
  if(c.occupation.occupied_pct===null)continue;
  if(c.occupation.rows.reduce((s,r)=>s+(r.nombre||0),0)!==c.total)ecarts.push(code);
 }
 assert.deepEqual(ecarts,[]);
 // Très petit parc : détail non diffusé, donc vide et non « 0 % occupé ».
 const petit=rpls.social('44019');
 assert.equal(petit.total,9);
 assert.deepEqual([petit.occupation.occupied,petit.occupation.vacants,petit.occupation.vacants_pct],[null,null,null]);
});

const ligne=extra=>({COMM:'44109',TYPE_DAU:'PC',ETAT_DAU:'2',NB_LGT_TOT_CREES:31,
 DATE_REELLE_AUTORISATION:'2026-09-28',NUM_DAU:'0441092600126',...extra});
test('Permis : les accents encodés plusieurs fois sont restitués exactement',()=>{
 const cas={
  'DE LA LOUA\u00c3\u0082\u00c2\u008bTRIE':'DE LA LOUËTRIE',
  'DE LA LAA\u00c3\u0082\u00c2\u008fCITA\u00c3\u0082\u00c2\u0089':'DE LA LAÏCITÉ',
  'DE LA GUIBLINIA\u00c3\u0082\u00c2\u0088RE':'DE LA GUIBLINIÈRE'
 };
 for(const [recu,attendu] of Object.entries(cas))
  assert.equal(permis.normalize(ligne({ADR_LIBVOIE_TER:recu}),'44109').adresse,attendu);
 for(const correct of ['DE LA LAÏCITÉ','DE SAÃO PAULO','DU PETIT BLOTTEREAU'])
  assert.equal(permis.normalize(ligne({ADR_LIBVOIE_TER:correct}),'44109').adresse,correct);
});

test('Migrations : chaque commune d’origine porte son nom',async()=>{
 assert.equal(noms.nom('44162'),'Saint-Herblain');
 assert.equal(noms.nom('49007'),'Angers');
 assert.equal(noms.nom('99999'),null);
 const d=await require('../migrations-detail-insee').detail('44109');
 assert.equal(d.noms['44143'],'Rezé');
 const sansNom=Object.keys(d.profilsParOrigine).filter(c=>c!=='99999'&&!d.noms[c]);
 assert.deepEqual(sansNom,[]);
});

test('Programmation : la classe « 5 pièces ou plus » alimente les T5+ sans double compte',async t=>{
 const housing=require('../housing-data'),original=global.fetch;
 t.after(()=>{global.fetch=original});
 const etude=(code,classes)=>{
  global.fetch=async url=>{
   const principal=String(url).includes('DS_RP_LOGEMENT_PRINC');
   const observations=principal?Object.entries(classes).map(([NOR,value])=>({
    dimensions:{GEO:'2026-COM-'+code,OCS:'DW_MAIN',TDW:'_T',NOR,TIME_PERIOD:'2023',RP_MEASURE:'DWELLINGS'},
    measures:{OBS_VALUE_NIVEAU:{value}}})):[];
   return {ok:true,json:async()=>({observations})};
  };
  return housing.studyOne({code,type:'COM',year:2026});
 };
 const cumul=await etude('44109',{R1:24801,R2:42985,R3:44859,R4:28801,R_GE5:33037});
 assert.deepEqual(cumul.pieces.map(p=>[p.piece,p.valeur]).at(-1),['5 pièces ou plus',33037]);
 const detail=await etude('44184',{R4:10,R5:7,R6P:5,R_GE5:12});
 assert.deepEqual(detail.pieces.map(p=>p.piece),['4 pièces','5 pièces','6 pièces ou plus']);
});

test('Accès privé : fermé sans secret, ouvert avec le secret de l’environnement',t=>{
 const avant=process.env.ATLAS_PRIVE_MOT_DE_PASSE;
 t.after(()=>{if(avant===undefined)delete process.env.ATLAS_PRIVE_MOT_DE_PASSE;else process.env.ATLAS_PRIVE_MOT_DE_PASSE=avant});
 delete process.env.ATLAS_PRIVE_MOT_DE_PASSE;
 assert.equal(auth.configured(),false);
 assert.equal(auth.verify('atlas-prive',''),false);
 process.env.ATLAS_PRIVE_MOT_DE_PASSE='trop-court';
 assert.equal(auth.verify('atlas-prive','trop-court'),false);
 process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 assert.equal(auth.verify('atlas-prive','secret-de-test-assez-long'),true);
 assert.equal(auth.verify('atlas-prive','secret-de-test-assez-lonG'),false);
 assert.equal(auth.verify('autre','secret-de-test-assez-long'),false);
});

test('Interface : aucune note de conception visible',()=>{
 for(const file of ['atlas-real-panels.js','permis-reference.js','familles-reference.js']){
  const visible=fs.readFileSync('public/'+file,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
  assert.doesNotMatch(visible,/maquette|CTA rose/i,file);
 }
});
