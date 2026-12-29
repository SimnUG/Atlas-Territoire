'use strict';
/* Altitudes du sol de la maquette 3D (road book 8).
 * Source : RGE ALTI de l'IGN, service public de la Géoplateforme. Seules des positions sont envoyées.
 * Une altitude absente reste absente : elle n'est ni estimée ni remplacée.
 * Le service ne sait rien entre ses propres points, espacés de 3,2 m sur 4,8 m chez nous : demander plus fin répète la même
 * valeur et dessine de fausses marches. Atlas demande donc chacun de ces points, exactement à sa place. */
const {lire}=require('./maquette-3d-batiments');
const endpoint='https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json',RESSOURCE='ign_rge_alti_wld';
const TRAME=360/2**23; // degrés entre deux points de l'IGN, vers l'est comme vers le nord
const MARGE=20,PAR_DEMANDE=1000,MAX=10000,MAX_FINE=7000,LOIN=10; // mètres, points par demande, points en tout, puis sur le terrain, mètres au loin
const METRES=111195,largeur=lat=>METRES*Math.cos(lat*Math.PI/180);
const erreur=(message,status=422)=>Object.assign(Error(message),{status});

/* ---------- les points à demander ---------- */
/* Trame régulière qui couvre un rectangle : un point de l'IGN sur pas[0] vers l'est et sur pas[1] vers le nord. */
function trame([w,s,e,n],[px,py]){
 const lon=k=>(k+.5)*TRAME-180,lat=k=>90-(k+.5)*TRAME; // k compte depuis l'ouest, puis depuis le nord
 const i0=Math.floor(((w+180)/TRAME-.5)/px)*px,i1=Math.ceil(((e+180)/TRAME-.5)/px)*px,j0=Math.ceil(((90-s)/TRAME-.5)/py)*py,j1=Math.floor(((90-n)/TRAME-.5)/py)*py;
 return{ouest:lon(i0),sud:lat(j0),dx:px*TRAME,dy:py*TRAME,nx:(i1-i0)/px+1,ny:(j0-j1)/py+1};
}
const nombre=g=>g.nx*g.ny;
/* Deux trames : tous les points de l'IGN sur le terrain et 20 m autour, puis un point tous les 10 m au plus.
 * Sur un très grand terrain, les points s'écartent pour ne pas dépasser le maximum. */
function trames(emprise,terrain){
 const lat=(terrain[1]+terrain[3])/2,x=MARGE/largeur(lat),y=MARGE/METRES,zone=[terrain[0]-x,terrain[1]-y,terrain[2]+x,terrain[3]+y];
 const tout=[Math.min(emprise[0],zone[0]),Math.min(emprise[1],zone[1]),Math.max(emprise[2],zone[2]),Math.max(emprise[3],zone[3])];
 let k=1,fine;while(nombre(fine=trame(zone,[k,k]))>MAX_FINE)k++;
 // Au loin, un multiple du pas fin : les deux trames partagent leurs points.
 const pas=m=>[m,m].map((v,i)=>k*v*Math.max(1,Math.floor(LOIN/(k*TRAME*(i?METRES:largeur(lat))))));
 let m=1,large;while(nombre(fine)+nombre(large=trame(tout,pas(m)))>MAX)m++;
 return{fine,large,ecart:Math.round(Math.max(fine.dx*largeur(lat),fine.dy*METRES)*10)/10,espace:k>1};
}
const points=g=>Array.from({length:nombre(g)},(_,k)=>[g.ouest+k%g.nx*g.dx,g.sud+Math.floor(k/g.nx)*g.dy]);

/* ---------- demander à l'IGN ---------- */
/* La limite de l'IGN est de 5 demandes par seconde pour tout le site : Atlas les espace, tous utilisateurs réunis. */
const ESPACE=260,attendre=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms)));
let prochain=0;
async function tour(){const t=Date.now(),ici=Math.max(t,prochain);prochain=ici+ESPACE;await attendre(ici-t)}
async function demander(pts,fetcher){
 await tour();
 const corps={lon:pts.map(p=>p[0].toFixed(8)).join('|'),lat:pts.map(p=>p[1].toFixed(8)).join('|'),resource:RESSOURCE,delimiter:'|',indent:'false',measures:'false',zonly:'true'};
 const r=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(corps),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('IGN HTTP '+r.status);
 const z=(await r.json())?.elevations;
 if(!Array.isArray(z)||z.length!==pts.length||!z.every(Number.isFinite))throw Error('Réponse IGN incomplète');
 return z.map(v=>v<=-1000?null:Math.round(v*100)/100); // -99999 : l'IGN n'a pas d'altitude ici
}
async function altitudes(pts,{fetcher=fetch,pause=1000}={}){
 const lots=[];for(let i=0;i<pts.length;i+=PAR_DEMANDE)lots.push(pts.slice(i,i+PAR_DEMANDE));
 return(await Promise.all(lots.map(l=>demander(l,fetcher).catch(async()=>{await attendre(pause);return demander(l,fetcher)})))).flat();
}

/* ---------- mémoire ---------- */
/* Une même trame n'est pas redemandée, même par deux personnes en même temps. Un échec n'est pas gardé. */
const GARDEES=120,memoire=new Map();
function garder(g,options){
 const cle=JSON.stringify(g);let p=memoire.get(cle);
 if(p){memoire.delete(cle);memoire.set(cle,p);return p}
 p=altitudes(points(g),options);memoire.set(cle,p);p.catch(()=>memoire.delete(cle));
 if(memoire.size>GARDEES)memoire.delete(memoire.keys().next().value);
 return p;
}
/* emprise : jusqu'au bout des voisins affichés ; terrain : le rectangle du terrain choisi, à l'intérieur. */
async function relief(emprise,terrain,options){
 if(terrain[0]>emprise[2]||terrain[2]<emprise[0]||terrain[1]>emprise[3]||terrain[3]<emprise[1])throw erreur('Emprise du terrain invalide.');
 const {fine,large,ecart,espace}=trames(emprise,terrain),r=await Promise.allSettled([fine,large].map(g=>garder(g,options))),rate=r.find(x=>x.status==='rejected');
 if(rate)throw rate.reason;
 const [a,b]=r.map(x=>x.value);
 return{fine:{...fine,z:a},large:{...large,z:b},ecart,espace,source:'https://geoservices.ign.fr/rgealti'};
}
module.exports={lire,trames,points,altitudes,relief,oublier:()=>memoire.clear(),TRAME,MAX,PAR_DEMANDE};
