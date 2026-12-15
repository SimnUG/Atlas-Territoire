'use strict';
const {safeUrl,publicFetch,hostname}=require('./foncier-lien-public');
const {idFiche:leboncoinId,urlFiche}=require('./public/foncier-leboncoin');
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
 if(/\b(?:vefa|programme neuf|immobilier neuf|maison(?: individuelle)? neuve|villa neuve|construction neuve|vendue? sur plan|logement neuf)\b/i.test(s))values.neuf=true;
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
function fromHtml(html,listingUrl){
 const meta={},photos=[],data={},conflits=[],provenance={};
 const expected=listingUrl&&leboncoinId(listingUrl);
 function controleLien(href){
  if(!href)return;
  let id;
  try{id=leboncoinId(new URL(href,listingUrl))}catch{}
  if(id!==expected)throw Error('Référence Leboncoin différente');
 }
 if(expected)for(const [tag] of html.matchAll(/<link\b[^>]{1,6000}>/gi)){
  const a=attrs(tag);
  if(a.rel?.toLowerCase()==='canonical')controleLien(a.href);
 }
 const photo=x=>{
  try{const u=new URL(String(x?.url||x));if(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1600&&photos.length<8&&!photos.includes(u.href))photos.push(u.href)}catch{}
 };
 for(const [tag] of html.matchAll(/<meta\b[^>]{1,6000}>/gi)){
  const a=attrs(tag),k=String(a.property||a.name||'').toLowerCase();
  if(expected&&k==='og:url')controleLien(a.content);
  if(['og:title','description','og:description','og:image'].includes(k))meta[k]=a.content;
 }
 if(listingUrl&&hostname(listingUrl)==='ouestfrance-immo.com'){
  const id=listingUrl.pathname.match(/\/(\d+)\.htm\/?$/i)?.[1];
  if(id){
   const unescaped=html.replace(/\\u002[fF]|\\\//g,'/');
   const images=new Map();
   for(const [url] of unescaped.matchAll(/https:\/\/www\.ouestfrance-immo\.com\/photo-[^\s<>"'\\,]+?\.(?:jpg|jpeg|webp)/gi)){
    const index=url.match(new RegExp('-'+id+'_(\\d+)_'))?.[1];
    if(index&&(!images.has(index)||/650-487/.test(url)))images.set(index,url);
   }
   [...images.values()].slice(0,8).forEach(photo);
  }
  if(!/\/img\/og\./i.test(meta['og:image']||''))photo(meta['og:image']);
 }else if(!expected)photo(meta['og:image']);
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
 if(listingUrl&&['seloger.com','logic-immo.com'].includes(hostname(listingUrl))){
  const location=html.match(/\bdata-testid=["']cdp-location-address["'][^>]*>([\s\S]{1,1800}?<\/span>)/i);
  const city=location&&clean(location[1]).match(/^(?:(.+),\s*)?([\p{L}][\p{L} ’'-]+?)\s*\((\d{5})\)$/u);
  if(city)add({commune:city[2].trim(),code_postal:city[3],secteur:city[1]?.trim()},'Localisation affichée sur la fiche');
 }
 const scripts=html.matchAll(/<script\b([^>]{1,1500})>([\s\S]*?)<\/script\s*>/gi);
 // D'abord le bien rattaché au numéro demandé, avant les données de suggestions.
 const ordre=expected?[...scripts].filter(m=>/ld\+json|__NEXT_DATA__/i.test(m[1]))
  .sort((a,b)=>Number(/__NEXT_DATA__/i.test(b[1]))-Number(/__NEXT_DATA__/i.test(a[1]))):scripts;
 for(const m of ordre){
  if(!/ld\+json|__NEXT_DATA__/i.test(m[1]))continue;
  let json;try{json=JSON.parse(m[2])}catch{continue}
  const page=json?.props?.pageProps;
  let ad=page?.ad;
  if(expected&&!ad&&Array.isArray(page?.searchData?.ads)){
   ad=page.searchData.ads.find(row=>String(row?.list_id)===expected);
   if(!ad)throw Error('Fiche Leboncoin absente de cette liste');
  }
  if(ad){
   // Ne jamais réutiliser le titre, le résumé ou les suggestions d'un autre bien.
   if(expected&&(String(ad.list_id)!==expected||ad.category_id!=null&&String(ad.category_id)!=='9'))
    throw Error('Fiche Leboncoin non concordante');
   const f=Object.fromEntries((Array.isArray(ad.attributes)?ad.attributes:[]).filter(Boolean).map(x=>[x.key,x.value]));
   const texte=parseText([ad.subject,ad.body].join('\n'));
   const type=expected&&({1:'maison',2:'appartement',3:'terrain'})[f.real_estate_type]||texte.type_bien;
   add({type_bien:type,commune:ad.location?.city,code_postal:ad.location?.zipcode,prix_eur:n(ad.price?.[0]),surface_terrain:n(f.land_plot_surface)??(type==='terrain'?n(f.square):null),surface_habitable:type==='terrain'?null:n(f.square),pieces:n(f.rooms),chambres:n(f.bedrooms),annee:n(f.construction_year),classe_dpe:energyClass(f.energy_rate),classe_ges:energyClass(f.ges)},'Fiche du portail');
   add(texte,'Description');
   if(Array.isArray(ad.images?.urls))ad.images.urls.slice(0,8).forEach(photo);
   if(expected){
    if(f.property_age==='new'||f.immo_sell_type==='new')data.neuf=true;
    if(!photos.length)photo(meta['og:image']);
    if(type==='terrain')delete data.surface_habitable;
    if(type==='appartement')delete data.surface_terrain;
    return {champs:data,conflits,provenance,photos,titre:String(ad.subject||meta['og:title']||'').slice(0,220)};
   }
  }
  for(const item of [json].flat().flatMap(obj=>obj?.['@graph']||[obj])){
   if(!item||typeof item!=='object'||/Organization|ItemList|BreadcrumbList/.test(String(item['@type'])))continue;
   const prop=item.itemOffered||item.mainEntity||item.about||item;
   if(!prop||!/(Residence|House|Apartment|RealEstate|Accommodation|Product|Land|SingleFamily|Offer)/i.test(String(prop['@type']||item['@type'])))continue;
   if(expected){
    const liens=[item.url,prop.url,item.offers?.url,prop.offers?.url].filter(Boolean);
    for(const lien of liens)controleLien(lien);
   }
   const addr=prop.address||prop.location?.address||item.address||item.location?.address||{};
   const land=/land|terrain/i.test(String(prop['@type'])+' '+(prop.name||'').slice(0,28));
   const schemaType=String(prop['@type']||'');
   const type=land?'terrain':/house|singlefamily/i.test(schemaType)?'maison':/apartment/i.test(schemaType)?'appartement':null;
   add({prix_eur:n(item.offers?.price??prop.offers?.price??item.price),type_bien:type,commune:addr.addressLocality?.name||addr.addressLocality,code_postal:addr.postalCode,secteur:addr.streetAddress,annee:n(prop.yearBuilt),
    pieces:n(prop.numberOfRooms),chambres:n(prop.numberOfBedrooms),[land?'surface_terrain':'surface_habitable']:n(prop.floorSize?.value)},'Données structurées');
   add(parseText([prop.name,prop.description].join('\n')),'Description structurée');
   [prop.image].flat().slice(0,8).forEach(photo);break;
  }
 }
 if(expected&&!photos.length)photo(meta['og:image']);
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
 if(host==='bienici.com'){
  const m=url.pathname.match(/^\/annonce\/(?:vente|location)\/([a-z][a-z-]+)\/[^/]+\//i);
  if(m)return {commune:m[1].replace(/-/g,' ')};
 }
 if(host==='seloger.com'||host==='logic-immo.com'){
  const parts=url.pathname.split('/').filter(Boolean);
  if(/^annonces?$/.test(parts[0])&&parts.length>=4){
   const place=parts.slice(1,-1).reverse().map(v=>/^([a-z][a-z-]+?)-(\d{5}|44|85)$/i.exec(v)).find(Boolean);
   if(place&&!['loire-atlantique','vendee'].includes(place[1])){
    return {commune:place[1].replace(/-/g,' '),...(place[2].length===5?{code_postal:place[2]}:{})};
   }
  }
 }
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
function energyClass(s){return /^[a-g]$/i.test(String(s||''))?String(s).toUpperCase():null}
function bieniciId(u){
 if(hostname(u)!=='bienici.com'||!/^\/annonce\//i.test(u.pathname))return null;
 const id=u.pathname.split('/').filter(Boolean).at(-1);
 return /^[\w-]{3,180}$/.test(id)&&/\d/.test(id)?id:null;
}
function listingHints(u){
 const hint=locationInListingUrl(u),c={};
 if(hint?.commune)c.commune=hint.commune;
 if(hint?.code_postal)c.code_postal=hint.code_postal;
 if(['bienici.com','seloger.com','iadfrance.fr','ouestfrance-immo.com','logic-immo.com','orpi.com'].includes(hostname(u))){
  const m=u.pathname.match(/(?:\/|-)(maison|appartement|terrain|studio)(?:\/|-)/i);
  if(m)c.type_bien=m[1]==='studio'?'appartement':m[1];
  const rooms=u.pathname.match(/(?:\/|-)(\d{1,2})-?pieces?(?:\/|-)/i);
  if(rooms)c.pieces=Number(rooms[1]);
  const area=u.pathname.match(/(?:\/|-)(\d+(?:[.,]\d+)?)m2(?:\/|-|$)/i);
  if(c.type_bien&&area)c[c.type_bien==='terrain'?'surface_terrain':'surface_habitable']=n(area[1]);
 }
 return {champs:c,localite_lien:hint,provenance:Object.fromEntries(Object.keys(c).map(k=>[k,'Lien de la fiche']))};
}
function fromBienici(ad,id){
 if(ad?.id!==id||ad.status?.onTheMarket===false||ad.status?.closedByUser===true)return null;
 const title=String(ad.generatedTitle||ad.title||'').slice(0,220);
 const c=parseText(title+'\n'+clean(String(ad.description||'')));
 const provenance=Object.fromEntries(Object.keys(c).filter(k=>c[k]!=null).map(k=>[k,'Description Bien’ici']));
 const type={house:'maison',flat:'appartement',apartment:'appartement',land:'terrain'}[ad.propertyType]||c.type_bien;
 const data={prix_eur:n(ad.price),type_bien:type,commune:ad.city,code_postal:ad.postalCode,secteur:ad.displayDistrictName||ad.district?.libelle,
  surface_habitable:type==='terrain'?null:n(ad.surfaceArea),surface_terrain:n(ad.landSurfaceArea)??(type==='terrain'?n(ad.surfaceArea):null),
  pieces:n(ad.roomsQuantity),chambres:n(ad.bedroomsQuantity),annee:n(ad.constructionYear),
  energie:n(ad.energyValue),ges:n(ad.greenhouseGazValue),classe_dpe:energyClass(ad.energyClassification),classe_ges:energyClass(ad.greenhouseGazClassification)};
 for(const [k,v] of Object.entries(data))if((typeof v==='string'&&v.trim())||Number.isFinite(v)){c[k]=v;provenance[k]='Fiche Bien’ici'}
 if(type==='terrain')c.surface_habitable=null;
 const photos=(Array.isArray(ad.photos)?ad.photos:[]).map(p=>p?.url_photo).filter(x=>typeof x==='string'&&/^https:\/\//.test(x)).slice(0,8);
 return {titre:title,champs:c,provenance,photos,conflits:[]};
}
const hasClue=c=>['surface_habitable','surface_terrain','energie','ges','classe_dpe','numero_dpe','annee','secteur'].some(k=>c[k]!=null&&c[k]!=='');
const listOrExpired=/(?:\d+(?:[ .]\d{3})*\s+(?:biens|annonces|maisons|appartements)\b|annonce (?:expirée|indisponible|supprimée)|plus disponible|page introuvable|^\s*vendu\s*[/|]|^\s*(?:terrains|maisons|appartements) à (?:vendre|louer).*(?:annonces immobili[eè]res))/i;
async function bodyText(r,max){
 if(Number(r.headers.get('content-length'))>max){await r.body?.cancel();throw Error('volume')}
 const chunks=[];let size=0;
 for await(const part of r.body){size+=part.length;if(size>max)throw Error('volume');chunks.push(part)}
 return Buffer.concat(chunks).toString('utf8');
}
function selectionLeboncoin(html){
 const annonces=require('./public/foncier-leboncoin').lire(html);
 return {statut:'selection_annonce',annonces,champs:{},message:annonces.length?'Choisissez le bien à analyser dans cette recherche Leboncoin.':'Ouvrez la recherche sur Leboncoin, puis copiez le lien du bien choisi dans le radar.'};
}
function selectionSeloger(html){
 const annonces=[];
 const cartes=html.split(/data-testid=["']serp-core-(classified|suggestion)-card-testid["']/i);
 for(let i=1;i<cartes.length;i+=2){
  if(cartes[i]!=='classified')continue;
  const card=cartes[i+1],tag=card.match(/<a\b[^>]{1,7000}\bdata-testid=["']card-mfe-covering-link-testid["'][^>]*>/i);
  if(!tag)continue;
  const a=attrs(tag[0]);
  let u;try{u=safeUrl(new URL(a.href,'https://www.seloger.com').href)}catch{continue}
  if(hostname(u)!=='seloger.com'||!/^\/annonces?\//.test(u.pathname)||!a.title)continue;
  const url=u.origin+u.pathname;
  if(annonces.some(row=>row.url===url))continue;
  const titre=a.title,location=locationInListingUrl(u)||{},champs=parseText(titre);
  const parties=titre.split(/\s+-\s+/);
  champs.commune=parties.length>=3?parties[1]:location.commune||champs.commune;
  champs.code_postal=location.code_postal||champs.code_postal;
  const adresse=card.match(/data-testid=["']cardmfe-description-box-address["'][^>]*>([^<]{2,240})</i);
  const localite=adresse&&decode(adresse[1]).match(/^(?:(.+),\s*)?([^,]+?)\s*\((\d{5})\)$/);
  if(localite){champs.commune=localite[2].trim();champs.code_postal=localite[3];champs.secteur=localite[1]||null}
  const prix=titre.match(/([\d][\d ]*)\s*€/);
  annonces.push({url,titre,commune:champs.commune,prix:prix?Number(prix[1].replace(/ /g,'')):null,fiche:{titre,champs,source:'Résultat SeLoger',statut:'lecture_partielle',photos:[],conflits:[]}});
  if(annonces.length===40)break;
 }
 return {statut:'selection_annonce',annonces,champs:{},message:'Choisissez le bien à analyser dans cette recherche SeLoger.'};
}
const verifications=new Map();
async function fromUrl(raw,{fetcher=publicFetch,cacheRecent=false}={}){
 const originalId=leboncoinId(raw);
 let u=safeUrl(originalId?urlFiche(originalId):raw);
 const catalog=require('./foncier-index-annonces');
 let key=catalog.cle(u);
 const portail=()=>hostname(u)==='seloger.com'?'SeLoger':'Leboncoin';
 function archive(value){
  if(key){try{
   const index=catalog.index();
   index.ecrire(key,value);
   if(value?.statut==='selection_annonce'){
    const saved=index.lire(key);
    if(saved?.annonces)return {...value,annonces:saved.annonces,message:value.annonces.length&&!saved.annonces.length?saved.message:value.message};
   }
  }catch{}}
  return value;
 }
 function indisponible(){
  try{
   const resultat=key&&catalog.index().lire(key);
   if(resultat&&(!originalId||Date.now()-Date.parse(resultat.date_index)<86400000))return resultat;
  }catch{}
  if(originalId)return {statut:'acces_refuse',source:'Leboncoin',champs:{},motif:'lecture_bloquee',message:'Leboncoin ne fournit pas cette fiche à Atlas. Aucun résultat vérifiable pour cette référence.'};
  return {statut:'acces_refuse',source:u.hostname,champs:{},message:portail()+' ne fournit pas les caractéristiques de ce lien à Atlas. Aucune donnée récente disponible pour cette référence.'};
 }
 if(cacheRecent&&key?.startsWith('bien:')){
  let saved;try{saved=catalog.index().lire(key)}catch{}
  // Une fiche récente et exploitable peut être affichée pendant sa vérification.
  // Une fiche retirée sera invalidée par la lecture directe (404, 410 ou retrait).
  const c=saved?.champs,age=Date.now()-Date.parse(saved?.date_index);
  if(originalId&&age>=0&&age<86400000&&require('./public/veille-fonciere').eligible(saved))
   return {...saved,veille_serveur:true};
  if(age>=0&&age<5*60000&&c?.commune&&(c.surface_terrain>0||c.surface_habitable>0)){
   if(!verifications.has(key)&&verifications.size<2){
    const check=fromUrl(raw,{fetcher}).catch(()=>{}).finally(()=>verifications.delete(key));
    verifications.set(key,check);
   }
   return saved;
  }
 }
 const signal=AbortSignal.timeout(11500), headers={Accept:'text/html,application/xhtml+xml','User-Agent':'AtlasTerritoires/2.0 (lecture de fiches publiques)'};
 const fail=(reason,useHints=false)=>{
  const hints=listingHints(u);
  if(useHints&&hasClue(hints.champs)&&hints.localite_lien)return {...hints,statut:'lecture_partielle',source:u.hostname,photos:[],conflits:[],message:reason+' Les critères disponibles proviennent du lien.'};
  return {statut:'lecture_indisponible',champs:{},source:u.hostname,localite_lien:useHints?hints.localite_lien:null,message:reason+' Collez le texte de l’annonce pour continuer.'};
 };
 const success=result=>({...result,statut:'lecture_partielle',source:u.hostname,localite_lien:locationInListingUrl(u),date:new Date().toISOString()});
 const routes=new Set();
 try{
  for(let i=0;i<5;i++){
   if(routes.has(u.href))return originalId?indisponible():fail('Le lien redirige en boucle.');
   routes.add(u.href);
   const listeSeloger=key?.startsWith('liste:seloger:');
   const liste=listeSeloger||hostname(u)==='leboncoin.fr'&&/^\/recherche\/?$/.test(u.pathname);
   if(!liste&&/^\/(?:recherche|search|immobilier\/achat\/liste)(?:\/|$)/i.test(u.pathname))return fail('Ce lien ouvre une liste de biens. Choisissez une annonce individuelle.');
   const r=await fetcher(u,{signal,redirect:'manual',headers});
   if(r.status>=300&&r.status<400&&r.headers.get('location')){
    await r.body?.cancel();
    const cible=safeUrl(new URL(r.headers.get('location'),u).href);
    if(originalId&&leboncoinId(cible)!==originalId)return indisponible();
    u=cible;key=catalog.cle(u);continue;
   }
   if(!r.ok||!/(?:text\/html|application\/xhtml\+xml)/i.test(r.headers.get('content-type')||'')){
    await r.body?.cancel();
    if(key&&[404,410].includes(r.status)){archive(null);return {statut:'acces_refuse',retiree:r.status===410,champs:{},message:'Ce lien '+portail()+' a été retiré ou est introuvable.'}}
    if(key)return indisponible();
    return fail('Fiche inaccessible (HTTP '+r.status+').',r.status!==404&&r.status!==410);
   }
   const html=await bodyText(r,3500000);
   if(listeSeloger){
    const resultat=selectionSeloger(html);return resultat.annonces.length?archive(resultat):indisponible();
   }
   if(liste){
    const listeLue=selectionLeboncoin(html);
    if(listeLue.annonces.length)return archive(listeLue);
    const script=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
    let total;try{total=JSON.parse(script?.[1]||'{}').props?.pageProps?.searchData?.total}catch{}
    if(total===0){listeLue.message='Leboncoin ne propose actuellement aucun bien pour ces filtres.';return archive(listeLue)}
    return indisponible();
   }
   const headline=clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
   const title=clean(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
   if(key&&(listOrExpired.test(headline)||listOrExpired.test(title))){archive(null);return {statut:'acces_refuse',retiree:/annonce (?:expirée|supprimée)/i.test(headline+' '+title),champs:{},message:'La fiche '+portail()+' ne correspond plus à une annonce active.'}}
   if(listOrExpired.test(headline)||listOrExpired.test(title))return fail('La fiche a été retirée ou le portail affiche une liste de biens.');
   if(/captcha|access denied|vérifiez que vous êtes humain|just a moment|accès refusé/i.test(headline+' '+title))return key?indisponible():fail('Le portail demande une vérification dans votre navigateur.',true);
   const parsed=fromHtml(html,u);
   if(hasClue(parsed.champs))return archive(success(parsed));
   if(key)return indisponible();
   const id=bieniciId(u);
   if(id){
    // La page publique charge sa fiche au format JSON après le démarrage de JavaScript.
    const detail=new URL('/realEstateAd.json','https://www.bienici.com');detail.searchParams.set('id',id);
    const response=await fetcher(detail,{signal,redirect:'manual',headers:{...headers,Accept:'application/json'}});
    if(response.ok&&response.headers.get('content-type')?.includes('json')){
     const detailData=JSON.parse(await bodyText(response,650000));
     if(detailData?.id!==id||detailData.status?.onTheMarket===false||detailData.status?.closedByUser===true)return fail('Cette fiche est indisponible.');
     const ad=fromBienici(detailData,id);
     if(ad&&hasClue(ad.champs))return success(ad);
    }else{
     await response.body?.cancel();
     if(response.status===404||response.status===410)return fail('Cette fiche est indisponible.');
    }
   }
   return fail('La page ne contient pas les caractéristiques du bien.',true);
  }
  return originalId?indisponible():fail('Trop de redirections.');
 }catch{if(key)return indisponible();return fail('Lecture automatique indisponible.',true)}
}
module.exports={parseText,safeUrl,fromHtml,fromUrl};
