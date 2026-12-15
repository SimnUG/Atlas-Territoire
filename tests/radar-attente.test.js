'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync(require.resolve('../public/recherche-parcelles-pilote.js'),'utf8');
const lien='https://www.leboncoin.fr/ad/ventes_immobilieres/123456789';
const attente={statut:'indexation_en_cours',retry_after_s:120};
const annonce={statut:'lecture_partielle',source:'Fluximmo',apprentissage:false,champs:{commune:'Nesmy',surface_terrain:880,type_bien:'maison'}};
const tour=()=>new Promise(resolve=>setImmediate(resolve));

function radar(reponses,base){
 const elements={},timers=new Map(),appels=[],recherches=[],retours=[];
 const element=()=>({dataset:{},children:[],options:[],validity:{valid:true},value:'',classList:{add(){},remove(){}},
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
  setAttribute(n,v){this[n]=v},removeAttribute(n){delete this[n]},hasAttribute(n){return n in this},
  querySelectorAll:()=>[],querySelector:element,insertBefore(){},add(){},reset(){},focus(){},showModal(){},close(){}});
 const $=id=>elements[id]??=element();
 for(const [id,k] of Object.entries({type:'type_bien',surface:'surface_terrain',dpe:'classe_dpe',ges:'classe_ges'}))$(id).dataset.field=k;
 $('surface').type='number';$('manual').dataset.entry='manual';$('listing').value=lien;
 const document={body:element(),getElementById:$,createElement:element,querySelector:$,
  querySelectorAll:s=>s==='[data-field]'?[$('type'),$('surface'),$('dpe'),$('ges')]:s==='[data-entry]'?[$('manual')]:[]};
 const stockage=()=>{const valeurs=new Map();return {getItem:k=>valeurs.get(k),setItem:(k,v)=>valeurs.set(k,v)}};
 const localStorage=stockage();
 const window={AtlasFacade:{create:()=>({select(){},clear(){}}),target:()=>null},
  AtlasApprentissage:require('../public/foncier-apprentissage'),
  AtlasRetours:{voir:()=>retours.push('vue'),choisir:()=>retours.push('choix'),politique:()=>retours.push('profil'),
   bilan:()=>({sessions:new Map()}),etat:()=>({stockageLocal:true})}};
 if(base)window.AtlasVeille={creer:()=>base};
 const fetch=async (url,init)=>{
  if(url==='/api/foncier-communes')return Response.json({items:[{nom:'Nesmy',code:'85160',cp:['85310']}]});
  if(url==='/api/recherche-fonciere/extraction'){
   appels.push({body:JSON.parse(init.body),signal:init.signal});
   const data=await reponses.shift();
   return data instanceof Response?data:Response.json(data);
  }
  recherches.push(JSON.parse(init.body));
  const id='85160000AC0123';
  return Response.json({total:1,candidats:[{id,parcelles:[id],diagnostics:[],divergents:[],concordants:[],manquants:[],preuves:[]}]});
 };
 vm.runInNewContext(script,{document,window,localStorage,sessionStorage:stockage(),fetch,AbortController,AbortSignal,
  URL,URLSearchParams,crypto,Option:function(){},matchMedia:()=>({matches:false}),
  setTimeout:(f,ms)=>{timers.set(f,ms);return f},clearTimeout:f=>timers.delete(f)});
 const relancer=async()=>{
  assert.deepEqual([...timers.values()],[120000]);
  const f=timers.keys().next().value;timers.delete(f);f();await tour();
 };
 return {$,appels,recherches,retours,relancer,timers,localStorage};
}

