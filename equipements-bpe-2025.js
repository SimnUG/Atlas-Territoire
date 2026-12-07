'use strict';
/* Base permanente des équipements 2025, API Melodi de l'INSEE.
   Données communales réelles : aucun chiffre de démonstration ou extrapolé.
   2025 en géographie communale 2026 (GEO=2026-COM-code_insee).
*/
const SOURCE={nom:'INSEE — Base permanente des équipements 2025',millesime:2025,
 url:'https://www.insee.fr/fr/statistiques/8217527',
 nomenclature:'https://www.insee.fr/fr/metadonnees/source/fichier/BPE25_liste_hierarchisee_TYPEQU.html'};
const DOMAINS={
 A:{label:'Services pour les particuliers',color:'#223363'},
 B:{label:'Commerces',color:'#D70077'},
 C:{label:'Enseignement',color:'#4966FA'},
 D:{label:'Santé et action sociale',color:'#197F51'},
 E:{label:'Transports et déplacements',color:'#8061CD'},
 F:{label:'Sports, loisirs et culture',color:'#BE781E'},
 G:{label:'Tourisme',color:'#589FA6'}
};
// Codes vérifiés dans la nomenclature BPE 2025 (lien source ci-dessus).
const LABELS={
 A129:'Mairie',A206:'Bureau de poste',A208:'Agence postale',A301:'Réparation automobile et matériel agricole',
 A302:'Contrôle technique automobile',A303:'Location auto / utilitaires légers',A304:'École de conduite',
 A401:'Maçon',A402:'Plâtrier peintre',A403:'Menuisier charpentier serrurier',
 A404:'Plombier couvreur chauffagiste',A405:'Électricien',A406:'Entreprise générale du bâtiment',
 A501:'Coiffure',A502:'Vétérinaire',A503:'Agence de travail temporaire',
 A504:'Restaurant - restauration rapide',A505:'Agence immobilière',A506:'Pressing et laverie',
 A507:'Institut de beauté - onglerie',
 B103:'Grande surface de bricolage',B104:'Hypermarché ou grand magasin',
 B105:'Supermarché et magasin multi-commerce',B201:'Supérette',B202:'Épicerie',B204:'Boucherie charcuterie',
 B205:'Produits surgelés',B206:'Poissonnerie',B207:'Boulangerie-pâtisserie',B208:'Fruits et légumes',
 B209:'Commerce de boissons',B210:'Autres commerces alimentaires',
 B302:'Magasin de vêtements',B303:'Équipement du foyer',B324:'Librairie',B325:'Papeterie et presse',B326:'Station de recharge de véhicules électriques',
 C107:'École maternelle',C108:'École primaire',C109:'École élémentaire',C201:'Collège',
 C301:'Lycée général / technologique',C302:'Lycée professionnel',C303:'Lycée agricole',
 D265:'Médecin généraliste',D277:'Chirurgien dentiste',D278:'Sage-femme',
 D279:'Masseur kinésithérapeute',D280:'Pédicure-podologue',D281:'Infirmier',
 D282:'Orthophoniste',D283:'Orthoptiste',D302:'Laboratoire d’analyses médicales',D303:'Ambulance',
 E101:'Taxi / VTC',E102:'Aéroport',E107:'Gare nationale',E108:'Gare régionale',E109:'Gare locale',
 F101:'Bassin de natation',F102:'Boulodrome',F103:'Tennis',F106:'Centre équestre',
 F107:'Athlétisme',F108:'Terrain de golf',F109:'Parcours santé',F111:'Plateaux et terrains de jeux extérieurs',
 F113:'Terrains de grands jeux',F114:'Salles de combat',F116:'Salles non spécialisées',
 F118:'Sports nautiques',F119:'Bowling',F120:'Salles de remise en forme',F121:'Salles multisports / gymnases'
};
const ESSENTIALS=new Set(['A129','A206','A208','A504','B105','B201','B202','B207','C107','C108','C109','C201',
 'D265','D277','D281','D279','E107','E108','E109','F102','F103','F121']);
