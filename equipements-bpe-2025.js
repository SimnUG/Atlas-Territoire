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
 F118:'Sports nautiques',F119:'Bowling',F120:'Salles de remise en forme',F121:'Salles multisports / gymnases',
 // Liste Insee 2025 complète : 235 types.
 A104:'Gendarmerie',A105:'Cour d’appel',A108:'Conseil de prud’hommes',A109:'Tribunal de commerce',
 A120:'Direction régionale des finances publiques',A121:'Direction départementale des finances publiques',
 A122:'Réseau de proximité France Travail',A124:'Maison de justice et du droit',A125:'Antenne de justice',
 A126:'Conseil départemental d’accès au droit',A128:'France services',A130:'Bureau d’aide juridictionnelle',
 A131:'Tribunal judiciaire',A132:'Tribunal de proximité',A133:'Déchèterie',
 A134:'Cour criminelle départementale',A135:'Cour d’assises',A136:'Juridiction administrative',
 A137:'Tribunal correctionnel',A138:'Tribunal de police',A139:'Tribunal pour enfants',A140:'Police',
 A203:'Banque, caisse d’épargne',A205:'Services funéraires',A207:'Relais poste',B304:'Magasin de chaussures',
 B306:'Magasin de meubles',B307:'Magasin d’articles de sports et de loisirs',
 B308:'Magasin de revêtements murs et sols',B309:'Droguerie, quincaillerie, bricolage',
 B310:'Parfumerie, cosmétique',B311:'Horlogerie, bijouterie',B312:'Fleuriste, jardinerie, animalerie',
 B313:'Magasin d’optique',B315:'Matériel médical et orthopédique',B316:'Station-service',
 B317:'Tissus et mercerie',B318:'Jeux et jouets',B319:'Maroquinerie et articles de voyage',
 B320:'Combustibles domestiques',B321:'Électroménager, audio, vidéo, informatique',
 B322:'Matériel de télécommunication',B323:'Biens d’occasion',
 C304:'Section d’enseignement général et technologique (SGT)',
 C305:'Section d’enseignement professionnel (SEP)',C401:'STS, classe préparatoire aux grandes écoles',
 C403:'Formation commerce',C409:'Autre formation post-bac non universitaire',
 C410:'Formation aux professions sanitaires et sociales',C411:'Formation aux métiers de la culture',C501:'UFR',
 C502:'Institut universitaire',C503:'École d’ingénieurs',C504:'Enseignement général supérieur privé',
 C505:'Enseignement supérieur agricole',C509:'Autre enseignement supérieur',C602:'GRETA',
 C603:'Formation continue agricole',C604:'Formation aux métiers du sport',
 C610:'Organisme de formation en apprentissage',C701:'Résidence universitaire',C702:'Restaurant universitaire',
 D101:'Établissement de soins de courte durée',D102:'Établissement de soins de suite et de réadaptation',
 D103:'Établissement de soins de longue durée',D104:'Établissement psychiatrique',
 D105:'Centre de lutte contre le cancer',D106:'Urgences',D107:'Maternité',D108:'Centre de santé',
 D109:'Structure psychiatrique en ambulatoire',D110:'Centre de médecine préventive',D111:'Dialyse',
 D112:'Hospitalisation à domicile',D113:'Maison de santé pluridisciplinaire',
 D114:'Service de prise en charge des addictions',D115:'Services de santé maternelle et infantile',
 D245:'Professionnels de l’appareillage',D246:'Audioprothésiste',D247:'Ergothérapeute',D248:'Psychomotricien',
 D249:'Diététicien',D250:'Psychologue',D251:'Allergologue',D252:'Anesthésiste-réanimateur',
 D253:'Chirurgie générale',D254:'Chirurgie orthopédique, plastique et traumatologique',D255:'Endocrinologue',
 D256:'Gériatre',D257:'Hématologue',D258:'Médecine physique et de réadaptation',D259:'Neurologue',
 D260:'Oncologie, anatomie et cytologie pathologiques',D261:'Rhumatologue',D262:'Urologue, néphrologue',
 D266:'Cardiologie',D267:'Dermatologie, vénéréologie',D268:'Gastro-entérologie, hépatologie',
 D269:'Psychiatrie',D270:'Ophtalmologie',D271:'Oto-rhino-laryngologie',D272:'Pédiatrie',D273:'Pneumologie',
 D274:'Radiodiagnostic et imagerie médicale',D275:'Stomatologie',D276:'Gynécologie médicale ou obstétrique',
 D304:'Transfusion sanguine',D305:'Établissement thermal',D307:'Pharmacie',
 D401:'Personnes âgées : hébergement',D402:'Personnes âgées : soins à domicile',
 D403:'Personnes âgées : services d’aide',D502:'Accueil du jeune enfant',D503:'Lieu d’accueil enfant-parent',
 D504:'Relais petite enfance',D505:'Accueil de loisirs sans hébergement',D506:'Centre social',
 D507:'Médiation familiale',D508:'Espace de vie sociale',D509:'Micro-crèche',
 D601:'Enfants handicapés : hébergement',D602:'Enfants handicapés : services à domicile ou ambulatoires',
 D603:'Adultes handicapés : accueil, hébergement',D604:'Adultes handicapés : services d’aide',
 D605:'Travail protégé',D606:'Adultes handicapés : soins à domicile',
 D607:'Aide aux déficients visuels ou auditifs',D701:'Protection de l’enfance : hébergement',
 D702:'Protection de l’enfance : action éducative',D703:'Hébergement et réinsertion sociale',
 D704:'Centre provisoire d’hébergement',D705:'Accueil de demandeurs d’asile',
 D710:'Autres hébergements pour adultes et familles en difficulté',
 D711:'Aide aux femmes en situation de vulnérabilité',F105:'Domaine skiable',F110:'Sports de glace',
 F122:'Piste de sports mécaniques',F123:'Mur et fronton',F124:'Pas de tir',F125:'Site d’activités aériennes',
 F126:'Site de modélisme',F127:'Structure artificielle d’escalade',F128:'Équipements de cyclisme',
 F129:'Salles spécialisées',F130:'Skatepark et vélo freestyle',F201:'Baignade aménagée',
 F202:'Port de plaisance, mouillage',F203:'Boucle de randonnée, course d’orientation',
 F204:'Équipements de sports de nature',F303:'Cinéma',F305:'Conservatoire',F307:'Bibliothèque',
 F312:'Exposition et médiation culturelle',F313:'Espace remarquable et patrimoine',F314:'Archives',
 F315:'Arts du spectacle',G101:'Agence de voyage',G102:'Hôtel',G103:'Camping',G104:'Information touristique',
 G105:'Autres hébergements collectifs touristiques'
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
// Une étude préparée ou enregistrée avant la liste complète reçoit les noms à la lecture.
function nommer(d){
 for(const t of [...(d?.types||[]),...(d?.domains||[]).flatMap(x=>x.types||[])])if(LABELS[t.code])t.label=LABELS[t.code];
 return d;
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
module.exports={get,nommer,parseObservations,DOMAINS,LABELS,ESSENTIALS,SOURCE};