test('Une seule analyse relance le même lien au délai annoncé et permet une confirmation locale hors apprentissage',async()=>{
 const {$,appels,recherches,retours,relancer,localStorage}=radar([attente,annonce]);
 const analyse=$('readLink').onclick();await tour();
 $('listing').onkeydown({key:'Enter',preventDefault(){}});
 assert.equal(appels.length,1);assert.equal($('readLink').disabled,true);
 await relancer();await analyse;
 assert.deepEqual(appels.map(a=>a.body),[{url:lien},{url:lien}]);
 assert.equal(recherches[0].surface_terrain,880);assert.equal(recherches[0].retour_classement,null);
 assert.equal($('chips').children[0].textContent,'Annonce via Fluximmo');
 await $('lotOk').onclick();
 assert.equal($('lotOk')['aria-pressed'],'true');
 const [dossier]=JSON.parse(localStorage.getItem('atlas.parcelles.dossiers.2'));
 assert.equal(dossier.lotLocal,'85160000AC0123');assert.equal(dossier.cleRetour,null);
 await $('recent').onclick();$('records').children[0].onclick();await tour();
 assert.equal($('lotOk')['aria-pressed'],'true');
 await $('lotOk').onclick();$('sort').onchange();await tour();
 assert.equal($('lotOk')['aria-pressed'],'false');assert.deepEqual(retours,[]);
});
test('Deux relances maximum, puis le lien reste éditable, sans demande de texte',async()=>{
 const {$,appels,recherches,relancer,timers}=radar([attente,attente,attente]);
 const analyse=$('readLink').onclick();await tour();
 await relancer();await relancer();await analyse;
 assert.equal(appels.length,3);assert.equal(timers.size,0);assert.equal(recherches.length,0);
 assert.equal($('readLink').disabled,false);assert.match($('extractStatus').textContent,/même lien/);
});
test('Changer de lien, de mode, arrêter ou réinitialiser supprime la relance',async()=>{
 for(const annuler of [$=>$('listing').oninput(),$=>$('manual').onclick(),$=>$('reset').onclick(),$=>$('extractStatus').children.at(-1).onclick()]){
  const {$,appels,recherches,timers}=radar([attente]);
  const analyse=$('readLink').onclick();await tour();
  annuler($);await analyse;
  assert.equal(timers.size,0);assert.equal(appels.length,1);assert.ok(appels[0].signal.aborted);assert.deepEqual(recherches,[]);
 }
});
test('Une réponse de la précédente annonce, même tardive, ne lance aucune recherche',async()=>{
 let finir;
 const {$,appels,recherches,timers}=radar([new Promise(res=>{finir=res})]);
 const analyse=$('readLink').onclick();await tour();
 assert.ok([...timers.values()][0]>55000);
 $('listing').value=lien+'0';$('listing').oninput();finir(annonce);await analyse;
 assert.ok(appels[0].signal.aborted);assert.equal(timers.size,0);assert.deepEqual(recherches,[]);
});
test('Un échec de lecture Leboncoin conserve le mode lien, sans basculer en saisie de texte',async()=>{
 for(const resultat of [{statut:'lecture_indisponible'},Response.json({erreur:'Annonce introuvable'},{status:422})]){
  const {$,recherches}=radar([resultat]);
  $('listing').oninput();await $('readLink').onclick();
  assert.equal($('textBox').hidden,true);assert.equal($('urlBox').hidden,false);assert.equal($('listing').value,lien);
  assert.deepEqual(recherches,[]);
 }
});

test('Une fiche locale récente pour ce numéro lance le Radar sans relire le portail ni Fluximmo',async()=>{
 const base={bilan:async()=>({actives:1,a_verifier:0}),
  lire:async url=>url===lien?{...annonce,locale_veille:true}:null,noter:async()=>assert.fail('Pas de réécriture')};
 const {$,appels,recherches}=radar([],base);
 await $('readLink').onclick();
 assert.equal(appels.length,0);
 assert.equal(recherches[0].surface_terrain,880);
 assert.equal($('chips').children[0].textContent,'Fiche de ce navigateur');
});
test('Un lien absent de la base conserve le parcours de lecture, sans écrasement par une erreur',async()=>{
 const writes=[];
 const base={bilan:async()=>({actives:0,a_verifier:0}),lire:async()=>null,noter:async(url,data)=>writes.push([url,data.statut])};
 const {$,appels,recherches}=radar([annonce],base);
 await $('readLink').onclick();
 assert.deepEqual(writes,[[lien,'lecture_partielle']]);assert.equal(appels.length,1);
 assert.equal(recherches.length,1);
});
