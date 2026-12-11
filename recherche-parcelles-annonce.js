'use strict';
const portals=new Set('leboncoin.fr seloger.com bienici.com ouestfrance-immo.com logic-immo.com immobilier.notaires.fr immonot.com pap.fr orpi.com iadfrance.fr century21.fr laforet.com nestenn.com safti.fr optimhome.com capifrance.fr foncia.com guy-hoquet.com squarehabitat.fr era-immobilier.com human-immobilier.fr efficity.com proprietes-privees.com'.split(' '));
function safeUrl(s){
 let url;
 try{url=new URL(String(s||'').trim())}catch{throw Object.assign(Error('Lien d’annonce invalide.'),{status:422})}
 if(url.protocol!=='https:'||url.port||url.username||url.password||!portals.has(url.hostname.replace(/^www\./,''))||url.pathname==='/'||url.pathname.length>550)
  throw Object.assign(Error('Ce lien ne peut pas être lu automatiquement. Collez le texte de la fiche.'),{status:422});
 url.search='';url.hash='';return url;
}
function decode(s){
 const dict={amp:'&',lt:'<',gt:'>',nbsp:' ',euro:'€',quot:'"',apos:"'",sup2:'²',eacute:'é',egrave:'è',agrave:'à',ocirc:'ô',rsquo:'’'};
 return String(s||'').replace(/&(#x[a-f0-9]+|#[0-9]+|[a-z0-9]+);/gi,(m,k)=>{
  if(Object.hasOwn(dict,k))return dict[k];
  if(k[0]!=='#')return ' ';
  const n=Number(k.slice(1).replace(/^x/i,'0x'));return n>31&&n<=0x10ffff?String.fromCodePoint(n):' ';
 }).replace(/[\u00a0\u202f]/g,' ');
}
const n=s=>s!=null&&s!==''&&Number.isFinite(+String(s).replace(/ /g,'').replace(',','.'))?Number(String(s).replace(/ /g,'').replace(',','.')):null;
function parseText(input){
 const text=decode(String(input||'').slice(0,60000)).split(/(?:annonces? similaires?|ces biens pourraient|vous aimerez aussi|biens susceptibles|autres annonces|biens similaires|également à vendre dans)/i)[0].replace(/[ \t]+/g,' ').replace(/[\r\n]+/g,'\n').trim();
 const s=text.replace(/\s+/g,' '),lead=s.slice(0,360);
 const match=(...rs)=>{for(const r of rs){const v=r.exec(s)?.[1];if(v)return v.trim()}return null};
 const num=(...rs)=>n(match(...rs));
 const kind=lead.match(/\b(terrain(?: à (?:bâtir|vendre))?|appartement|studio|loft|duplex|maison|propriété|pavillon|villa|longère)\b/i)?.[1]||'';
 const type=/terrain/i.test(kind)?'terrain':/appartement|studio|loft|duplex/i.test(kind)?'appartement':kind?'maison':null;
 const land=num(/(?:terrain|parcelle|foncier|unité foncière|contenance)(?:\s+(?:de|d['’]|à bâtir|constructible|clos|arboré|viabilisé|environ|total[e]?|plat|d'environ|d’environ|d’une surface de|d'une surface de|de plus de|de près de|de superficie))?\s*(?:de|d['’])?\s*[:=-]?\s*(?:environ\s*)?(\d{1,7}(?: \d{3})?(?:[,.]\d+)?)\s*m[²2]/i,/(\d{1,7}(?: \d{3})?(?:[,.]\d+)?)\s*m[²2]\s*(?:de\s+)?(?:terrain|parcelle|de foncier)/i,/sur\s+(?:un terrain de\s*)?(\d{2,6}(?: \d{3})?)\s*m[²2]/i);
 const living=num(/(?:surface (?:habitable|carrez|privative|du logement)|surface loi carrez|superficie habitable)\s*[:=-]?\s*(?:de\s+)?(\d{1,4}(?:[.,]\d+)?)\s*m[²2]/i,/(\d{1,4}(?:[.,]\d+)?)\s*m[²2]\s*(?:habitables?|loi carrez)/i,/(?:maison|villa|appartement|studio|pavillon|longère|duplex|loft)(?: [TF]\d)?(?:\s+\d{1,2}\s*(?:pièces?|chambres?))?\s*[,|:–-]?\s*(?:de\s+|d['’])?(?:environ\s+)?(\d{1,4}(?:[.,]\d+)?)\s*m[²2]/i,/\b\d{1,2}\s*pièces?\s*[-–·|,]?\s*(\d{1,4}(?:[.,]\d+)?)\s*m[²2]/i,/surface\s*[:=]\s*(\d{1,4}(?:[.,]\d+)?)\s*m[²2]/i);
 const first=n(lead.match(/(?:^|[\s/|,:-])(\d{1,4}(?:[.,]\d+)?)\s*m[²2](?!\s*(?:de )?(?:terrain|jardin|garage|salon|séjour))/i)?.[1]);
 const yesNo=word=>{
  const negative=new RegExp("(?:sans|pas de|aucune?|absence de|ni) (?:un[e]? )?"+word+"\\b|\\b"+word+"\\s*[:=-]?\\s*(?:non|absent[e]?)\\b",'i');
  return negative.test(s)?false:new RegExp("\\b"+word+"\\b(?! à créer| possible| en option)",'i').test(s)?true:null;
 };
 const cost=s.match(/(?:dépenses|énergie|énergétique|annuel|estimé|entre)[^.!?]{0,135}?(?:entre\s*)?(\d{1,5}(?: \d{3})?)\s*(?:€|euros?)?\s*(?:et|à|-|–)\s*(\d{1,5}(?: \d{3})?)\s*(?:€|euros?)/i);
 const date=match(/(?:réalisation du diagnostic|date du DPE|diagnostic (?:énergétique )?(?:réalisé|établi) le|DPE du|DPE réalisé le)\s*[:=-]?\s*(\d{2}[./-]\d{2}[./-]\d{4}|\d{4}-\d\d-\d\d)/i);
 const zip=match(/\b((?:44|85)\d{3})\b/);
 const name=text.match(/(?:pièces?|m[²2]|chambres?)\s*[-,·]?\s*([\p{L}][\p{L}’' -]{1,41})\s*[(, ]\s*(?:44|85)\d{3}\b/iu)?.[1]||text.match(/(?:^|\n| à | sur |[,|])\s*([\p{L}][\p{L}’' -]{1,41})\s*[(, ]\s*(?:44|85)\d{3}\b/iu)?.[1]||text.match(/\b(?:44|85)\d{3}\s+([\p{L}][\p{L}’'-]+(?: sur [\p{L}-]+)?)/iu)?.[1]||lead.match(/(?:à|sur)\s+([A-ZÀ-Ü][\p{L}’'-]+)(?=\s|[,.;])/u)?.[1];
 const city=name?.split(/\s+(?:à|sur la commune de|située à)\s+/i).pop().trim();
 const sector=match(/(?:quartier|secteur|lieu-dit)\s*(?:de |du |des )?[:=-]?\s*([\p{L}][\p{L}'’ -]{1,45})(?=[,.;:|/]|$)/iu,/((?:rue|boulevard|avenue|route|chemin|impasse) [\p{L}][\p{L}’' -]{1,45})(?=[,.;:|/]|$)/iu);
 const values={
  type_bien:type,commune:city||null,code_postal:zip,secteur:sector,
  surface_terrain:type==='appartement'?null:land??(type==='terrain'?first:null),
  surface_habitable:type==='terrain'?null:living??(first!==land&&first>=5&&first<=3000?first:null),
  pieces:num(/\b(\d{1,2})\s*pièces?\b/i,/(?:nombre de pièces|pièces)\s*[:=]\s*(\d{1,2})/i,/\b[TF](\d{1,2})\b/i)??(/studio/i.test(kind)?1:null),
  chambres:num(/(\d{1,2})\s*chambres?\b/i,/chambres?\s*[:=]\s*(\d{1,2})/i),
  annee:num(/(?:année de construction|construction|construit[e]? en|bâti[e]? en|datant de|maison de)\s*[:=-]?\s*(?:en )?((?:1[5-9]|20)\d{2})\b/i),
  niveaux:num(/\b(\d{1,2})\s*niveaux?\b/i,/nombre (?:de niveaux|d['’]étages)\s*[:=-]?\s*(\d{1,2})/i),
  etage:num(/(\d{1,2})(?:er|e|ème|eme|ᵉ)\s*[ée]tage/i,/\b(\d{1,2})\s*[ée]tage\b/i,/[ée]tage\s*[:=]\s*(-?\d{1,2})/i)??(type==='appartement'&&/\b(?:RDC|rez-de-chaussée)/i.test(s)?0:null),
  lots:num(/copropriété (?:comprenant |de )?(\d{1,5}) lots?/i,/(\d{1,4}(?: \d{3})?)\s*lots?\b/i,/nombre (?:total )?de lots\s*[:=]?\s*(\d{1,4})/i),
  energie:num(/(?:énergie primaire|DPE|consommation énergétique|classe énergie)\s*[:=-]?\s*(?:[A-G]\s*[-(/:]?\s*)?(\d{1,4}(?:[.,]\d+)?)\s*(?:kWh|\b)/i,/(\d{1,4}(?:[.,]\d+)?)\s*kWh\s*(?:EP\s*)?\/\s*m[²2]/i),
  ges:num(/(\d{1,3}(?:[.,]\d+)?)\s*\*?\s*kg\s*(?:[ée]q\.?\s*)?CO[₂2]/i,/\bGES\s*[:=-]?\s*(?:[A-G]\s*[-(/:]?\s*)?(\d{1,3}(?:[.,]\d+)?)\b/i),
  classe_dpe:match(/(?:\bDPE|classe énergie|classe énergétique|performance énergétique)\s*[:=-]?\s*([A-G])\b(?!\s+B C)/i)?.toUpperCase()||null,
  classe_ges:match(/(?:\bGES|classe climat)\s*[:=-]?\s*([A-G])\b(?!\s+B C)/i)?.toUpperCase()||null,
  numero_dpe:match(/\b(?:numéro (?:du )?DPE|n[°o] (?:de )?DPE|DPE)\s*[:#-]?\s*(\d{4}[A-Z]\w{7,9})\b/i)?.toUpperCase()||null,
  date_dpe:date&&(/^\d{4}-/.test(date)?date:date.split(/[./-]/).reverse().join('-')),
  cout_min:n(cost?.[1]),cout_max:n(cost?.[2]),
  chauffage:match(/chauffage[^,.;]{0,26}?(gaz|électri(?:que|cité)|fioul|bois|pompe à chaleur|granulés)/i),
  garage:yesNo('garage'),piscine:yesNo('piscine'),sous_sol:yesNo('sous[- ]sol'),dependance:yesNo('dépendances?'),
  plain_pied:yesNo('plain[- ]pied'),mitoyenne:/non[- ]mitoyen/i.test(s)?false:yesNo('mitoyenne?'),
  orientation:match(/(?:orient[ée]+|exposition|expos[ée]+)\s*[:=-]?\s*(?:plein )?((?:nord|sud)(?:[- ](?:est|ouest))?|est|ouest)/i),
  indices:[...s.matchAll(/(?:à\s*)?\d{1,4}(?:[,.]\d)?\s*(?:km|mètres?|min(?:utes?)?|m\b)(?: à pied| en voiture)?\s*(?:du |des |de la |de l['’])?(?:centre[- ]ville|commerces?|écoles?|transports?|mer|plage|gare|tramway|bus)/gi)].slice(0,6).map(m=>m[0]).join(' · ')||null,
  projet_construction:/(?:projet (?:de )?construction|maison à construire|terrain \+ maison|construction à réaliser|projet de maison|modèle de maison|projet de votre maison|constructeur de maisons|terrain non viabilisé.{0,80}maison|maison neuve à bâtir|coût de construction|contrat de construction|prix terrain|nous vous proposons une maison neuve)/i.test(s)
 };
 if(values.energie>1600)values.energie=num(/(\d{1,3}(?:[.,]\d+)?)\s*kWh\s*\/\s*m[²2]/i);
 if(values.ges>600)values.ges=null;
 return values;
}
function clean(s){
 return decode(s.replace(/<(script|style|noscript|svg|footer|nav)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ').replace(/<[^>]{0,1500}>/g,' ')).replace(/\s+/g,' ').trim();
}
function attrs(tag){
 const out=Object.create(null);
 for(const a of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs))out[a[1].toLowerCase()]=decode(a[3]);
 return out;
}
function fromHtml(html){
 const meta={},photos=[],data={},conflits=[],provenance={};
 const photo=x=>{
  try{const u=new URL(String(x?.url||x));if(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1600&&photos.length<8&&!photos.includes(u.href))photos.push(u.href)}catch{}
 };
 for(const [tag] of html.matchAll(/<meta\b[^>]{1,6000}>/gi)){
  const a=attrs(tag),k=a.property||a.name;
  if(['og:title','description','og:description','og:image'].includes(k))meta[k]=a.content;
 }
 photo(meta['og:image']);
 function add(values,origin){
  for(const [k,v] of Object.entries(values)){
   if(v==null||v===''||!['string','number','boolean'].includes(typeof v))continue;
   if(data[k]==null){data[k]=v;provenance[k]=origin}
   else if(data[k]!==v&&String(data[k]).toLowerCase()!==String(v).toLowerCase()&&conflits.length<15){
    conflits.push({champ:k,meta:data[k],texte:v,source:origin});
    if(k==='projet_construction'&&v)data[k]=true;
   }
  }
 }
 for(const m of html.matchAll(/<script\b([^>]{1,1500})>([\s\S]*?)<\/script\s*>/gi)){
  if(!/ld\+json|__NEXT_DATA__/i.test(m[1]))continue;
  let json;try{json=JSON.parse(m[2])}catch{continue}
  const ad=json.props?.pageProps?.ad;
  if(ad){
   const f=Object.fromEntries((Array.isArray(ad.attributes)?ad.attributes:[]).filter(Boolean).map(x=>[x.key,x.value]));
   add({commune:ad.location?.city,code_postal:ad.location?.zipcode,surface_terrain:n(f.land_plot_surface),surface_habitable:n(f.square),pieces:n(f.rooms),annee:n(f.construction_year),classe_dpe:f.energy_rate,classe_ges:f.ges},'Fiche du portail');
   add(parseText([ad.subject,ad.body].join('\n')),'Description');
   if(Array.isArray(ad.images?.urls))ad.images.urls.slice(0,8).forEach(photo);
  }
  for(const item of [json].flat().flatMap(obj=>obj?.['@graph']||[obj])){
   const prop=item?.itemOffered||item?.mainEntity||item;
   if(!prop||!/(Residence|House|Apartment|RealEstate|Accommodation|Product|Land|SingleFamily|Offer)/i.test(String(prop['@type']||item['@type'])))continue;
   const addr=prop.address||{};
   const land=/land|terrain/i.test(String(prop['@type'])+' '+(prop.name||'').slice(0,28));
   add({commune:addr.addressLocality,code_postal:addr.postalCode,secteur:addr.streetAddress,annee:n(prop.yearBuilt),
    pieces:n(prop.numberOfRooms),chambres:n(prop.numberOfBedrooms),[land?'surface_terrain':'surface_habitable']:n(prop.floorSize?.value)},'Données structurées');
   add(parseText([prop.name,prop.description].join('\n')),'Description structurée');
   [prop.image].flat().slice(0,8).forEach(photo);break;
  }
 }
 const title=meta['og:title']||clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 add(parseText([title,meta['og:description']||meta.description].join('\n')),'Titre et résumé');
 // La première carte de suggestions n’est jamais la description du bien principal.
 const h1=html.search(/<h1\b/i);
 const fiche=h1>=0?html.slice(h1):html;
 const primary=fiche.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||(h1>=0?fiche.split(/<article\b/i)[0]:html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]||html.split(/<body\b[^>]*>/i)[1]||'');
 const mainText=clean(primary.slice(0,650000)).split(/(?:vous pourriez (?:aussi )?aimer|découvrez nos autres|découvrez également|ils pourraient vous plaire|autres biens|voir les annonces|plus de biens|annonces immobilières similaires|estimer mon bien|Nos annonces à proximité|Recommandations|D'autres biens|Autres annonces|Voir plus Conseiller|Ces annonces (?:vous|pourraient)|Annonces à proximité|Voir les autres|Faire une offre|Autour de ce bien)/i)[0];
 add(parseText(mainText),'Texte de la fiche');
 return {champs:data,conflits,provenance,photos,titre:title.slice(0,220)};
}
function locationInListingUrl(url){
 const host=url.hostname.replace(/^www\./,'');
 if(host==='ouestfrance-immo.com'){
  const place=url.pathname.match(/\/([a-z][a-z-]+)-(44|85)-(\d{5})\/\d+\.htm\/?$/i);
  if(place&&place[3].startsWith(place[2]))return {commune:place[1].replace(/-/g,' '),code_insee:place[3]};
 }
 if(host==='iadfrance.fr'){
  const place=url.pathname.match(/^\/annonce\/(?:terrain|maison|appartement|studio)-(?:vente|location)-(?:\d+-pieces?-)?([a-z][a-z-]+?)-\d+(?:[.,]\d+)?m2\/r\d+\/?$/i);
  if(place)return {commune:place[1].replace(/-/g,' ')};
 }
 if(host==='orpi.com'){
  const place=url.pathname.match(/^\/annonce-(?:vente|location)-(?:terrain|maison|appartement)-(?:t\d+-)?([a-z][a-z-]+?)-(\d{5})-/i);
  if(place)return {commune:place[1].replace(/-/g,' '),code_postal:place[2]};
 }
 return null;
}
async function fromUrl(raw,{fetcher=fetch}={}){
 let u=safeUrl(raw);
 const fail=reason=>({statut:'lecture_indisponible',champs:{},source:u.hostname,localite_lien:locationInListingUrl(u),message:reason+' Collez le texte de l’annonce pour continuer.'});
 try{
  const signal=AbortSignal.timeout(10500);
  for(let i=0;i<3;i++){
   const r=await fetcher(u,{signal,redirect:'manual',headers:{Accept:'text/html,application/xhtml+xml','User-Agent':'AtlasTerritoires/2.0 (lecture de fiches publiques)'}});
   if(r.status>=300&&r.status<400&&r.headers.get('location')){
    const next=safeUrl(new URL(r.headers.get('location'),u).href);
    if(/^\/(?:annonces|recherche|achat)(?:\/|$)/i.test(next.pathname)&&!/^\/annonces\//i.test(u.pathname))return fail('Le portail redirige vers une liste.');
    if(u.hostname.replace(/^www\./,'')!==next.hostname.replace(/^www\./,''))return fail('Redirection refusée.');
    u=next;continue;
   }
   if(!r.ok||!r.headers.get('content-type')?.includes('html'))return fail('Fiche inaccessible (HTTP '+r.status+').');
   const chunks=[];let size=0;
   for await(const part of r.body){size+=part.length;if(size>3500000)return fail('Page trop volumineuse.');chunks.push(part)}
   const html=Buffer.concat(chunks).toString('utf8');
   const headline=clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
   if(/(?:\d+\s+(?:biens|annonces|maisons|appartements)|annonce (?:expirée|indisponible)|plus disponible|page introuvable)/i.test(headline))return fail('Le portail renvoie une liste de biens ou une page expirée.');
   const data=fromHtml(html);
   const c=data.champs;
   if(![c.type_bien,c.surface_habitable,c.surface_terrain,c.energie,c.ges,c.numero_dpe,c.classe_dpe,c.secteur].some(v=>v!=null&&v!==''))return fail('Aucun critère du bien trouvé sur la fiche.');
   return {...data,statut:'lecture_partielle',source:u.hostname,localite_lien:locationInListingUrl(u),date:new Date().toISOString()};
  }
  return fail('Trop de redirections.');
 }catch{return fail('Lecture automatique indisponible.')}
}
module.exports={parseText,safeUrl,fromHtml,fromUrl};
