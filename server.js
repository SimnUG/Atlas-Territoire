const http = require('node:http');
const zlib = require('node:zlib');
const privateAccess = require('./site-auth');
const fs = require('node:fs');
const path = require('node:path');
const official = require('./official-data');
const catalog = require('./data-catalog');
const rental = require('./rental-data');
const rentalEpci = require('./loyers-epci');
const rentalYield = require('./loyers-rendement');
const prixDvf = require('./prix-dvf');
const prixBatiment = require('./prix-dvf-batiment');
const batimentsBdnb = require('./batiments-bdnb');
const batimentsFiche = require('./batiments-fiche');
const housing = require('./housing-data');
const territory = require('./territory-extra');
const adminProfile = require('./administrative-profile');
const officialExtras = require('./official-extras');
const inseePopulation = require('./population-insee');
const inseeFamilies = require('./familles-insee');
const inseeEmployment = require('./emploi-insee');
const inseeSalaries = require('./salaires-insee');
const inseeRevenus = require('./revenus-insee');
const inseeMigrations = require('./migrations-insee');
const bpeEquipements = require('./equipements-bpe-2025');
const ignEquipementsIsochrone = require('./equipements-isochrone');
const gtfsEquipements=require('./equipements-gtfs');
const inseeMigrationsDetail = require('./migrations-detail-insee');
const inseeMigrationsMelodi = require('./migrations-melodi');
const electionsPersona = require('./elections-persona-insee');
const socialRpls = require('./social-rpls');
const socialRplsGeo = require('./social-rpls-geo');
const sruInventaire = require('./sru-inventaire');
const zonageABC2026 = require('./zonage-abc-2026');
const permisSitadel = require('./permis-sitadel');
const fullHousingInsee = require('./logements-insee-complet');
const fullElections = require('./elections-officielles-44-85');
const electionsBureaux = require('./elections-bureaux-2026');
const communesGeo = require('./communes-geo');
const communesContour = require('./communes-contour');
const parcelleCarto = require('./cadastre-parcelle-ign');
const {retiree}=require('./pages-retirees');
const parcelleRadar=require('./parcelle-radar-search');
const annonceRadar=require('./parcelle-radar-annonce');
const scope4485 = require('./scope-44-85');
const apiCache = require('./api-response-cache');
const etudes = require('./etudes-preparees');
const dashboardAssets = require('./dashboard-assets');
const syntheseWord = require('./synthese-word');
const synthesePdf = require('./synthese-pdf');
const noteSynthesePdf = require('./note-synthese-pdf');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');
const allowed = 'https://data.geopf.fr/geocodage/search';