const CACHE=new Map(),TTL=12*3600*1000;
const isValid=code=>/^(44|85)[0-9]{3}$/.test(code||'');
const measurement=x=>x?.measures?.OBS_VALUE_NIVEAU?.value??x?.OBS_VALUE_NIVEAU??x?.measures?.OBS_VALUE?.value??null;
function parseObservations(rows,code){
 const found=new Map(),target='2026-COM-'+code;
 for(const row of rows){
  const d=row?.dimensions||row;
  const geo=String(d.GEO||'');
  if(geo!==target&&geo!=='COM-'+code)continue;
  if(String(d.TIME_PERIOD)!=='2025'||d.BPE_MEASURE!=='FACILITIES')continue;
  const type=String(d.FACILITY_TYPE||''),dom=String(d.FACILITY_DOM||type[0]);
  if(!/^[A-G][0-9]{3}$/.test(type)||!DOMAINS[dom]||dom!==type[0])continue;
  const value=Number(measurement(row));
  if(!Number.isFinite(value)||value<0||!Number.isInteger(value))continue;
  if(found.has(type)&&found.get(type).count!==value)throw Error('BPE : doublon incohérent pour '+type);
  found.set(type,{code:type,domain:dom,label:LABELS[type]||'Type '+type+' — nomenclature INSEE',count:value,
   essential:ESSENTIALS.has(type)});
 }
 const types=[...found.values()].sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
 if(!types.length)throw Error('Aucun dénombrement BPE 2025 validé pour cette commune');
 const domains=Object.entries(DOMAINS).map(([id,x])=>({
  id,label:x.label,color:x.color,count:types.filter(t=>t.domain===id).reduce((s,t)=>s+t.count,0),
  types:types.filter(t=>t.domain===id)
 }));
 return {statut:'disponible',code_insee:code,source:SOURCE,domains,types,
  total:types.reduce((sum,t)=>sum+t.count,0),
  warning:'Dénombrements communaux INSEE BPE 2025 : ne représentent pas un nombre d’équipements accessibles dans un isochrone.'};
}
async function load(code){
 const query=new URL('https://api.insee.fr/melodi/data/DS_BPE');
 query.searchParams.set('GEO','2026-COM-'+code);
 query.searchParams.set('TIME_PERIOD','2025');
 query.searchParams.set('maxResult','1000');
 const r=await fetch(query,{signal:AbortSignal.timeout(23000),headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('API INSEE BPE : HTTP '+r.status);
 const payload=await r.json();let rows=payload.observations||[];
 // Éviter les résultats tronqués lorsque l’API change de limite de pagination.
 if(payload.paging?.next){
  let next=payload.paging.next,n=0;
  while(next&&n++<4){
   const u=new URL(next,query);
   if(u.origin!==query.origin)throw Error('URL de pagination BPE non autorisée');
   const p=await fetch(u,{signal:AbortSignal.timeout(19000),headers:{Accept:'application/json'}});
   if(!p.ok)throw Error('Pagination INSEE BPE HTTP '+p.status);
   const nextData=await p.json();rows=rows.concat(nextData.observations||[]);
   next=nextData.paging?.next;
  }
  if(next)throw Error('Pagination BPE incomplète');
 }
 return parseObservations(rows,code);
}
async function get(code){
 if(!isValid(code))throw Object.assign(Error('Commune hors 44/85'),{status:422});
 const value=CACHE.get(code);
 if(value?.expires>Date.now())return value.promise;
 const promise=load(code);
 CACHE.set(code,{promise,expires:Date.now()+90000});
 try{const data=await promise;CACHE.set(code,{promise:Promise.resolve(data),expires:Date.now()+TTL});return data}
 catch(e){CACHE.delete(code);throw e}
}
module.exports={get,parseObservations,DOMAINS,LABELS,ESSENTIALS,SOURCE};