function finish(res,status,raw,type,cacheStatus,kept){
 if(res.destroyed||res.writableEnded)return;
 const elapsed=Math.max(0,Date.now()-(res._atlasStarted||Date.now()));
 const zip=raw.length>1024&&/\bgzip\b/.test(res.req?.headers['accept-encoding']||'');
 const body=!zip?raw:kept?apiCache.compressed(kept):zlib.gzipSync(raw,{level:4});
 res.writeHead(status,{
  'Vary':'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{}),
  'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Server-Timing':'atlas;dur='+elapsed,
  'X-Atlas-Cache':cacheStatus||'MISS'
 });
 res.end(body);
 if(res._atlasRoute&&elapsed>=3000){
  // Pas d'adresse, de parcelle ni d'identifiant personnel dans les logs.
  console.info('[ATLAS-PERF]',res._atlasRoute,status,elapsed+'ms',cacheStatus||'MISS');
 }
}
function send(res, status, body, type='application/json; charset=utf-8') {
 const raw=typeof body==='string'?body:JSON.stringify(body);
 const key=res._atlasCacheKey;
 if(key)apiCache.put(key,status,raw,type);
 const kept=key?apiCache.get(key):null;
 finish(res,status,raw,type,'MISS',kept);
 if(key){
  const job=pending.get(key);
  if(job&&job.owner===res){
   pending.delete(key);
   clearTimeout(job.timer);
   for(const waiter of job.waiters)finish(waiter,status,raw,type,'SHARED',kept);
  }
 }
}
async function geocodeUncached(q,limit=5){
 if(!q||q.length<3||q.length>180)throw Object.assign(new Error('Recherche de 3 à 180 caractères requise'),{status:400});
 const max=Math.min(8,Math.max(1,Number(limit)||5));
 const geocodeFor=async dep=>{
  const url=new URL(allowed);
  url.searchParams.set('q',q);
  url.searchParams.set('limit',String(max));
  // Fonctionnalité officielle Géoplateforme (avril 2026).
  url.searchParams.set('depcode',dep);
  const response=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('Géocodeur '+dep+' : HTTP '+response.status);
  const json=await response.json();
  return (json.features||[]).map(f=>({
   adresse:f.properties?.label||'',
   code_insee:f.properties?.citycode||f.properties?.cityCode||null,
   commune:f.properties?.city||null,code_postal:f.properties?.postcode||null,
   ban_id:f.properties?.id||null,type:f.properties?.type||null,
   score:typeof f.properties?.score==='number'?f.properties.score:null,
   longitude:f.geometry?.coordinates?.[0]??null,
   latitude:f.geometry?.coordinates?.[1]??null
  })).filter(f=>scope4485.supported(f.code_insee));
 };
 // 44 et 85 en parallèle. Le filtre fait gagner du temps et empêche qu'une
 // ville homonyme d'un autre département masque le résultat demandé.
 const checks=await Promise.allSettled(scope4485.DEPARTEMENTS.map(geocodeFor));
 const addresses=checks.flatMap(r=>r.status==='fulfilled'?r.value:[]);
 const dedup=[...new Map(addresses.map(a=>[a.ban_id||a.code_insee+'|'+a.adresse,a])).values()];
 dedup.sort((a,b)=>(b.score??0)-(a.score??0));
 if(dedup.length)return dedup.slice(0,max);
 try{
  const towns=await communesGeo.search(q,max);
  if(towns.length)return towns;
 }catch(e){
  if(checks.every(r=>r.status==='rejected'))
   throw Object.assign(new Error('Localisation 44/85 indisponible : '+e.message),{status:502});
 }
 if(checks.every(r=>r.status==='rejected'))
  throw Object.assign(new Error('Géocodage 44/85 indisponible'),{status:502});
 return [];
}
// Les mêmes adresses sont géocodées pendant la recherche et l'ouverture
// du tableau de bord. Mémoriser les réponses BAN vérifiées pendant 24 h
// et partager les requêtes simultanées ; ne jamais conserver un échec.
const geoCache=new Map(),geoPending=new Map();
async function geocode(q,limit=5){
 const key=String(q||'').trim().normalize('NFC').toLowerCase()+'|'+Math.min(8,Math.max(1,Number(limit)||5));
 const hit=geoCache.get(key);
 if(hit&&hit.until>Date.now())return hit.data;
 if(hit)geoCache.delete(key);
 if(geoPending.has(key))return geoPending.get(key);
 const promise=geocodeUncached(q,limit);
 geoPending.set(key,promise);
 try{
  const result=await promise;
  if(result.length){
   geoCache.set(key,{data:result,until:Date.now()+24*3600000});
   while(geoCache.size>350)geoCache.delete(geoCache.keys().next().value);
  }
  return result;
 }finally{geoPending.delete(key)}
}
const pending = new Map();
http.createServer(async(req,res)=>{
  // Vérification avant TOUTES les routes, fichiers publics et endpoints API.
  if(!privateAccess.allow(req,res))return;
  const url = new URL(req.url,'http://localhost');
  if(req.method==='GET'&&url.pathname==='/prive'){
    res.writeHead(302,{Location:'/'});return res.end();
  }
  const retrait=retiree(url);
  if(retrait?.vers){res.writeHead(302,{Location:retrait.vers});return res.end()}
  if(retrait)return send(res,410,{erreur:'Cette partie a été retirée du site.'});
  if(req.method==='POST'&&['/api/synthese-word','/api/synthese-pdf'].includes(url.pathname)){
   // Le fichier est constitué uniquement de fragments déjà affichés dans
   // le navigateur de l'utilisateur. Aucune sauvegarde serveur permanente.
   res._atlasStarted=Date.now();
   res._atlasRoute='/api/synthese-word';
   try{
    let bytes=0;const chunks=[];const LIMIT=28*1024*1024;
    for await(const part of req){
     bytes+=part.length;
     if(bytes>LIMIT){const error=Error('Synthèse Word trop volumineuse');error.status=413;throw error}
     chunks.push(part);
    }
    const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!scope4485.supported(input.code_insee))
     return send(res,422,{erreur:'La synthèse concerne actuellement les départements 44 et 85.'});
    const pdf=url.pathname==='/api/synthese-pdf';
    const omissions=[];
    const buffer=pdf?await synthesePdf.generate(input,omissions):await syntheseWord.generate(input);
    const ext=pdf?'pdf':'docx';
    res.writeHead(200,{
     'Content-Type':pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'X-Atlas-Sections-Abregees':encodeURIComponent(omissions.join(', ')),
     'Content-Disposition':'attachment; filename="Atlas-Synthese-'+input.code_insee+'.'+ext+'"',
     'Content-Length':buffer.length,'Cache-Control':'no-store',
     'X-Content-Type-Options':'nosniff'
    });
    return res.end(buffer);
   }catch(e){
    console.error('Erreur génération synthèse Word',e?.message||e);
    return send(res,e.status||400,{erreur:String(e?.message||e)});
   }
  }
  if(req.method==='POST'&&url.pathname==='/api/note-synthese'){
    res._atlasStarted=Date.now();res._atlasRoute='/api/note-synthese';
    if(!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))
      return send(res,415,{erreur:'Contenu JSON requis'});
    const origin=req.headers.origin;
    if(origin){let same=false;try{same=new URL(origin).host===req.headers.host}catch(_){}
      if(!same)return send(res,403,{erreur:'Origine non autorisée'})}
    try{
      const chunks=[];let total=0;const limit=128*1024;
      for await(const part of req){
        total+=part.length;if(total>limit)throw Object.assign(Error('Requête trop volumineuse'),{status:413});
        chunks.push(part);
      }
      let input;
      try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'))}
      catch(_){throw Object.assign(Error('JSON invalide'),{status:400})}
      if(!scope4485.supported(input?.code_insee))
        return send(res,422,{erreur:'La note concerne uniquement les communes 44 et 85'});
      const pdf=await noteSynthesePdf.generate(input);
      res.writeHead(200,{'Content-Type':'application/pdf',
        'Content-Disposition':'attachment; filename="Atlas-Note-de-synthese.pdf"',
        'Content-Length':pdf.length,'Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff'});
      return res.end(pdf);
    }catch(error){
      return send(res,error.status||500,{erreur:error.status?error.message:'La note PDF ne peut pas être générée actuellement.'});
    }
  }
  if(req.method==='GET'&&url.pathname==='/api/foncier-veille'){
    const [volumes,flux]=await Promise.all([
      require('./foncier-veille-releves').releve().catch(()=>null),
      require('./foncier-veille-flux').bilan().catch(()=>null)
    ]);
    return send(res,200,{volumes,flux});
  }
  if(req.method==='GET'&&url.pathname==='/api/foncier-communes'){
    try{return send(res,200,await require('./foncier-service').towns())}
    catch{return send(res,503,{items:[],partiel:true})}
  }
  if(req.method==='GET'&&url.pathname==='/api/foncier-vue-rue'){
    try{
      const points=await require('./foncier-vue-rue').roads(Number(url.searchParams.get('lat')),Number(url.searchParams.get('lon')),url.searchParams.get('adresses')==='1');
      return send(res,200,points);
    }catch(error){return send(res,error.status||503,{voies:[],erreur:error.message})}
  }
  if(req.method==='GET'&&/^\/vendor\/leaflet\/(?:leaflet\.(js|css)|images\/(?:marker-icon(?:-2x)?|marker-shadow|layers(?:-2x)?)\.png)$/.test(url.pathname)){
    const ext=path.extname(url.pathname);
    const asset=path.join(__dirname,'node_modules','leaflet','dist',ext==='.png'?'images':'',path.basename(url.pathname));
    if(!fs.existsSync(asset))return send(res,404,'Ressource indisponible','text/plain');
    res.writeHead(200,{'Content-Type':ext==='.js'?'application/javascript':ext==='.png'?'image/png':'text/css','Cache-Control':'private, max-age=86400'});
    return fs.createReadStream(asset).pipe(res);
  }
  if(req.method==='GET'&&url.pathname==='/api/maquette-3d/terrain'){
    try{
      const {lire}=require('./maquette-3d-terrain'),code=url.searchParams.get('code_insee')||'';
      const data=await require('./foncier-service').run('maquette',{ids:lire(code,url.searchParams.get('parcelles'))},res);
      if(!res.destroyed)return send(res,200,data);
      return;
    }catch(error){return send(res,error.status||503,{erreur:error.status?error.message:'Cadastre temporairement indisponible.'})}
  }
  if(req.method==='GET'&&url.pathname==='/api/maquette-3d/parcelles'){
    // rapide=1 : répond aussitôt avec les communes déjà lues et nomme celles qui restent à charger.
    try{
      const emprise=require('./maquette-3d-parcelles').lire(url.searchParams.get('emprise'));
      const data=await require('./foncier-service').run('maquette-zone',{emprise,rapide:url.searchParams.get('rapide')==='1'},res);
      if(!res.destroyed)return send(res,200,data);
      return;
    }catch(error){return send(res,error.status||503,{erreur:error.status?error.message:'Cadastre temporairement indisponible.'})}
  }
  if(req.method==='GET'&&url.pathname==='/api/maquette-3d/batiments'){
    try{
      const {lire,batiments}=require('./maquette-3d-batiments');
      return send(res,200,await batiments(lire(url.searchParams.get('emprise'))));
    }catch(error){return send(res,error.status||503,{erreur:error.status?error.message:'Service de l’IGN indisponible.'})}
  }
  if(req.method==='GET'&&url.pathname==='/api/maquette-3d/relief'){
    try{
      const {lire,relief}=require('./maquette-3d-relief');
      return send(res,200,await relief(lire(url.searchParams.get('emprise')),lire(url.searchParams.get('terrain'))));
    }catch(error){return send(res,error.status||503,{erreur:error.status?error.message:'Service de l’IGN indisponible.'})}
  }
  // Bibliothèques de la maquette 3D (three.js 0.128.0 et clipper) : servies par Atlas, jamais par un site extérieur.
  const bibliotheque={'/vendor/three/three.min.js':['three','build','three.min.js'],'/vendor/clipper/clipper.js':['clipper-lib','clipper.js']}[url.pathname];
  if(req.method==='GET'&&bibliotheque){
    const asset=path.join(__dirname,'node_modules',...bibliotheque);
    if(!fs.existsSync(asset))return send(res,404,'Ressource indisponible','text/plain');
    res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'private, max-age=86400'});
    return fs.createReadStream(asset).pipe(res);
  }
  // Même authentification et même contrôle d’origine que les études Atlas.
  if(req.method==='POST'&&['/api/recherche-fonciere','/api/recherche-fonciere/extraction','/api/recherche-fonciere/contours','/api/recherche-fonciere/retours'].includes(url.pathname)){
    const origin=req.headers.origin;
    if(origin){let same=false;try{same=new URL(origin).host===req.headers.host}catch(_){}
      if(!same)return send(res,403,{erreur:'Origine non autorisée'})}
    if(!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))
      return send(res,415,{erreur:'Contenu JSON requis'});
    try{
      const chunks=[];let total=0;
      for await(const part of req){
        total+=part.length;
        if(total>80*1024)throw Object.assign(Error('Requête trop volumineuse'),{status:413});
        chunks.push(part);
      }
      const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!input||typeof input!=='object'||Array.isArray(input))return send(res,422,{erreur:'Profil invalide'});
      if(url.pathname.endsWith('/retours'))return send(res,200,require('./foncier-retours-store').echanger(input));
      const op=url.pathname.endsWith('/extraction')?'extract':url.pathname.endsWith('/contours')?'shapes':'search';
      const data=await require('./foncier-service').run(op,input,res);
      if(!res.destroyed)return send(res,200,data);
      return;
    }catch(error){
      return send(res,error.status||503,{statut:'indisponible',erreur:error.status?error.message:'Recherche ou source publique temporairement indisponible.'});
    }
  }
  if(req.method==='POST'&&url.pathname==='/api/radar-analyse-texte'){
    // Analyse textuelle sans enregistrement serveur ; pas de scraping forcé.
    const origin=req.headers.origin;
    if(origin){let same=false;try{same=new URL(origin).host===req.headers.host}catch(_){}
      if(!same)return send(res,403,{erreur:'Origine non autorisée'})}
    if(!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))
      return send(res,415,{erreur:'Contenu JSON requis'});
    try{
      const chunks=[];let total=0;
      for await(const part of req){
        total+=part.length;
        if(total>64*1024)throw Object.assign(Error('Texte trop volumineux (64 Ko maximum)'),{status:413});
        chunks.push(part);
      }
      const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(typeof input?.texte!=='string'||input.texte.trim().length<15)
        return send(res,422,{erreur:'Collez au moins quinze caractères de la fiche du bien.'});
      const champs=annonceRadar.extractText(input.texte);
      return send(res,200,{statut:'lecture_texte',champs,
       message:'Caractéristiques détectées dans le texte copié. Vérifiez la commune, les surfaces et le type de bien avant de lancer le cadastre.'});
    }catch(error){return send(res,error.status||400,{erreur:error.message||'Texte invalide'})}
  }
  if(req.method!=='GET')return send(res,405,{erreur:'Méthode non autorisée'});
  // Cache uniquement les statistiques publiques par code INSEE.
  // L'authentification est exécutée plus haut pour chaque requête.
  res._atlasStarted=Date.now();
  res._atlasRoute=url.pathname;
  res._atlasCacheKey=apiCache.keyOf(url);
  if(res._atlasCacheKey){
    const cached=apiCache.get(res._atlasCacheKey);
    if(cached)return finish(res,200,cached.raw,cached.type,'HIT',cached);
    // Une même commune et le même millésime ne doivent jamais déclencher
    // deux calculs longs en parallèle. Le second appel reçoit exactement
    // le résultat du premier, y compris les détails de provenance.
    const job=pending.get(res._atlasCacheKey);
    if(job){
      job.waiters.add(res);
      res.once('close',()=>job.waiters.delete(res));
      return;
    }
    const key=res._atlasCacheKey;
    const jobNew={owner:res,waiters:new Set(),timer:null};
    jobNew.timer=setTimeout(()=>{
      if(pending.get(key)!==jobNew)return;
      pending.delete(key);
      for(const waiter of jobNew.waiters){
       finish(waiter,503,JSON.stringify({statut:'indisponible',erreur:'Requête partagée expirée, réessayer'}),'application/json; charset=utf-8','EXPIRED');
      }
    },360000);
    jobNew.timer.unref?.();
    pending.set(key,jobNew);
  }
  // Données annuelles préparées d'avance : le service extérieur n'est appelé que si elles manquent.
  const preparee=etudes.lire(url.pathname,url.searchParams);
  if(preparee)return send(res,200,preparee);
  if(url.pathname==='/api/etude-prete'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!scope4485.supported(code))return send(res,422,{statut:'invalide',erreur:'Commune hors 44/85'});
    try{return send(res,200,await etudes.pack(code,url.searchParams.get('partie')==='2'?2:1))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Étude préparée indisponible'})}
  }
  if(url.pathname==='/api/google-maps-config'){
    // Restrict the browser key by HTTPS referrer (Render domain) in Google Cloud.
    const key=process.env.GOOGLE_MAPS_BROWSER_KEY||'';
    return send(res,200,{key});
  }
  if(url.pathname==='/api/elections-address-points'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{
      const filename=path.join(PUBLIC,'data','elections-address-points-'+code+'.json');
      const data=fs.readFileSync(filename,'utf8');
      return send(res,200,data);
    }catch(_){
      return send(res,200,{statut:'indisponible',code_insee:code,points:[],
        raison:'Points BAN non pré-indexés pour cette commune'});
    }
  }
  if(url.pathname==='/api/elections-persona-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await electionsPersona.portrait(code))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:e.message})}
  }
  if(url.pathname==='/api/elections-bureaux'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{statut:'invalide',erreur:'Code INSEE invalide'});
    try{return send(res,200,await electionsBureaux.get(code))}
    catch(e){return send(res,e.status||503,{statut:'indisponible',code_insee:code,tours:[],
      erreur:'Résultats officiels par bureau momentanément indisponibles : '+e.message})}
  }
  if(url.pathname==='/api/elections-officielles'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await fullElections.get(code));}
    catch(_){return send(res,503,{statut:'indisponible',code_insee:code,scrutins:[],
      raison:'Répertoire national des municipales temporairement inaccessible'});}
  }
  if(url.pathname==='/api/batiments-sirene'){
    const siren=(url.searchParams.get('siren')||'').trim();
    if(!/^\d{9}$/.test(siren))return send(res,400,{statut:'invalide',erreur:'SIREN invalide'});
    try{return send(res,200,await batimentsFiche.sirene(siren))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:e.message})}
  }
  if(url.pathname==='/api/batiments-import-status'){
    return send(res,200,await require('./bdnb-store').status());
  }
  if(url.pathname==='/api/batiments-fiche'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    const id=(url.searchParams.get('id')||'').trim();
    if(!batimentsFiche.validCode(code)||!batimentsFiche.validId(id))
     return send(res,400,{statut:'invalide',erreur:'Identifiant communal ou BDNB invalide'});
    try{return send(res,200,await batimentsFiche.get(code,id))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Fiche BDNB indisponible : '+e.message})}
  }
  if(url.pathname==='/api/batiments-mutations'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    const parcels=(url.searchParams.get('parcelles')||'').split(',').slice(0,30);
    if(!batimentsFiche.validCode(code)||parcels.some(p=>!/^[A-Z0-9]{10,18}$/i.test(p)))
     return send(res,400,{statut:'invalide',erreur:'Commune ou parcelles invalides'});
    try{return send(res,200,await batimentsFiche.mutations(code,parcels))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Transactions DVF indisponibles : '+e.message})}
  }
  if(url.pathname==='/api/batiments-bdnb'){
    if(url.searchParams.has('lon')){
     const q=url.searchParams;
     try{return send(res,200,await batimentsBdnb.autour(q.get('lon'),q.get('lat'),q.get('debut')))}
     catch(e){return send(res,e.status||503,{statut:'indisponible',erreur:e.message})}
    }
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))
     return send(res,400,{statut:'invalide',erreur:'Code INSEE communal invalide'});
    try{return send(res,200,await batimentsBdnb.commune(code))}
    catch(e){return send(res,503,{statut:'indisponible',code_insee:code,erreur:e.message})}
  }
  if(url.pathname==='/api/prix-dvf'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))
      return send(res,400,{statut:'invalide',erreur:'Code INSEE communal invalide'});
    try{return send(res,200,await prixDvf.commune(code,url.searchParams))}
    catch(e){return send(res,503,{statut:'indisponible',code_insee:code,erreur:e.message})}
  }
  if(url.pathname==='/api/prix-dvf-epci'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))
      return send(res,400,{statut:'invalide',erreur:'Code INSEE communal invalide'});
    try{return send(res,200,await prixDvf.epci(code))}
    catch(e){return send(res,503,{statut:'indisponible',code_insee:code,erreur:e.message})}
  }
  if(url.pathname==='/api/prix-dvf-batiment'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    const parcel=(url.searchParams.get('parcelle')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code)||!/^[A-Z0-9]{10,18}$/.test(parcel))
      return send(res,400,{statut:'invalide',erreur:'Code INSEE ou parcelle invalide'});
    try{return send(res,200,await prixBatiment.get(parcel,code))}
    catch(e){return send(res,200,{statut:'indisponible',code_insee:code,erreur:'BDNB momentanément inaccessible : '+e.message})}
  }
  if(url.pathname==='/api/permis-sitadel'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!permisSitadel.valid(code))return send(res,400,{statut:'invalide',erreur:'Code INSEE hors 44/85 ou invalide'});
    try{return send(res,200,await permisSitadel.permits(code))}
    catch(e){
      console.warn('[ATLAS] Sitadel :',e.message);
      return send(res,503,{statut:'indisponible',erreur:'Le service des permis du ministère ne répond pas pour le moment.'});
    }
  }
  if(url.pathname==='/api/permis-contour'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!permisSitadel.valid(code))return send(res,400,{statut:'invalide',erreur:'Code INSEE invalide'});
    try{
      const api='https://geo.api.gouv.fr/communes/'+encodeURIComponent(code)+'?geometry=contour&format=geojson';
      const remote=await fetch(api,{headers:{Accept:'application/geo+json, application/json'},signal:AbortSignal.timeout(14000)});
      if(!remote.ok)throw Error('API Géo : HTTP '+remote.status);
      const data=await remote.json();
      const geometry=data?.type==='Feature'?data.geometry:data?.type==='FeatureCollection'?data.features?.[0]?.geometry:data?.geometry;
      if(!geometry||!['Polygon','MultiPolygon'].includes(geometry.type))throw Error('Contour communal absent');
      return send(res,200,{statut:'disponible',code_insee:code,geometry,source:'API Géo — IGN'});
    }catch(e){return send(res,200,{statut:'indisponible',code_insee:code,geometry:null,erreur:e.message})}
  }
  if(url.pathname==='/api/permis-sitadel-geocode'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!permisSitadel.valid(code))return send(res,400,{statut:'invalide',erreur:'Code INSEE invalide'});
    const ids=(url.searchParams.get('ids')||'').split(',').filter(x=>x.length>0&&x.length<60).slice(0,120);
    const city=(url.searchParams.get('commune')||'').slice(0,80);
    try{return send(res,200,await permisSitadel.geocodes(code,ids,city))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Géocodage Sitadel temporairement inaccessible'})}
  }
  if(url.pathname==='/api/zonage-abc'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))
      return send(res,400,{statut:'invalide',erreur:'Code INSEE invalide'});
    try{return send(res,200,await zonageABC2026.zonage(code))}
    catch(e){return send(res,e.status||503,{statut:'indisponible',erreur:'Zonage ABC officiel momentanément indisponible'});}
  }
  if(url.pathname==='/api/loi-sru'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^\d{5}$/.test(code))return send(res,400,{statut:'invalide',erreur:'Code INSEE invalide'});
    try{return send(res,200,await sruInventaire.inventaire(code))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:e.message})}
  }
  if(url.pathname==='/api/parc-social-rpls-points'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await socialRplsGeo.get(code))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Points géographiques RPLS temporairement indisponibles'})}
  }
  if(url.pathname==='/api/logements-insee-complet'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    const epci=(url.searchParams.get('code_epci')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code)||(epci&&!/^(?:[0-9]{9}|DEP-(?:44|85))$/.test(epci)))
      return send(res,400,{statut:'invalide',erreur:'Code commune ou EPCI invalide'});
    try{return send(res,200,await fullHousingInsee.logement({
      commune:code,epci,
      nomCommune:(url.searchParams.get('nom_commune')||'').slice(0,100),
      nomEpci:(url.searchParams.get('nom_epci')||'').slice(0,100)
    }));}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Statistiques INSEE indisponibles : '+e.message});}
  }
  if(url.pathname==='/api/parc-social-rpls'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,socialRpls.social(code))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:'Le fichier officiel SDES est momentanément inaccessible'})}
  }
  if(url.pathname==='/api/catalogue'){
    return send(res,200,catalog.catalogue(url.searchParams.get('categorie')||''));
  }
  if(url.pathname==='/api/jeux-de-donnees'){
    try {return send(res,200,await catalog.discover((url.searchParams.get('q')||'').trim(),url.searchParams.get('page')||'1'));}
    catch(e){return send(res,503,{erreur:e.message||'Catalogue officiel indisponible'});}
  }
  if(url.pathname==='/api/etude-complements'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await officialExtras.all(code));}
    catch(_){return send(res,200,{zonage:null,ecoles:null,eau:null});}
  }
  if(url.pathname==='/api/equipements-bpe'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!scope4485.supported(code))return send(res,422,{statut:'invalide',erreur:'Commune hors 44/85'});
    try{return send(res,200,await bpeEquipements.get(code))}
    catch(error){return send(res,error.status||503,{statut:'indisponible',code_insee:code,
      erreur:'BPE 2025 momentanément inaccessible : '+error.message})}
  }
  if(url.pathname==='/api/equipements-gtfs'){
    try{return send(res,200,await gtfsEquipements.get(url.searchParams.get('lon'),url.searchParams.get('lat')))}
    catch(e){return send(res,e.status||503,{statut:'indisponible',stops:[],
      erreur:'Arrêts GTFS temporairement indisponibles : '+e.message})}
  }
  if(url.pathname==='/api/equipements-isochrone'){
    try{
      const data=await ignEquipementsIsochrone.get({
        lon:url.searchParams.get('lon'),lat:url.searchParams.get('lat'),
        minutes:url.searchParams.get('minutes'),mode:url.searchParams.get('mode')
      });
      return send(res,200,data);
    }catch(error){return send(res,error.status||503,{statut:'indisponible',
      erreur:'Isochrone IGN indisponible : '+error.message})}
  }
  if(url.pathname==='/api/migrations-melodi'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code commune invalide'});
    try{return send(res,200,await inseeMigrationsMelodi.migrations(code))}
    catch(e){return send(res,503,{statut:'indisponible',erreur:e.message})}
  }
  if(url.pathname==='/api/migrations-detail-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code commune invalide'});
    try{return send(res,200,await inseeMigrationsDetail.detail(code))}
    catch(err){return send(res,503,{statut:'indisponible',erreur:err.message||'Fichier MIGCOM indisponible'})}
  }
  if(url.pathname==='/api/migrations-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code commune invalide'});
    try{return send(res,200,await inseeMigrations.migrations(code))}
    catch(err){return send(res,503,{erreur:'Fichier INSEE indisponible : '+err.message,statut:'indisponible'})}
  }
  if(url.pathname==='/api/focus-commune' || url.pathname==='/api/focus-commune/pdf'){
    const code=url.searchParams.get('code_insee')||'';
    if(!scope4485.supported(code))return send(res,422,{erreur:'Commune hors 44/85'});
    try{
      const study=require('./focus-commune').get(code);
      if(!study)return send(res,404,{erreur:'Commune absente du millésime INSEE'});
      if(url.pathname==='/api/focus-commune')return send(res,200,study);
      const address=(url.searchParams.get('adresse')||'').trim().slice(0,200);
      const pdf=await require('./focus-commune-pdf').generate(study,address);
      res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':pdf.length,
        'Content-Disposition':'attachment; filename="Atlas-Focus-commune-'+code+'.pdf"',
        'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
      return res.end(pdf);
    }catch(error){
      console.error('Focus commune',code,error.message);
      return send(res,503,{erreur:'Focus commune temporairement indisponible'});
    }
  }
  if(['/api/quartier-marche','/api/consommation-enaf'].includes(url.pathname)){
    const code=url.searchParams.get('code_insee')||'';
    if(!scope4485.supported(code))return send(res,422,{erreur:'Commune hors 44/85'});
    const ref=require('./quartier-marche');
    try{
      if(url.pathname==='/api/consommation-enaf')return send(res,200,ref.enaf(code));
      const lon=Number(url.searchParams.get('lon')),lat=Number(url.searchParams.get('lat'));
      if(!url.searchParams.get('lon')||!url.searchParams.get('lat')||!Number.isFinite(lon)||!Number.isFinite(lat)||lon< -3||lon>0||lat<46||lat>48)return send(res,400,{erreur:'Coordonnées hors du périmètre étudié'});
      return send(res,200,await ref.quartier(code,lon,lat));
    }catch(error){return send(res,503,{erreur:'Données territoriales temporairement indisponibles'})}
  }
  if(url.pathname==='/api/bassin-acquereurs'){
    const code=url.searchParams.get('code_insee')||'';
    if(!scope4485.supported(code))return send(res,422,{erreur:'Commune hors 44/85'});
    try{
      const data=require('./bassin-acquereurs').bassin(code);
      return data?send(res,200,data):send(res,404,{erreur:'Commune absente du millésime INSEE'});
    }catch(error){return send(res,503,{erreur:'Index des ménages temporairement indisponible'})}
  }
  if(url.pathname==='/api/revenus-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))
      return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await inseeRevenus.revenues({commune:code}));}
    catch(_){return send(res,503,{erreur:'Données INSEE FiLoSoFi temporairement indisponibles'});}
  }
  if(url.pathname==='/api/salaires-insee'){
    const commune=(url.searchParams.get('code_insee')||'').trim();
    const epci=(url.searchParams.get('code_epci')||'').trim();
    const departement=(url.searchParams.get('code_departement')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(commune)
     ||(epci&&!/^[0-9]{9}$/.test(epci))
     ||(departement&&!/^(?:[0-9]{2,3}|2[AB])$/i.test(departement)))
       return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await inseeSalaries.salaries({
      commune,epci:epci||null,departement:departement||null}));}
    catch(_){return send(res,503,{erreur:'Données INSEE momentanément indisponibles'});}
  }
  if(url.pathname==='/api/emploi-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    const epci=(url.searchParams.get('code_epci')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code)||epci&&!/^[0-9]{9}$/.test(epci))
      return send(res,400,{erreur:'Code commune ou EPCI invalide'});
    try{return send(res,200,await inseeEmployment.employment({commune:code,epci:epci||null}));}
    catch(_){return send(res,503,{erreur:'Données INSEE temporairement indisponibles'});}
  }
  if(url.pathname==='/api/familles-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    const epci=(url.searchParams.get('code_epci')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code)||epci&&!/^[0-9]{9}$/.test(epci))
      return send(res,400,{erreur:'Code commune ou EPCI invalide'});
    try{return send(res,200,await inseeFamilies.families({commune:code,epci:epci||null}));}
    catch(_){return send(res,503,{erreur:'Données INSEE temporairement indisponibles'});}
  }
  if(url.pathname==='/api/population-insee'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    const epci=(url.searchParams.get('code_epci')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code)||epci&&!/^[0-9]{9}$/.test(epci))
      return send(res,400,{erreur:'Code INSEE commune ou EPCI invalide'});
    try{return send(res,200,await inseePopulation.population({commune:code,epci:epci||null}));}
    catch(_){return send(res,503,{erreur:'Données INSEE temporairement indisponibles'});}
  }
  if(url.pathname==='/api/profil-administratif'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{return send(res,200,await adminProfile.profile(code));}
    catch(_){return send(res,200,{commune:null,epci:null,departement:null,region:null,comparaisons:[]});}
  }
  if(url.pathname==='/api/contexte-foncier'){
    const code_insee=(url.searchParams.get('code_insee')||'').trim();
    const longitude=Number(url.searchParams.get('lon'));
    const latitude=Number(url.searchParams.get('lat'));
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code_insee)
       ||!Number.isFinite(longitude)||!Number.isFinite(latitude)||Math.abs(longitude)>180||Math.abs(latitude)>90)
      return send(res,400,{erreur:'Coordonnées ou commune invalides'});
    try{
      return send(res,200,await territory.analyze({code_insee,longitude,latitude}));
    }catch(_){
      return send(res,200,{urbanisme:null,risques:null,sources_supplementaires:[]});
    }
  }
  if(url.pathname==='/api/loyers-epci'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE communal invalide'});
    try{return send(res,200,await rentalEpci.compare(code,url.searchParams.get('historique')==='1'))}
    catch(e){return send(res,503,{statut:'indisponible',raison:e.message})}
  }
  if(url.pathname==='/api/loyers-rendement'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE communal invalide'});
    try{return send(res,200,await rentalYield.rendement(code))}
    catch(e){return send(res,503,{statut:'indisponible',raison:e.message})}
  }
  if(url.pathname==='/api/loyers'||url.pathname==='/api/logements-detail'){
    const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
    if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code))return send(res,400,{erreur:'Code INSEE invalide'});
    try{
      const result=url.pathname==='/api/loyers'
        ?await rental.rent({code,historique:url.searchParams.get('historique')==='1'})
        :await housing.housing(code);
      return send(res,200,result);
    }catch(err){return send(res,502,{erreur:err.message||'Source officielle momentanément indisponible'});}
  }
  // Google Maps ne s'active que sur décision explicite de l'administrateur.
  // Une clé navigateur est publique et DOIT être restreinte sur Google Cloud.
  // Ne jamais inclure un secret de serveur ni des identifiants Google Cloud.
  // Maps Embed API : clé Web distincte de Maps JavaScript API.
  // Une clé navigateur est publique : la restreindre à Maps Embed API
  // et aux référents Web Atlas dans Google Cloud avant tout usage.
  if(url.pathname==='/api/google-embed-config'){
    const key=(process.env.GOOGLE_MAPS_EMBED_KEY||'').trim();
    const enabled=/^AIza[0-9A-Za-z_-]{30,}$/.test(key);
    return send(res,200,{mapsEmbedEnabled:enabled,mapsEmbedKey:enabled?key:null});
  }
  if(url.pathname==='/api/map-config'){
    const key=(process.env.GOOGLE_MAPS_BROWSER_KEY||'').trim();
    const enabled=process.env.GOOGLE_MAPS_ENABLED==='true'&&
      /^AIza[0-9A-Za-z_-]{30,}$/.test(key);
    return send(res,200,{googleMapsEnabled:enabled,googleMapsKey:enabled?key:null,
      defaultProvider:enabled?'google':'ign',officialProvider:'IGN Géoplateforme'});
  }
  if(url.pathname==='/api/health')return send(res,200,{status:'ok',version:'0.5',sources:['INSEE','ADEME','DVF','Sitadel','DGCL–OFGL','Ministère de la Transition écologique']});
  if(url.pathname==='/api/indicateurs'){
    try{
      const code_insee=(url.searchParams.get('code_insee')||'').trim();
      const adresse=(url.searchParams.get('adresse')||'').trim();
      const code_postal=(url.searchParams.get('code_postal')||'').trim();
      const ban_id=(url.searchParams.get('ban_id')||'').trim();
      if(adresse.length>180 || ban_id.length>100)return send(res,400,{erreur:'Paramètres invalides'});
      if(url.searchParams.get('vue')==='programmation'){
        if(!scope4485.supported(code_insee))return send(res,422,{erreur:'Commune hors 44/85'});
        return send(res,200,await official.programmation(code_insee));
      }
      const result=await official.analyze({code_insee,adresse,code_postal,ban_id});
      return send(res,200,result);
    }catch(e){return send(res,400,{erreur:e.message||'Analyse impossible'})}
  }
  if(url.pathname==='/api/communes-recherche'){
    const q=(url.searchParams.get('nom')||'').trim();
    if(q.length<2||q.length>120)return send(res,400,{erreur:'Nom de commune de 2 à 120 caractères requis'});
    try{
      const data=await communesGeo.search(q,8);
      return send(res,200,{resultats:data,source:'API Découpage administratif'});
    }catch(error){return send(res,502,{erreur:error.message||'Recherche communale indisponible'})}
  }
  if(url.pathname==='/api/recherche-fonciere'){
    try{
      const data=await require('./foncier-service').run('search',{
        code_insee:url.searchParams.get('code_insee'),type_bien:'terrain',
        surface_terrain:url.searchParams.get('surface'),mode:url.searchParams.get('mode')||'surface',
        offset:url.searchParams.get('offset'),limit:url.searchParams.get('limit')
      },res);
      if(!res.destroyed)return send(res,200,data);
      return;
    }catch(error){return send(res,error.status||503,{erreur:error.message})}
  }
  if(url.pathname==='/api/radar-annonce'){
    const raw=url.searchParams.get('url')||'';
    try{return send(res,200,await annonceRadar.fromUrl(raw))}
    catch(error){return send(res,error.status||502,{statut:'indisponible',erreur:error.message||'Lecture de l’annonce indisponible'})}
  }
  if(url.pathname==='/api/radar-parcelles'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!scope4485.supported(code))return send(res,422,{statut:'invalide',erreur:'Commune hors 44/85'});
    try{
      const data=await parcelleRadar.search({code_insee:code,
        lon:url.searchParams.get('lon'),lat:url.searchParams.get('lat'),
        surface_m2:url.searchParams.get('surface'),rayon:url.searchParams.get('rayon')});
      return send(res,200,data);
    }catch(error){
      return send(res,error.status||503,{statut:'indisponible',
        erreur:'Recherche des parcelles indisponible : '+(error.message||'source externe inaccessible')});
    }
  }
  if(url.pathname==='/api/parcelle-cadastre'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!scope4485.supported(code))return send(res,422,{statut:'invalide',erreur:'Commune hors 44/85'});
    try{
      return send(res,200,await parcelleCarto.get(code,
        url.searchParams.get('lon'),url.searchParams.get('lat')));
    }catch(error){
      return send(res,error.status||503,{statut:'indisponible',
        erreur:'Parcelle ou zonage IGN indisponible : '+(error.message||'erreur officielle')});
    }
  }
  if(url.pathname==='/api/commune-contour'){
    const code=(url.searchParams.get('code_insee')||'').trim();
    if(!scope4485.supported(code))return send(res,422,{erreur:'Commune hors départements 44 et 85'});
    try{return send(res,200,await communesContour.get(code))}
    catch(error){return send(res,error.status||502,{erreur:error.message||'Contour communal indisponible'})}
  }
  if(url.pathname==='/api/recherche'||url.pathname==='/api/analyse'){
    const q=(url.searchParams.get('adresse')||'').trim();
    try {
      const requestedCode=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
      const requestedBan=(url.searchParams.get('ban_id')||'').trim();
      if(requestedCode&&!scope4485.supported(requestedCode))
        return send(res,422,{erreur:'Atlas étudie actuellement uniquement les communes du 44 et du 85.'});
      if(requestedBan.length>120)return send(res,400,{erreur:'Identifiant BAN invalide'});
      // L'analyse avec suggestion doit pouvoir retrouver un des résultats
      // proposés, pas seulement le premier nouveau résultat de géocodage.
      const adresses=await geocode(q,url.pathname==='/api/analyse'&&requestedCode?8:url.pathname==='/api/analyse'?1:5);
      if(url.pathname==='/api/recherche')return send(res,200,{resultats:adresses,source:{nom:'Géoplateforme — Base Adresse Nationale',catalogue:'data.gouv.fr',url:'https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage'}});
      if(!adresses.length)return send(res,404,{erreur:'Adresse introuvable dans les départements 44 ou 85'});
      const selected=requestedCode?
       adresses.find(a=>a.code_insee===requestedCode&&(!requestedBan||a.ban_id===requestedBan))
       ||adresses.find(a=>a.code_insee===requestedCode):adresses[0];
      if(!selected)return send(res,409,{erreur:'La commune du résultat sélectionné ne correspond plus à la recherche. Sélectionnez de nouveau cette adresse.'});
      return send(res,200,{
        localisation:selected,
        indicateurs:[],
        categories:[
          {id:'demographie',nom:'Démographie',statut:'non_connecte',source_prevue:'INSEE'},
          {id:'immobilier',nom:'Immobilier',statut:'non_connecte',source_prevue:'DVF'},
          {id:'construction',nom:'Construction',statut:'non_connecte',source_prevue:'Sitadel'},
          {id:'revenus',nom:'Revenus et emploi',statut:'non_connecte',source_prevue:'INSEE / Urssaf'},
          {id:'energie',nom:'Énergie et bâtiments',statut:'non_connecte',source_prevue:'ADEME / BDNB'},
          {id:'finances',nom:'Finances locales',statut:'non_connecte',source_prevue:'DGCL / OFGL'}],
        source:{nom:'Géoplateforme — Base Adresse Nationale',catalogue:'data.gouv.fr',url:'https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage'},
        avertissement:'Seule la localisation est actuellement alimentée par une source officielle. Aucune statistique immobilière ou territoriale n’est inventée.'
      });
    } catch(e){return send(res,e.status||502,{erreur:e.message||'Service indisponible'});}
  }
  try{
    if(dashboardAssets.serve(req,res,url))return;
  }catch(error){
    if(res.headersSent)return res.end();
    console.warn('Atlas : recours aux fichiers statiques',error.message);
  }
  const pathname=url.pathname==='/'?'/index.html':url.pathname;
  let pathnameDecoded;
  try{pathnameDecoded=decodeURIComponent(pathname)}
  catch{return send(res,400,{erreur:'Chemin invalide'})}
  const file=path.resolve(PUBLIC,'.'+pathnameDecoded);
  if(!file.startsWith(PUBLIC+path.sep) && file!==path.join(PUBLIC,'index.html'))return send(res,403,{erreur:'Accès interdit'});
  if(!fs.existsSync(file)||!fs.statSync(file).isFile())return send(res,404,'Page introuvable','text/plain; charset=utf-8');
  const type=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.js')?'application/javascript':file.endsWith('.webp')?'image/webp':file.endsWith('.webm')?'video/webm':file.endsWith('.mp4')?'video/mp4':'application/octet-stream';
  // Validation conditionnelle : si le fichier n'a pas changé, aucune
  // retransmission du JS/CSS/HTML. Les nouvelles versions sont toujours
  // vérifiées, sans conserver une version périmée plusieurs semaines.
  const info=fs.statSync(file);
  const etag='W/"'+info.size+'-'+Math.floor(info.mtimeMs)+'"';
  const headers={'Content-Type':type,'X-Content-Type-Options':'nosniff',
   'ETag':etag,'Cache-Control':file.endsWith('.html')?'no-cache, must-revalidate':(privateAccess.reserve(url.pathname)?'private':'public')+', max-age=60, must-revalidate'};
  if(req.headers['if-none-match']===etag){
   res.writeHead(304,headers);return res.end();
  }
  // Safari ne lit un film que si le serveur sait en envoyer un morceau.
  if(type.startsWith('video/')){
   headers['Accept-Ranges']='bytes';
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
   if(m&&(m[1]||m[2])){
    const debut=m[1]?Number(m[1]):Math.max(0,info.size-Number(m[2])),fin=m[1]&&m[2]?Math.min(Number(m[2]),info.size-1):info.size-1;
    if(debut>fin){res.writeHead(416,{...headers,'Content-Range':'bytes */'+info.size});return res.end()}
    res.writeHead(206,{...headers,'Content-Range':`bytes ${debut}-${fin}/${info.size}`,'Content-Length':fin-debut+1});
    return fs.createReadStream(file,{start:debut,end:fin}).pipe(res);
   }
   headers['Content-Length']=info.size;
  }
  res.writeHead(200,headers);fs.createReadStream(file).pipe(res);
}).listen(PORT,'0.0.0.0',()=>{
 console.log('Atlas — port '+PORT);
 if(!privateAccess.configured?.())console.warn('Atlas accès privé fermé : définir ATLAS_PRIVE_MOT_DE_PASSE (16 caractères au minimum).');
 if(process.env.RENDER==='true'&&process.env.ATLAS_VEILLE_LECTURE)
  require('./foncier-veille-releves').releve().then(v=>console.info('ATLAS-VEILLE',v?.dernier?.date||'différée')).catch(()=>{});
 if(process.env.RENDER==='true')require('./foncier-service').warm().catch(()=>console.warn('ATLAS-FONCIER initialisation différée'));
});
