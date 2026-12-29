/* La maquette en cours : objets, historique, enregistrement et actions. Aucun lien avec l'écran. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {unir,part}=node?require('./union'):root.MaquetteUnion;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./calculs'):root.MaquetteCalculs,D=node?require('./donnees'):root.MaquetteDonnees,B=node?require('./bibliotheque'):root.MaquetteBibliotheque,Z=node?require('./relief'):root.MaquetteRelief,L=node?require('./plans'):root.PlanProjet,V=node?require('./separer'):root.MaquetteSeparer,H=node?require('./etages'):root.MaquetteEtages,BA=node?require('./bandes'):root.MaquetteBandes,VO=node?require('./voies'):root.MaquetteVoies,LI=node?require('./limites'):root.MaquetteLimites,CO=node?require('./couches'):root.MaquetteCouches;
 const {add,sub,uni,tour,aire,centre,dans,propre,valide,angle,regrouper,arr}=G;
 const RETOURS=80;
 /* Le terrain de l'exemple, sous la même forme qu'un vrai terrain. */
 const FICTIF={id:null,parcelles:D.PARC.map(p=>({nom:p.nom,ps:[[p.p]]})),voisins:D.VOISINS.map(v=>({i:v.i,h:v.h,ps:[[v.p]]}))};
 const lettre=i=>String.fromCharCode(65+i%26)+(i>25?Math.floor(i/26):'');
 const lire=s=>{const x=parseFloat(String(s).replace(/[\s\u202f\u00a0m²°]/g,'').replace(',','.'));return Number.isFinite(x)?x:null};

 /* stockage : fonction qui rend le stockage du navigateur ; surChange : appelée après chaque changement. */
 function creer({stockage=()=>null,surChange=()=>{},maintenant}={}){
  const biblio=B.creer({stockage,maintenant});
  /* fiche : nom, adresse et dates de la maquette, null tant qu'elle n'est pas enregistrée.
   * refus : vrai si le navigateur n'a pas pu l'enregistrer. planAbime : vrai si un plan 2D enregistré n'a pas pu être relu. */
  const E={S:null,sel:null,etage:null,repris:[],hist:[],futur:[],outil:'choisir',trace:null,droits:false,angles:false,mesure:null,trait:null,avant:'',nid:10,fiche:null,refus:false,planAbime:false};
  /* Parcelles et bâtiments autour du terrain. Le dessin n'en garde que le nom, dans S.site. */
  let autour=null;
  const site=()=>!E.S.site?FICTIF:autour?.id===E.S.site?autour:{id:E.S.site,perdu:true,parcelles:[],voisins:[]};
  const neuf=(kind,pts,o={})=>({id:E.nid++,kind,pts,n:3,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,nom:'',...o});
  const depart=()=>{E.nid=10;return D.exemple(neuf)};
  const obj=id=>E.S.objs.find(o=>o.id===id),choisi=()=>obj(E.sel);
  const bats=()=>E.S.objs.filter(o=>o.kind==='bat'),terrains=()=>E.S.objs.filter(o=>o.kind==='terrain');
  /* Les plans 2D de la maquette en cours, et leur dernier enregistrement. */
  const plans=L.creer({batiments:bats,pente:o=>relief.pente(o),compter:(o,v)=>{for(const p of o.parts?.map(p=>obj(p.id))||[o])if(v)p.rdjCompte=true;else delete p.rdjCompte;valider()},surChange:()=>garderPlans(),reglage:{lire:()=>JSON.stringify(E.S.places||{}),ecrire:t=>dimensionner(JSON.parse(t))}});let plansGardes=null;
  const axe=()=>{const t=terrains()[0];return t?angle(t.pts):0};
  /* Ratio du projet : surface habitable / surface de plancher. Il n'est écrit dans le dessin que s'il a été changé. */
  const ratio=()=>E.S.ratio??C.RATIO.depart,leRatio=()=>E.S.ratio===undefined?{}:{ratio:E.S.ratio};
  /* Dimensions des places du projet : parkings extérieurs, rez-de-chaussée et sous-sols. Seul ce qui a été changé est écrit dans le dessin. */
  const dimensions=()=>({...C.PLACE,...E.S.places}),lesPlaces=()=>E.S.places?{places:E.S.places}:{};
  const places=o=>C.places(o,dimensions());
  /* Tous les chiffres du projet, dans la variante active. */
  const bilan=()=>C.totaux(E.S.objs,ratio(),{dim:dimensions(),info});
  /* bas : le nom du niveau bas quand la pente en a fait un RDJ ou un sous-sol. */
  const info=o=>{const i=plans.info(plans.active,o),bas=i?.rdc&&relief.noms(o)?.[0];return bas?{...i,bas}:i};
  /* Vrai si le rez-de-jardin de ce bâtiment comptait dans les surfaces, et qu'il est mis de côté parce que le terrain est montré plat. */
  const rdjDeCote=o=>!relief.actif()&&!o.z0&&!o.sansRdj&&!!(o.rdjCompte||L.enParking(plans.garde(o)?.rdj))&&(!relief.complet()||relief.batiment(o).ajoute);
  /* Le sol relevé par l'IGN, gardé avec les parcelles, et les calculs du relief. null : pas d'altitudes ici. */
  let releve={};
  const solDe=()=>{const r=E.S.site&&autour?.id===E.S.site?autour.relief||null:null;if(releve.de!==r)releve={de:r,sol:r&&Z.sol(r)};return releve.sol||null};
  const relief=Z.creer({dessin:()=>E.S,autour:solDe,places});
  const nomBat=()=>{let i=0;while(E.S.objs.some(o=>o.nom==='Bâtiment '+lettre(i)))i++;return'Bâtiment '+lettre(i)};

  /* ---------- historique et sauvegarde ---------- */
  /* Le nom, l'adresse et les dates d'une maquette, sans son dessin. */
  const entete=({S,nid,plans,vues,...fiche})=>fiche;
  const dessin=()=>({...E.fiche,nid:E.nid,S:E.S,plans:plans.rien()?null:plans.donnees()});
  /* La maquette entière : son dessin, ses plans et ses vues. */
  const complete=()=>biblio.complete(dessin());
  /* Les vues de la perspective, gardées à côté du dessin : en prendre une ne change ni le projet, ni sa date, ni l'historique.
   * Elles sont relues à chaque fois, un autre onglet a pu en ajouter. */
  const vues={
   lire:()=>E.fiche?biblio.lireVues(E.fiche.id):[],
   ajouter(v){if(!E.fiche)garder();const l=vues.lire();return l.length<B.VUES_MAX&&biblio.ecrireVues(E.fiche.id,[v,...l])},
   retirer(id){const l=vues.lire();return l.some(v=>v.id===id)&&biblio.ecrireVues(E.fiche.id,l.filter(v=>v.id!==id))}
  };
  function garder(modifiee=true){
   if(!E.fiche){E.fiche=biblio.neuve();biblio.marquer(E.fiche.id)}
   if(modifiee)E.fiche.modifie=biblio.heure();
   const f=dessin(),t=f.plans&&JSON.stringify(f.plans);
   E.refus=!biblio.ecrire(f)||(t!==plansGardes||E.refus)&&!biblio.ecrirePlans(f.id,t);if(!E.refus)plansGardes=t;
  }
  /* Enregistrer après une action sur les plans. Sans changement, la date de la maquette ne bouge pas. */
  function garderPlans(){
   const t=plans.rien()?null:JSON.stringify(plans.donnees());if(t!==plansGardes||E.refus)garder();
   return!E.refus;
  }
  /* Reprendre les plans enregistrés avec la maquette. */
  function relirePlans(){
   plansGardes=E.fiche?biblio.lirePlans(E.fiche.id):null;E.planAbime=false;let d=null;
   if(plansGardes){try{d=JSON.parse(plansGardes)}catch{}d=L.controler(d,bats().map(o=>o.id),()=>{E.planAbime=true})}
   plans.charger(d);
  }
  /* Si la place manque, les altitudes seules sont laissées de côté : Atlas les relira à l'ouverture. */
  const garderAutour=()=>{if(!E.fiche||biblio.ecrireTerrain(E.fiche.id,autour)||!autour.relief)return;const {relief:r,...reste}=autour;biblio.ecrireTerrain(E.fiche.id,reste)};
  /* Chaque partie d'un bâtiment séparé retrouve celles qui la touchent. */
  const lier=()=>V.relier(E.S.objs,bats,relief.base);
  /* Les parties d'un même bâtiment : ce qu'elles ont en commun, leur nom et leurs plans suivent chaque changement (road book 9).
   * voulu : l'action vient de réunir ou de séparer des parties, et a déjà dit ce que deviennent les plans. */
  let voulu=false;
  function accorder(){
   if(!E.avant.includes('"corps":')&&!bats().some(o=>o.corps!==undefined))return;
   const vieux=JSON.parse(E.avant).objs.filter(o=>o.kind==='bat'),anciens=new Map(vieux.map(o=>[o.id,o]));V.relier(vieux,()=>vieux,relief.base);
   for(const u of voulu?[]:V.unites(vieux).filter(u=>u.parts)){
    const restent=u.parts.map(p=>obj(p.id)).filter(Boolean),l=V.unites(restent);if(!restent.length||l.length===1&&V.cle(l[0])===u.id)continue;
    // Une partie supprimée ou décollée : chaque reste garde sa part du plan, sous une nouvelle version. L'ancienne attend « Annuler ».
    if(!obj(V.premiere(u.parts).id))V.premiere(restent).nom=u.nom;
    for(const p of restent)p.vp=E.nid++;plans.partager(u,V.unites(restent));
   }
   for(const u of V.unites(bats())){
    if(!u.parts){delete u.corps;continue}const t=V.premiere(u.parts);
    for(const k of V.COMMUNS){const c=u.parts.find(p=>anciens.get(p.id)&&anciens.get(p.id)[k]!==p[k])||t,v=voulu?t[k]:c[k];for(const p of u.parts)if(v===undefined)delete p[k];else p[k]=v}
    for(const p of u.parts)p.corps=t.id;
   }
   if(voulu)plans.relayer();
  }
  /* ---------- un seul étage (road book 9) ---------- */
  /* Les niveaux dont le contour peut changer seul : les étages courants et les attiques. Ni les combles, ni le RDJ, ni les sous-sols. */
  const hautsPropres=o=>o.toit==='attique'?C.hautsDe(o):[],modifiables=o=>[...Array(o.n+hautsPropres(o).length).keys()];
  const contourNiveau=(o,i)=>i<o.n?C.etageDe(o,i):hautsPropres(o)[i-o.n]?.c,commun=(o,i)=>i<o.n?o.pts:hautsPropres(o)[i-o.n]?.auto; // commun : ce qu'il serait sans modification
  const APPUI=1,VIDE='Cet étage ne tiendrait sur rien.',DEDANS='Cet étage entrerait dans l’autre partie du bâtiment.';
  /* Le premier niveau qui ne recouvre pas celui du dessous d'au moins 1 m², ou undefined. */
  const flottant=o=>modifiables(o).slice(1).find(i=>(o.propres?.[C.cleNiveau(o,i)]||o.propres?.[C.cleNiveau(o,i-1)])&&G.morceaux(contourNiveau(o,i)).some(m=>V.commun([m],G.morceaux(contourNiveau(o,i-1)),1e-6).reduce((s,p)=>s+aire(p),0)<Math.min(APPUI,aire(m)/2)));
  /* L'étage choisi seul : {o, i, m : son morceau, pour un attique en plusieurs}, ou null. */
  function etage(){
   const e=E.etage;if(!e)return null;const o=obj(e.id);if(!o||E.sel!==e.id||!modifiables(o).includes(e.i)){E.etage=null;return null}
   return{o,i:e.i,m:Math.min(e.m,G.morceaux(contourNiveau(o,e.i)).length-1)};
  }
  function choisirEtage(o,i,m=0){E.etage=null;if(!o||o.kind!=='bat'||!modifiables(o).includes(i))return false;E.sel=o.id;E.etage={id:o.id,i,m};return true}
  /* Donner ces contours, {niveau : contour, ou null pour reprendre celui du bâtiment}, d'un seul coup. Rend la raison d'un refus, ou null ; rien n'est alors changé. */
  function poserEtages(o,l){
   const avant=o.propres,p={...avant};
   for(const [k,c] of Object.entries(l)){const i=+k,cle=C.cleNiveau(o,i);if(c)p[cle]={base:copieDe(commun(o,i)),pts:copieDe(c)};else delete p[cle]}
   o.propres=p;let refus=flottant(o)!==undefined?VIDE:null;
   for(const k of Object.keys(l))for(const v of V.voisines(o)){const i=+k,q=l[k]&&i<v.o.n+hautsPropres(v.o).length&&contourNiveau(v.o,i);if(q&&!refus&&V.commun(G.morceaux(contourNiveau(o,i)),G.morceaux(q),.05).length&&!V.commun(G.morceaux(commun(o,i)),G.morceaux(q),.05).length)refus=DEDANS}
   if(refus||!Object.keys(p).length){if(refus&&avant)o.propres=avant;else delete o.propres}
   return refus;
  }
  /* Tirer ou pousser l'étage i : son morceau m prend le contour p. Rend false si la forme est impossible, une phrase si l'étage ne tient pas, ou null. */
  function tirerEtage(o,i,m,p){
   if(!valide(p)||aire(p)<H.MINI)return false;const c=G.morceaux(contourNiveau(o,i)).map((x,k)=>k===m?p:x);
   if(c.length>1&&V.reunir(c).length<c.length)return false;return poserEtages(o,{[i]:G.unContour(c)});
  }
  /* Un étage remis à la souris dans l'alignement du bâtiment redevient ordinaire, même s'il lui reste des points le long de ses façades. */
  function simplifierEtage(o,i){if(o.propres?.[C.cleNiveau(o,i)]&&H.memes(contourNiveau(o,i),commun(o,i)))poserEtages(o,{[i]:null})}
  const memeSorte=(o,i)=>modifiables(o).filter(k=>k!==i&&k<o.n===i<o.n); // les niveaux auxquels « Appliquer aussi à… » peut donner ce contour
  function reprendreContour(o,i){const r=poserEtages(o,{[i]:null});return r||(conclure()?r:DEPASSE)}
  function appliquerAussi(o,i,l){const c=contourNiveau(o,i),r=poserEtages(o,Object.fromEntries(l.map(k=>[k,c])));return r||(conclure()?r:DEPASSE)}
  /* Après chaque changement, les contours propres repartent du bâtiment tel qu'il est : l'écart reste le même. Un étage revenu au contour commun n'est plus à part.
   * Un étage qui ne tient plus sur rien reprend le contour du bâtiment, et E.repris le nomme. */
  const proches=(a,b)=>{const x=G.morceaux(a),y=G.morceaux(b);return x.length===y.length&&x.every((p,i)=>p.length===y[i].length&&p.every((q,k)=>G.lg(sub(q,y[i][k]))<1e-6))};
  function ranger(){
   E.repris=[];
   for(const o of bats())if(o.propres){
    const mettre=(k,e,base)=>{
     const r=H.suivre(e.base,e.pts,base),p={...o.propres};if(H.memes(r.pts,base)&&G.morceaux(r.pts).flat().length===G.morceaux(base).flat().length)delete p[k];else if(!proches(e.base,base))p[k]={base:copieDe(base),pts:copieDe(r.pts),...(r.fixe||e.fixe?{fixe:true}:{})};o.propres=p;
    };
    for(const [k,e] of Object.entries(o.propres))if(k[0]!=='h')mettre(k,e,o.pts);
    for(let k=0;k<hautsPropres(o).length;k++){const cle=C.cleNiveau(o,o.n+k);if(o.propres[cle])mettre(cle,o.propres[cle],hautsPropres(o)[k].auto)}
    for(let i;(i=flottant(o))!==undefined;){const j=o.propres[C.cleNiveau(o,i)]?i:i-1;E.repris.push(relief.nomNiveau(o,j));const p={...o.propres};delete p[C.cleNiveau(o,j)];o.propres=p}
    if(!Object.keys(o.propres).length)delete o.propres;
   }
  }
  function valider(){
   lier();accorder();ranger();elaguer();CO.ranger(E.S);
   const j=JSON.stringify(E.S);
   if(j!==E.avant){E.hist.push(E.avant);if(E.hist.length>RETOURS)E.hist.shift();E.futur=[];E.avant=j;garder()}
   surChange();
  }
  /* ---------- les couches (road book 11) ---------- */
  const couches=()=>CO.ordre(E.S),visible=o=>CO.visibles(E.S)(o.id);
  /* Mettre un élément à la place i, comptée du dessous. fin : le geste est terminé, et s'annule en une fois. */
  function placerCouche(id,i,fin=true){const r=CO.deplacer(E.S,id,i);if(fin)valider();return r}
  /* Passer au-dessus (1) ou en dessous (-1) du prochain élément qui se recouvre avec lui. */
  const sauter=(id,sens)=>{const i=CO.prochain(E.S,id,sens);if(i<0)return false;placerCouche(id,i);return true};
  /* Ce qui est caché d'un élément : {places, aire}. */
  const recouvert=o=>{const v=visible(o);return{aire:v.cache,places:o.kind==='parking'?CO.placesCachees(places(o).cases,v.dessus).length:0}};
  /* ---------- « Rester dans le terrain » (road book 11) ---------- */
  const DEPASSE='Cette valeur dépasse du terrain. L’ancienne est conservée.',PASPLACE='Cette forme ne tient pas dans le terrain.',SORT='Cette forme sortirait du terrain. Rien n’a changé.';
  const limites=()=>terrains().map(t=>t.pts),garde=()=>!E.S.horsTerrain&&terrains().length>0;
  const contours=l=>l.map(o=>o.kind==='bat'?C.silhouette(o):o.pts),ensemble=o=>o.kind==='bat'?V.membres(o):[o];
  /* Vrai si l'objet tient dans le terrain, ou s'il n'en sort pas plus que ref. */
  const accepte=(l,ref,jeu)=>LI.tient(l,limites(),jeu)||ref>0&&LI.hors(l,limites())<=ref+1e-4;
  /* Finir une action : si elle fait sortir un objet du terrain, ou sortir davantage celui qui dépassait, rien ne change. Rend false, et E.dit le dit. */
  function conclure(dit=DEPASSE){
   if(garde()){
    const avant=JSON.parse(E.avant),lire=l=>JSON.stringify(l.filter(o=>o.kind==='terrain').map(o=>o.pts)),l=new Map(avant.objs.map(o=>[o.id,o]));lier();
    if(lire(avant.objs)===lire(E.S.objs))for(const o of E.S.objs){
     const a=l.get(o.id);if(o.kind==='terrain'||a&&JSON.stringify(a)===JSON.stringify(o))continue;const u=ensemble(o),c=contours(u);if(LI.tient(c,limites(),LI.JEU))continue;
     const v=u.map(p=>l.get(p.id));if(v.every(Boolean)&&accepte(c,LI.hors(contours(v),limites()),LI.JEU))continue;
     E.S=avant;lier();if(!choisi())E.sel=null;E.dit=dit;surChange();return false;
    }
   }
   valider();return true;
  }
  /* Un geste sur o. faire(x) lui donne la forme du geste arrivé en x, toujours depuis le départ, et rend false si elle est impossible. de : le dernier x permis ; vers : celui de la souris.
   * droit : l'objet se déplace sans tourner ni se déformer, un seul contour suffit. Rend le x atteint : contre la limite, l'objet s'arrête, ou glisse le long. */
  function limiter(o,faire,de,vers,glisse=true,droit=false){
   if(!garde())return faire(vers)===false?(faire(de),de):vers;
   let forme=()=>contours(ensemble(o));faire(de);const jeu=LI.tient(forme(),limites())?LI.PRES:LI.JEU,ref=LI.tient(forme(),limites(),jeu)?0:LI.hors(forme(),limites());let ok=x=>faire(x)!==false&&accepte(forme(),ref,jeu),mettre=faire;
   if(droit){const l=forme();let ici=de;const pousse=x=>l.map(p=>p.map(a=>add(a,sub(x,de))));mettre=x=>{ici=x};forme=()=>pousse(ici);ok=x=>accepte(pousse(x),ref,jeu)}
   const x=LI.glisser(ok,de,vers,glisse?x=>{mettre(x);return LI.contacts(forme(),limites())}:undefined);faire(x);return x;
  }
  function resterDedans(oui){if(oui)delete E.S.horsTerrain;else E.S.horsTerrain=true;valider()}
  /* Le point d'un tracé : dans le terrain, et relié au précédent sans en sortir. droit : il reste sur son trait. */
  function pointDedans(s,dernier,droit){
   if(!garde())return s;const l=limites(),r=dernier&&droit?s:LI.ramener(s,l),ok=q=>l.some(t=>LI.dedans([dernier,q],t,LI.JEU));if(!dernier)return r;return add(dernier,sub(r,dernier),LI.avancer(ok,dernier,r));
  }
  function aller(de,vers){
   if(!de.length)return;
   vers.push(E.avant);E.avant=de.pop();E.S=JSON.parse(E.avant);lier();
   if(!choisi())E.sel=null;
   E.trace=E.mesure=E.trait=null;garder();surChange();
  }
  const annuler=()=>aller(E.hist,E.futur);
  /* « Rétablir » une séparation la refait sur les plans d'aujourd'hui, s'ils ont changé depuis. */
  function retablir(){
   const avant=coupes.map(c=>{const o=obj(c.de);return o&&{o,u:V.unite(o)}}),deux=reunions.map(r=>r.ids.map(obj));aller(E.futur,E.hist);
   reunions.forEach((r,i)=>{const [p,q]=deux[i],x=obj(r.vers);if(!p||!q||!x||obj(p.id))return;const photo=photos(p,q);if(photo===r.photo)return;plans.reunir(p,q,x);r.photo=photo;plans.brancher();garderPlans();surChange()});
   coupes.forEach((c,i)=>{
    const a=avant[i],parts=c.ids.map(obj);if(!a||obj(c.de)||parts.includes(undefined))return;const k=V.cle(a.u),photo=plans.empreinte(k);if(photo===c.photo)return;
    plans.separer(a.o,parts,a.u,V.unites([...parts,...(a.u.parts||[]).map(p=>obj(p.id)).filter(Boolean)]));c.photo=photo;plans.brancher();garderPlans();surChange();
   });
  }
  const coupes=[],reunions=[]; // les séparations faites depuis l'ouverture de la page, et celles qui ont été réinitialisées
  /* Numéros des parcelles choisies, d'après leurs références : le cadastre relu peut les avoir rangées autrement. */
  function renumeroter(){
   const l=site().parcelles,de=E.S.objs.flatMap(o=>o.de||[]);
   if(!E.S.site||site().perdu||B.perimetre(E.S.parc.map(i=>l[i]?.id||''))===B.perimetre(de))return;
   E.S.parc=de.map(id=>l.findIndex(p=>p.id===id)).filter(i=>i>=0);
  }
  /* Ouvrir une maquette enregistrée, ou la dernière ouverte. Rend false si elle n'existe pas. */
  function reprendre(id){
   const f=id?biblio.lire(id):biblio.derniere();if(!f)return false;
   E.fiche=entete(f);E.S=f.S;E.nid=f.nid;E.refus=false;autour=f.S.site?biblio.terrain(f.id):null;renumeroter();
   E.sel=f.S.objs.find(o=>o.kind==='bat')?.id??null;E.outil='choisir';E.trace=E.mesure=null;
   E.hist=[];E.futur=[];E.avant=JSON.stringify(E.S);biblio.marquer(f.id);lier();relirePlans();
   return true;
  }
  /* Relire la maquette si un autre onglet l'a changée. Rend false si elle a été supprimée. */
  function synchroniser(){
   if(!E.fiche||E.refus)return true;
   const f=biblio.lire(E.fiche.id);if(!f){plansGardes=null;return false} // supprimée ailleurs : ses plans seront réécrits avec elle
   const j=JSON.stringify(f.S);
   E.fiche=entete(f);E.nid=Math.max(E.nid,f.nid);
   if(j!==E.avant){E.hist.push(E.avant);E.futur=[];E.avant=j;E.S=f.S;if(!choisi())E.sel=null;E.mesure=null;lier()}
   if(biblio.lirePlans(f.id)!==plansGardes)relirePlans();
   surChange();return true;
  }
  /* Continuer sur une copie : la maquette d'origine reste telle qu'elle est. Rend false si elle n'a pas pu être enregistrée. */
  function variante(){
   if(!E.fiche)garder();
   const f=biblio.variante(complete());if(!f)return false;
   E.fiche=entete(f);plansGardes=biblio.lirePlans(f.id);biblio.marquer(f.id);surChange();return true;
  }
  function vider(){E.S={parc:[],mes:[],objs:[],...(E.S.site?{site:E.S.site}:{}),...leRatio(),...lesPlaces(),...(E.S.relief?{relief:true}:{}),...(E.S.rdj?{rdj:E.S.rdj}:{}),...(E.S.horsTerrain?{horsTerrain:true}:{})};E.sel=null;E.outil='parcelles';E.trace=E.mesure=null;valider()}
  /* Depuis un vrai terrain, l'exemple s'ouvre à part et la maquette en cours reste enregistrée : rend true. */
  function exemple(){
   if(E.S.site){
    const modele=JSON.stringify(depart()),deja=biblio.toutes().find(f=>!f.S.site&&JSON.stringify(f.S)===modele);
    if(!deja||!reprendre(deja.id)){
     E.S=depart();E.sel=E.S.objs.find(o=>o.kind==='bat').id;E.outil='choisir';E.trace=E.mesure=null;
     E.fiche=autour=null;relirePlans();E.hist=[];E.futur=[];E.avant=JSON.stringify(E.S);garder();
    }
    surChange();return true;
   }
   const k=E.nid;E.S=depart();E.nid=Math.max(k,E.nid);
   E.sel=E.S.objs.find(o=>o.kind==='bat').id;E.outil='choisir';E.trace=E.mesure=null;valider();
  }

  /* Références des parcelles du projet : celles du terrain, ou à défaut celles demandées à l'ouverture. */
  const parcelles=()=>B.parcelles(E.S);
  /* Enregistrer l'adresse postale du terrain avec la maquette. */
  function situer(adresse){if(E.fiche){E.fiche.adresse=adresse;garder(false)}}
  /* Ouvrir un vrai terrain, avec les parcelles choisies regroupées : une nouvelle maquette, les autres restent.
   * surPlace : le terrain change dans la maquette en cours, quand rien n'y est encore dessiné.
   * seul : t est donné sans ses voisines, à relire à l'ouverture.
   * Un nouveau terrain se montre avec son relief dès que ses altitudes sont là ; d'ici là, il est plat. */
  function ouvrirTerrain(t,{adresse=null,surPlace=false,seul=false}={}){
   if(!surPlace)E.fiche=null;
   if(!E.fiche){E.fiche=biblio.neuve();biblio.marquer(E.fiche.id)}
   Object.assign(E.fiche,{adresse,commune:t.commune||null,centre:t.centre});
   autour=t;E.S={parc:[],mes:[],objs:[],site:t.id,relief:true,...(surPlace?{...leRatio(),...lesPlaces(),...(E.S.rdj?{rdj:E.S.rdj}:{})}:{})};
   for(let i=0;i<t.choisies;i++)E.S.parc.push(i);
   E.S.objs=terrainsDe(E.S.parc);
   E.sel=null;E.outil='choisir';E.trace=E.mesure=null;relirePlans();
   // Rien à retrouver avant ce terrain : « Annuler » n'y ramène pas.
   E.hist=[];E.futur=[];E.avant=JSON.stringify(E.S);garder();if(!seul)garderAutour();surChange();
  }
  /* Garder un terrain dans « Mes maquettes » sans l'ouvrir. Rend false si le navigateur refuse. */
  function enregistrerTerrain(t,adresse){ouvrirTerrain(t,{adresse,seul:true});return!E.refus}
  /* Remettre les parcelles et les bâtiments autour d'une maquette, sans toucher au dessin. */
  function remettreTerrain(t){
   t.id=E.S.site;autour=t;renumeroter();E.avant=JSON.stringify(E.S);
   E.fiche.commune??=t.commune||null;E.fiche.centre??=t.centre;garder(false);garderAutour();surChange();
  }

  /* ---------- actions ---------- */
  /* droits : « Angles droits », éteint à chaque nouveau tracé. */
  function prendre(o,k){E.outil=o;E.etage=null;E.droits=false;E.mesure=E.trait=null;E.trace=k?{kind:k,pts:[],cur:null}:null;surChange()}
  function supprimer(){
   const o=choisi();if(!o)return;
   if(o.kind==='terrain'&&o.src==='parc')E.S.parc=[];
   E.S.objs=E.S.objs.filter(x=>x!==o);E.sel=null;valider();
  }
  function dupliquer(){
   const o=choisi();if(!o||o.kind==='terrain')return;
   const w=angle(o.kind==='arbre'?terrains()[0]?.pts||[[0,0],[1,0],[1,1]]:o.pts),r=o.kind==='arbre'?4:3;
   const c={...JSON.parse(JSON.stringify(o)),id:E.nid++,nom:o.kind==='bat'?nomBat():o.nom};for(const k of ['souche','branche','enPlus','coupe','corps','vp'])delete c[k]; // une copie ne fait plus partie du bâtiment séparé
   for(const k of ['pts','milieu'])if(c[k])c[k]=c[k].map(a=>add(a,[Math.cos(w),Math.sin(w)],r));
   if(garde()){ // la copie se place là où elle tient, au plus près
    const p=C.silhouette(c),x=LI.tient([p],limites())?p:LI.placer(p,centre(p),limites())?.pts;if(!x){E.dit=PASPLACE;surChange();return}
    const d=sub(x[0],p[0]);if(G.lg(d)>0)for(const k of ['pts','milieu'])if(c[k])c[k]=c[k].map(a=>add(a,d));
   }
   E.S.objs.push(c);E.sel=c.id;if(CO.seRange(c))CO.deplacer(E.S,c.id,CO.ordre(E.S).filter(x=>x!==c).findIndex(x=>x.id===o.id)+1); // juste au-dessus de son original
   conclure(PASPLACE);
  }
  /* Séparer le bâtiment o par un trait droit de a à b, deux points de ses façades. Le plus grand morceau garde son nom ; l'autre reçoit le premier nom libre.
   * Rien d'autre ne bouge : altitude, niveaux, toit, style, sous-sols et surfaces. Rend {refus}, ou {ids, perdus} : le plus grand d'abord, et ce qui était sur le trait des plans. */
  function separer(o,a,b){
   const c=V.couper(o.pts,a,b);if(c.refus)return c;
   const avant=C.parts(o),S=aire(o.pts),pente=relief.complet()&&!o.z0?relief.batiment(o):null,toit=o.toit==='pente'&&(C.moule(o)||C.dernier(o)),{enPlus,coupe,moule,corps,vp,propres,...base}=JSON.parse(JSON.stringify(o)),u=V.unite(o),autres=V.membres(o).filter(p=>p!==o);
   // Le trait coupe chaque étage selon son propre contour.
   const etages=[{},{}],coupes2=[];
   for(const k of Object.keys(propres||{})){
    const i=k[0]==='h'?o.n+(+k.slice(4)||1)-1:+k,la=modifiables(o).includes(i);if(!la&&k[0]==='h')continue;
    const l=H.couper(la?contourNiveau(o,i):C.etageDe(o,i),c.morceaux,a,b);
    if(l.some(x=>!x||i<o.n&&G.morceaux(x).length>1||G.morceaux(x).some(m=>!valide(m)))){if(!la)continue;return{refus:l.includes(null)?relief.nomNiveau(o,i)+' ne serait que d’un seul côté du trait. Le déplacer, ou reprendre le contour du bâtiment.':relief.nomNiveau(o,i)+' serait coupé en plusieurs morceaux. Déplacer le trait.'}}
    if(k[0]==='h')coupes2.push([k,l]);else l.forEach((x,j)=>{if(!H.memes(x,c.morceaux[j]))etages[j][k]={base:copieDe(c.morceaux[j]),pts:x}});
   }
   const parts=c.morceaux.map((pts,i)=>({...copieDe(base),id:E.nid++,pts,souche:o.souche??o.id,branche:(o.branche||'')+(i+1),...(pente?{alt:pente.rdc}:{}),...(Object.keys(etages[i]).length?{propres:etages[i]}:{})}));
   if(toit)for(const p of parts)p.moule={de:copieDe(C.dernier(p)),tout:copieDe(toit)};
   const l=parts.slice().sort((p,q)=>aire(q.pts)-aire(p.pts));l[1].nom=nomBat();
   const objs=E.S.objs.flatMap(x=>x===o?parts:[x]);V.relier(objs,()=>objs.filter(x=>x.kind==='bat'),relief.base);
   for(const [k,l] of coupes2)parts.forEach((p,j)=>{const h=hautsPropres(p)[(+k.slice(4)||1)-1];if(h&&!H.memes(l[j],h.auto))p.propres={...p.propres,[k]:{base:copieDe(h.auto),pts:l[j]}}});
   // Coupée dans un bâtiment réuni, la plus grande partie qui le touche encore y reste ; l'autre devient indépendante.
   const reste=l.find(p=>autres.some(q=>V.touche(p.pts,q.pts)));if(reste){const c=o.id===corps?reste.id:corps;for(const p of [reste,...autres])p.corps=c}
   // Un attique ou des combles qui ne tiennent que d'un côté : ce côté compte la surface entière, le total ne bouge pas.
   avant.forEach((x,k)=>{const manque=x*S-parts.reduce((s,p)=>s+(C.parts(p)[k]||0)*aire(p.pts),0),q=l.find(p=>C.parts(p).length>k);if((manque>1e-6||propres&&manque<-1e-6)&&q){const m2=q.enPlus?.m2||[];while(m2.length<k)m2.push(0);m2[k]=(m2[k]||0)+manque;q.enPlus={cle:C.cleEnPlus(q),m2}}});
   if(pente)for(const p of parts){const x=relief.batiment(p);if(x.possible!==pente.possible||x.lui!==pente.lui||x.sousSol!==pente.sousSol)p.coupe={cle:relief.cleCoupe(p),ajoute:pente.possible,lui:pente.lui,sousSol:pente.sousSol}}
   const suite=V.unites([...parts,...autres]);for(const x of suite)for(const p of x.parts||[x])if(autres.includes(p)&&!(x.parts||[]).some(p=>parts.includes(p)))p.vp=E.nid++;
   const photo=plans.empreinte(V.cle(u)),perdus=plans.separer(o,parts,u,V.unites([...parts,...autres])),ids=l.map(p=>p.id);
   E.S.objs=objs;E.sel=ids[0];E.outil='choisir';E.trace=E.mesure=E.trait=null;coupes.push({de:o.id,ids,photo});
   // De quoi retrouver le bâtiment entier : lui, et ce que ses parties étaient juste après la coupe.
   voulu=true;try{lier();accorder();ranger()}finally{voulu=false}
   E.S.coupes=[...(E.S.coupes||[]),{de:copieDe(o),ids,apres:ids.map(i=>trace(obj(i)))}];vouloir();return{ids,perdus};
  }
  /* ---------- réinitialiser une séparation (road book 11) ---------- */
  /* L'empreinte d'une partie, sans son nom ni le choix « Le même bâtiment » : ils ne changent pas sa forme. */
  function trace(o){const {nom,corps,vp,...r}=B.objet(o),ranger=x=>Array.isArray(x)?x.map(ranger):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ranger(x[k])])):x;
   let a=0xdeadbeef,b=0x41c6ce57;for(const c of JSON.stringify(ranger(r))){const k=c.codePointAt(0);a=Math.imul(a^k,2654435761);b=Math.imul(b^k,1597334677)}return(a>>>0).toString(36)+'-'+(b>>>0).toString(36)}
  /* Une coupe dont un côté a entièrement disparu ne peut plus être défaite. */
  function elaguer(){
   if(!E.S.coupes)return;const l=E.S.coupes,la=i=>!!obj(i)||l.some(c=>c.de.id===i&&c.ids.some(la)),r=l.filter(c=>c.ids.every(la)&&!obj(c.de.id));if(r.length)E.S.coupes=r;else delete E.S.coupes;
  }
  const photos=(p,q)=>[p,q,...(V.groupe(p)?[V.unite(p)]:[])].map(o=>plans.empreinte(V.cle(o))).join();
  /* Les deux côtés de la dernière coupe du bâtiment o : [les parties qui portent sa marque, celles de l'autre côté], ou null. */
  function derniereCoupe(o){
   if(o?.kind!=='bat'||o.souche===undefined||!o.branche)return null;const debut=o.branche.slice(0,-1),l=[1,2].map(k=>bats().filter(p=>p.souche===o.souche&&p.branche?.startsWith(debut+k)));return l.every(x=>x.length)?l:null;
  }
  const LOIN='Ces deux parties ne se touchent plus. Les rapprocher pour les réunir.',VIDE_DEDANS='Ces deux parties entourent un vide : elles ne peuvent pas être réunies.';
  /* Le bâtiment entier à partir de ses deux parties p et q. Rend {refus}, ou {x, meme : rien n'avait changé, de : la partie qui donne ses niveaux, sans : [ce qui n'est pas repris]}. */
  function entier(p,q){
   const c=(E.S.coupes||[]).find(c=>[p.id,q.id].every(i=>c.ids.includes(i))),ensemble=V.membres(p).includes(q),grande=aire(p.pts)>=aire(q.pts)?p:q;
   const tient=ensemble&&[p,q].find(o=>o===V.premiere(V.membres(p)))||c&&[p,q].find(o=>o.id===c.ids[0])||grande;
   if(c&&[p,q].every(o=>trace(o)===c.apres[c.ids.indexOf(o.id)])){const x=copieDe(c.de);x.nom=tient.nom;return{x,meme:true,de:tient,sans:[]}}
   const l=V.assembler([p.pts,q.pts]);if(l.length!==1||!V.touche(p.pts,q.pts)&&!V.commun([p.pts],[q.pts],.05).length)return{refus:LOIN};
   if(aire(l[0])>aire(p.pts)+aire(q.pts)+.05)return{refus:VIDE_DEDANS};
   const de=c&&[p,q].find(o=>o.nom===c.de.nom)||tient,autre=de===p?q:p,{enPlus,coupe,moule,corps,vp,propres,souche,branche,...reste}=copieDe(de),debut=p.branche.slice(0,-1),x={...reste,id:E.nid++,nom:tient.nom,pts:l[0],...(debut?{souche,branche:debut}:{})},sans=[];
   // Les étages qui avaient leur propre contour le gardent, réunis.
   const siens={};for(let i=0;i<x.n;i++){if(![p,q].some(o=>i<o.n&&o.propres?.[i]))continue;const u=V.assembler([p,q].flatMap(o=>G.morceaux(i<o.n?contourNiveau(o,i):o.pts)));if(u.length===1&&valide(u[0])){if(!H.memes(u[0],x.pts))siens[i]={base:copieDe(x.pts),pts:u[0]}}else sans.push('le contour propre de '+relief.nomNiveau(de,i))}
   if(Object.keys(siens).length)x.propres=siens;if([p,q].some(o=>Object.keys(o.propres||{}).some(k=>k[0]==='h')))sans.push('le contour propre du dernier niveau');
   const n=niveauxDe(autre).slice(niveauxDe(x).length);if(n.length)sans.push((n.length>1?'les '+n.length+' derniers niveaux de ':'le dernier niveau de ')+autre.nom);
   if((autre.sous||0)>(x.sous||0))sans.push((autre.sous-(x.sous||0)>1?'les sous-sols les plus profonds de ':'le sous-sol le plus profond de ')+autre.nom);
   return{x,meme:false,de,sans};
  }
  const niveauxDe=o=>[...Array(o.n+C.hauts(o).length).keys()];
  /* Défaire la dernière coupe du bâtiment o. L'autre côté, s'il a été recoupé depuis, est d'abord réuni.
   * Rend {refus}, ou {id, meme, de : nom, niveaux, sans, perdus}. */
  function reinitialiser(o){
   const cotes=derniereCoupe(o);if(!cotes)return{refus:null};const debut=o.branche.length-1,avant=E.S,nid=E.nid;E.S=copieDe(E.S);lier();
   let l=cotes.flat().map(p=>obj(p.id)),r=null;const faits=[],sans=[],perdus=[];
   while(l.length>1||r===null){
    const p=l.slice().sort((a,b)=>b.branche.length-a.branche.length)[0],q=l.find(x=>x!==p&&x.branche.length===p.branche.length&&x.branche.slice(0,-1)===p.branche.slice(0,-1));
    if(!q){p.branche=p.branche.slice(0,-1);continue} // l'autre moitié a été supprimée : celle-ci prend la place du tout
    r=entier(p,q);if(r.refus){E.S=avant;E.nid=nid;lier();return r}
    const {x}=r,voisins=[...new Set([p,q].flatMap(V.membres))].filter(m=>m!==p&&m!==q),groupe=[r.de,p,q].map(m=>V.membres(m).filter(z=>voisins.includes(z))).find(g=>g.length);
    delete x.corps;if(groupe){const c=groupe[0].corps;x.corps=c===p.id||c===q.id?x.id:c;for(const m of groupe)m.corps=x.corps}
    faits.push({ids:[p.id,q.id],vers:x.id,photo:photos(p,q)});
    const i=Math.min(...[p,q].map(m=>E.S.objs.indexOf(m))),pertes=plans.reunir(p,q,x,()=>{x.vp=E.nid++});
    E.S.objs=E.S.objs.flatMap((m,j)=>j===i?[x]:m===p||m===q?[]:[m]);
    const c=E.S.coupes?.filter(c=>!c.ids.includes(p.id)||!c.ids.includes(q.id)).map(c=>{const de=(E.S.coupes.find(z=>z.ids.includes(p.id)&&z.ids.includes(q.id))||{}).de?.id;return de===undefined?c:{...c,ids:c.ids.map(i=>i===de?x.id:i)}});if(c?.length)E.S.coupes=c;else delete E.S.coupes;
    lier();sans.push(...r.sans);perdus.push(pertes);l=l.filter(m=>m!==p&&m!==q);l.push(x);if(!l.some(m=>m!==x)&&(x.branche||'').length<=debut)break;
   }
   const x=l[0];reunions.push(...faits);E.sel=x.id;E.etage=null;E.trace=E.mesure=E.trait=null;vouloir();
   return{id:x.id,meme:r.meme&&!sans.length,de:r.de.nom,niveaux:niveauxDe(x).length,sans,perdus};
  }
  const vouloir=()=>{voulu=true;try{valider()}finally{voulu=false}garderPlans()};
  /* « Le même bâtiment » ou « Deux cages d'escalier », pour deux parties qui se touchent (road book 9). Rend le nom de la partie dont les hauteurs ont été reprises, ou null si elles étaient les mêmes. */
  function memeBatiment(o,q,oui){
   const l=V.membres(o);if(l.includes(q)===oui||oui&&!V.touche(o.pts,q.pts))return null;let accord=null;
   if(oui){
    const m=[...l,...V.membres(q)],t=o.corps!==undefined||q.corps===undefined&&o.nom.localeCompare(q.nom,'fr')<=0?V.premiere(l):V.premiere(V.membres(q));
    if(relief.complet()&&!t.z0&&new Set(m.map(p=>relief.batiment(p).rdc)).size>1)t.alt=relief.batiment(t).rdc;
    if(m.some(p=>V.COMMUNS.some(k=>p[k]!==t[k])))accord=t.nom;for(const p of m)p.corps=t.id;
   }else{
    // Ce qui ne tient au bâtiment que par la partie q part avec elle.
    const avec=V.proches(q,l.filter(p=>p===q||p!==o&&!V.touche(p.pts,o.pts))),sans=l.filter(p=>!avec.includes(p));
    for(const g of [avec,sans]){const t=V.premiere(g).id;for(const p of g)if(g.length>1)p.corps=t;else delete p.corps}
   }
   vouloir();return accord;
  }
  /* ---------- saisir une longueur ----------
   * Seul ce côté change, les angles s'adaptent. E.angles, « Garder les angles » : les angles restent, le côté d'en face suit.
   * formes : pour chaque contour obtenu ainsi, la forme d'avant la première saisie. Quand les longueurs s'accordent de nouveau, ses angles et son orientation reviennent. Jamais enregistré. */
  const formes=new Map(),cap=(p,j)=>{const a=p[j],b=p[(j+1)%p.length];return Math.atan2(b[1]-a[1],b[0]-a[0])};
  const SEUL='Impossible sans changer un autre côté : cocher « Garder les angles » pour l’autoriser.';
  /* Le contour p dont le côté i mesure x, ou null. murs : les contours des parties collées ; leur mur commun reste en place. */
  function mesurer(p,i,x,murs=[]){
   if(E.angles){const q=G.propre(G.fixerCote(p,i,x));return x>=G.COTE_MIN&&valide(q)?q:null}
   const f=formes.get(JSON.stringify(p))||{virages:G.virages(p),caps:p.map((_,j)=>cap(p,j)),coin:i},r=G.fixerSeul(p,i,x,f.virages);if(!r)return null;
   const n=p.length,colle=p.map((a,j)=>j===i?0:murs.flatMap(m=>V.contre(a,p[(j+1)%n],m)).reduce((s,[a,b])=>s+b-a,0)),k=colle.indexOf(Math.max(...colle)),mur=colle[k]>.05;
   let s=0,c=0;r.forEach((a,j)=>{if(mur&&j!==k)return;const e=(mur?cap(p,j):f.caps[j])-cap(r,j),l=G.lg(sub(r[(j+1)%n],a));s+=l*Math.sin(e);c+=l*Math.cos(e)});
   const w=Math.atan2(s,c),o=mur?k:f.coin,q=r.map(a=>add(p[o],tour(sub(a,r[o]),w)));
   if(!valide(q))return null;if(formes.size>300)formes.delete(formes.keys().next().value);formes.set(JSON.stringify(q),f);return q;
  }
  /* Donner la longueur x au côté i de l'objet o. Rend null si c'est fait, false ou une phrase si c'est refusé. */
  function fixerLongueur(o,i,x){
   if(!(x>=G.COTE_MIN))return false;const murs=o.kind==='bat'?V.voisines(o).map(v=>v.o.pts):[],p=mesurer(o.pts,i,x,murs);
   return p?etirer(o,p)?null:false:E.angles?false:SEUL;
  }
  /* Les autres parties du même bâtiment, avec leur contour : elles suivent celle que l'on déplace, tourne ou étire. */
  const suite=o=>o.kind!=='bat'?[]:V.membres(o).filter(p=>p!==o).map(p=>({o:p,pts:p.pts}));
  /* Une bande de parking garde le côté de ses places quand elle gagne ou perd un coin. Pendant un geste, le numéro part toujours du contour de départ. */
  const ranges=new WeakMap();
  /* Une voie modifiée côté par côté garde sa forme, mais n'a plus de milieu ni de largeur. */
  function suivreRange(o,avant,p){delete o.milieu;delete o.largeur;if(o.range===undefined)return;if(!ranges.has(avant))ranges.set(avant,o.range);o.range=BA.suivreCote(avant,ranges.get(avant),p)}
  /* Donner un nouveau contour à o : le mur commun reste collé. avant et l : les contours d'où part le geste. Rend false si une autre partie n'y survit pas ; rien n'est alors changé. */
  function etirer(o,p,avant=o.pts,l=suite(o)){
   const r=l.map(s=>V.suivreMur(avant,p,s.pts));if(r.includes(null))return false;suivreRange(o,avant,p);o.pts=p;l.forEach((s,i)=>{s.o.pts=r[i]});return true;
  }
  /* Déplacer ou tourner : tout le bâtiment ensemble. f : ce que devient un point. */
  const milieux=new WeakMap();
  function bouger(o,f,avant=o.pts,l=suite(o)){if(o.milieu){if(!milieux.has(avant))milieux.set(avant,o.milieu);o.milieu=milieux.get(avant).map(f)}o.pts=avant.map(f);for(const s of l)s.o.pts=s.pts.map(f)}
  /* Le point autour duquel un bâtiment tourne. */
  const pivot=o=>centre(V.unite(o).pts);
  /* Ce que l'écran dit d'un bâtiment : son nom, et sa place s'il est une partie. {nom, rang, sur} */
  function nomDe(o){const l=V.membres(o);if(l.length<2)return{nom:o.nom};const r=V.rangees(l);return{nom:r[0].nom,rang:r.indexOf(o)+1,sur:r.length}}
  const enToutesLettres=o=>{const n=nomDe(o);return n.nom+(n.rang?', partie '+n.rang:'')};
  const copieDe=x=>JSON.parse(JSON.stringify(x));
  /* Poser une forme prête : au centre du terrain, ou au point donné s'il n'y a pas de terrain. */
  function poser(k,ailleurs=[25,24]){
   const p=D.FORMES[k],c=centre(p),t=terrains()[0],w=t?angle(t.pts):0,ou=t?centre(t.pts):ailleurs;
   let pts=p.map(a=>add(tour(sub(a,c),w),ou)),dit=null;
   if(garde()&&!LI.tient([pts],limites())){ // tournée, puis réduite, jamais à moins de la moitié
    const sens=[...limites().flatMap(t=>t.map((a,i)=>sub(t[(i+1)%t.length],a)))].sort((a,b)=>G.lg(b)-G.lg(a)).map(d=>Math.atan2(d[1],d[0])).filter((x,i,l)=>l.findIndex(y=>Math.abs(Math.sin(x-y))<.02)===i).slice(0,5);
    const x=LI.placer(p,ou,limites(),[w,w+Math.PI/2,...sens.flatMap(x=>[x,x+Math.PI/2])],Array.from({length:11},(_,i)=>1-i*.05));if(!x){E.dit=PASPLACE;surChange();return}
    pts=x.pts;if(x.echelle<1)dit='Forme réduite à '+Math.round(x.echelle*100)+' % pour tenir dans le terrain.';
   }
   const o=neuf('bat',pts,k==='maison'?{n:1,toit:'pente',nom:nomBat()}:{nom:nomBat()});
   E.S.objs.push(o);E.sel=o.id;E.outil='choisir';E.trace=E.mesure=null;E.dit=dit;valider();
  }
  function planter(p){const o=neuf('arbre',[pointDedans(p)],{nom:'Arbre',h:7});E.S.objs.push(o);E.sel=o.id;valider()}
  /* ---------- bandes de parking (road book 11) ---------- */
  /* La bande en cours, là où elle se poserait : {pts, range, envers}, ou null. */
  function bande(){
   const t=E.trace,d=dimensions(),c=t?.cur;if(t?.kind!=='parking'||!c)return null;
   if(t.nb){
    const a=c=>BA.attachee(c,t.nb,d,E.S.objs.filter(o=>['terrain','voirie','parking'].includes(o.kind)),axe(),t.retour);if(!garde())return a(c);
    // Elle reste dans le terrain : contre la limite, elle glisse. Avant d'y être entrée, elle suit la souris, et un clic la refuse.
    const ok=c=>LI.tient([a(c).pts],limites());if(ok(c))t.der=c;else if(t.der&&ok(t.der))t.der=LI.glisser(ok,t.der,c,c=>LI.contacts([a(c).pts],limites()));else return{...a(c),dehors:true};
    return a(t.der);
   }
   if(!t.pts.length)return null;const a=t.pts[0],sens=t.sens??BA.sensLibre(a,c,d.long,limites(),bats().filter(o=>!o.z0).map(o=>o.pts));if(!garde())return BA.bande(a,c,d.long,sens);
   const essai=s=>LI.rentrer(a,c,limites(),(a,b)=>BA.bande(a,b,d.long,s).pts,(p,u)=>[p,add(p,[-u[1]*s,u[0]*s],d.long)]),long=x=>x?G.lg(sub(x[1],x[0])):0;let s=sens,x=essai(s);
   if(t.sens===undefined&&long(x)<G.lg(sub(c,a))/2){const y=essai(-s);if(long(y)>long(x)){x=y;s=-s}}
   return x&&BA.bande(x[0],x[1],d.long,s);
  }
  /* « Changer de côté » : le choix tient jusqu'à ce que la bande soit posée. */
  function retournerBande(){const t=E.trace,b=bande();if(t?.nb)t.retour=!t.retour;else if(b)t.sens=b.envers?1:-1}
  /* « Ajouter la bande » : n places exactement, attachées à la souris. */
  function attacherBande(n){E.trace={kind:'parking',pts:[],cur:null,nb:n}}
  /* Un clic de l'outil « Parking » : le départ, puis la fin. Rend la raison d'un refus, ou null. L'outil reste actif. */
  function cliquerBande(s){
   const t=E.trace;if(!t.nb&&!t.pts.length){t.pts.push(s);return null}
   t.cur=s;const b=bande();if(b?.dehors)return PASPLACE;if(!b&&garde()&&G.lg(sub(s,t.pts[0]))>=dimensions().large)return PASPLACE;if(!b||!t.nb&&G.lg(sub(b.pts[1],b.pts[0]))<dimensions().large-C.ARRONDI)return'Une bande compte au moins une place : '+dimensions().large.toFixed(2).replace('.',',')+' m de long. Cliquer plus loin.';
   const o=neuf('parking',b.pts,{nom:D.NOMS.parking,src:'libre',range:b.range,...(b.envers?{envers:true}:{})});
   E.S.objs.push(o);E.sel=o.id;E.trace={kind:'parking',pts:[],cur:null};valider();return null;
  }
  /* Un clic de l'outil « Voirie » : le départ, puis chaque virage. Rend la raison d'un refus, ou null. */
  function cliquerVoie(s){const m=voieVers(s);if(!m)return PASPLACE;const v=m.length>1&&VO.voie(m);if(v?.refus)return v.refus;E.trace.pts=m;return null}
  /* Le milieu de la voie prolongée vers s, sans sortir du terrain : son bout s'arrête à la limite, et son départ avance s'il le faut. null si elle n'a pas la place. */
  function voieVers(s,l=VO.LARGEUR){
   const p=E.trace.pts,brut=[...p,s];if(!garde()||!p.length||VO.voie(brut,l).refus)return brut;
   const t=limites(),bon=m=>{const v=VO.voie(m,l);return!v.refus&&LI.tient([v.pts],t,LI.JEU)};if(bon(brut))return brut;
   const bouts=[s,LI.enRetrait(s,l/2,t)].filter(Boolean),bande=(a,b)=>VO.voie([a,b],l).pts||[a,b],tranche=(q,u)=>[add(q,[u[1],-u[0]],l/2),add(q,[-u[1],u[0]],l/2)],r=[];
   if(p.length===1){for(const a of [p[0],LI.enRetrait(p[0],l/2,t)])if(a)for(const b of bouts){const x=LI.rentrer(a,b,t,bande,tranche);if(x&&bon(x))r.push(x)}}
   else for(const b of bouts){const a=p.at(-1),d=sub(b,a);let k=1;while(k>0&&!bon([...p,add(a,d,k)]))k-=.02;if(k<=0)continue;let y=Math.min(1,k+.02);for(let i=0;i<14;i++){const c=(k+y)/2;if(bon([...p,add(a,d,c)]))k=c;else y=c}r.push([...p,add(a,d,k)])}
   const cout=m=>G.lg(sub(m.at(-1),s))+G.lg(sub(m[0],p[0]));return r.sort((a,b)=>cout(a)-cout(b))[0]||null;
  }
  /* Fermer le tracé en cours. Rend false si la forme est impossible. */
  function finirTrace(){
   if(!E.trace||E.trace.kind==='parking')return true;
   if(E.trace.kind==='voirie'){
    const milieu=E.trace.pts,v=milieu.length>1&&VO.voie(milieu);if(!v)return true;if(v.refus)return false;
    const o=neuf('voirie',v.pts,{nom:D.NOMS.voirie,src:'libre',milieu,largeur:VO.LARGEUR});E.S.objs.push(o);E.sel=o.id;E.trace=null;E.outil='choisir';valider();return true;
   }
   let p=propre(E.trace.pts);if(aire(p)<0)p=p.reverse();
   if(!valide(p))return false;
   const k=E.trace.kind;
   if(k==='terrain'){E.S.objs=E.S.objs.filter(o=>o.kind!=='terrain');E.S.parc=[]}
   const o=neuf(k,p,{nom:k==='bat'?nomBat():D.NOMS[k],src:'libre'});
   if(k!=='terrain'&&garde()&&!LI.tient([p],limites(),LI.JEU))return'Le dernier côté sort du terrain. Ajouter un point, ou en annuler un avec Retour arrière.';
   if(k==='terrain')E.S.objs.unshift(o);else E.S.objs.push(o);
   E.sel=o.id;E.trace=null;E.outil='choisir';valider();return true;
  }
  /* Contour des parcelles regroupées. Les vraies parcelles passent par une union avec tolérance. */
  function terrainsDe(parc){
   const ps=parc.map(j=>site().parcelles[j].ps);
   const morceaux=site()===FICTIF?regrouper(ps.map(p=>p[0][0])).map(pts=>({pts})):
    unir(ps).map(m=>({pts:m.pts,plus:{de:m.de.map(k=>site().parcelles[parc[k]].id),...(m.enclave>=1?{enclave:Math.round(m.enclave)}:{})}}));
   return morceaux.map((m,j)=>neuf('terrain',m.pts,{nom:morceaux.length>1?'Terrain '+(j+1):'Terrain',src:'parc',...m.plus}));
  }
  /* Bâtiments voisins à dessiner. Ceux du terrain choisi sont retirés, comme dans l'exemple. */
  let tri={};
  function voisins(){
   const s=site(),t=terrains().map(x=>x.pts),cle=JSON.stringify([s.id,s.voisins.length,E.S.parc,t]);
   if(tri.cle===cle)return tri;
   // Vrai bâtiment : retiré si plus de la moitié est sur le terrain, « à cheval » entre 5 % et la moitié.
   const parts=s.id?new Map(s.voisins.map(v=>[v,part(v.ps,t)])):null;
   const garde=parts?s.voisins.filter(v=>parts.get(v)<=.5):s.voisins.filter(v=>!E.S.parc.includes(v.i)&&!t.some(p=>dans(centre(v.ps[0][0]),p)));
   return tri={cle,dessines:garde,retires:s.voisins.length-garde.length,cheval:parts?garde.filter(v=>parts.get(v)>.05).length:0};
  }
  /* Ranger les bâtiments voisins arrivés après les parcelles. */
  function poserVoisins(id,liste,limites){
   if(E.S.site!==id||autour?.id!==id)return;
   Object.assign(autour,{voisins:liste,batiments:{limites}});garderAutour();
  }
  /* Ranger les altitudes arrivées après les parcelles. */
  function poserRelief(id,r){
   if(E.S.site!==id||autour?.id!==id)return;
   autour.relief=r;garderAutour();
  }
  /* « Terrain plat » ou « Relief ». Les réglages de la pente sont mis de côté, jamais effacés. */
  function montrerRelief(v){if(v)E.S.relief=true;else delete E.S.relief;valider()}
  /* Contenance cadastrale des parcelles d'un terrain. null si le terrain est fictif ou dessiné à la main. */
  function contenance(o){
   if(!o.de||!E.S.site||site().perdu)return null;
   const p=o.de.map(id=>site().parcelles.find(x=>x.id===id));
   if(p.includes(undefined))return null; // parcelle disparue du cadastre publié depuis
   return{total:p.reduce((a,x)=>a+(x.contenance||0),0),inconnues:p.filter(x=>!x.contenance).map(x=>x.nom)};
  }
  function basculerParcelle(i){
   E.S.parc=E.S.parc.includes(i)?E.S.parc.filter(x=>x!==i):[...E.S.parc,i];
   E.S.objs=[...terrainsDe(E.S.parc),...E.S.objs.filter(o=>o.kind!=='terrain')];
   if(!choisi())E.sel=null;
   valider();
  }
  function niveaux(o,d){o.n=Math.max(1,Math.min(20,o.n+d));valider()}
  /* Un attique ou un niveau de combles de plus ou de moins, de 0 à 3 (road book 9). Rend la raison d'un refus, ou null. */
  const TROP='Retrait trop grand pour cette forme.';
  function hauts(o,d){
   const n=(o.toit==='attique'?C.hauts(o).length:C.nbHauts(o))+d;if(n<0||n>C.HAUTS_MAX)return null;
   if(n&&o.toit!=='pente'&&C.hauts({...o,toit:'attique',hauts:n}).length<n)return TROP;
   if(o.toit==='plat')o.toit='attique';
   if(!n&&o.toit==='attique')couvrir(o,'plat');else if(n===1)delete o.hauts;else o.hauts=n;
   valider();return null;
  }
  /* Changer de toit. Passer d'un attique à un toit en pente, ou l'inverse, garde le nombre ; un attique en compte au moins un. */
  function couvrir(o,toit){o.toit=toit;if(toit==='plat'){delete o.hauts;delete o.memeAttique}else if(!o.hauts)delete o.hauts}
  /* Chaque attique en retrait du précédent, ou tous avec le contour du premier. */
  function retraitAttique(o,oui){if(oui)delete o.memeAttique;else o.memeAttique=true;valider()}
  /* Un sous-sol de plus ou de moins, de 0 à 3, pour toutes les variantes. */
  function sousSols(o,d){const n=Math.max(0,Math.min(C.SOUS_SOL.max,(o.sous||0)+d));if(n)o.sous=n;else delete o.sous;valider()}
  /* Changer une dimension des places, pour tout le projet. Rend false si la valeur est refusée. */
  function reglerPlaces(champ,texte){
   const v=lire(texte),l=C.LIMITES[champ];if(v===null||v<l[0]||v>l[1])return false;
   dimensionner({...E.S.places,[champ]:v});return true;
  }
  /* Garder seulement ce qui diffère des dimensions de départ. */
  function dimensionner(d){const p={...d};for(const k of Object.keys(p))if(p[k]===C.PLACE[k])delete p[k];if(Object.keys(p).length)E.S.places=p;else delete E.S.places;valider()}
  /* Par où arrive une voiture près d'un bâtiment, dans le repère de son plan : l'accès dessiné, sinon les côtés du terrain qui donnent sur la rue. */
  function acces(o){
   const r=L.repere(o),ici=s=>s.map(a=>tour(sub(a,r.o),-r.w)),cotes=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),voies=E.S.objs.filter(x=>x.kind==='voirie').flatMap(x=>cotes(x.pts));
   if(voies.length)return voies.map(ici);
   // Un côté donne sur la rue si aucune parcelle connue ne le borde.
   const l=site().parcelles,prises=q=>l.some(p=>p.ps.some(([c,...t])=>dans(q,c)&&!t.some(h=>dans(q,h))));
   return terrains().flatMap(t=>cotes(t.pts).filter(([a,b])=>{const u=uni(sub(b,a));return G.lg(sub(b,a))>1&&[.5,.25,.75].every(k=>!prises(add(add(a,sub(b,a),k),[u[1],-u[0]],1.5)))})).map(ici);
  }
  function supprimerCoin(o,i){const p=o.pts.filter((_,j)=>j!==i);if(valide(p)&&etirer(o,p))conclure(SORT)}
  function couperAuMilieu(o,i){const p=G.creerAngle(o.pts,i);if(p){suivreRange(o,o.pts,p);o.pts=p;valider()}}
  /* Couper un côté à la distance l de son premier point, au demi-mètre. */
  function couper(o,i,l){const a=o.pts[i],b=o.pts[(i+1)%o.pts.length];const p=o.pts.slice();p.splice(i+1,0,add(a,uni(sub(b,a)),arr(l)||.5));suivreRange(o,o.pts,p);o.pts=p;E.outil='choisir';valider()}
  const ratioPossible=v=>v>=C.RATIO.min&&v<=C.RATIO.max;
  /* Changer le ratio du projet, pour tous les bâtiments qui n'ont pas le leur. Rend false si la valeur est refusée. */
  function reglerRatio(texte){
   const v=lire(texte);if(v===null||!ratioPossible(v))return false;
   if(v!==ratio())E.S.ratio=v;
   valider();return true;
  }
  /* Le bâtiment choisi suit de nouveau le ratio du projet. */
  function reprendreRatio(){const o=choisi();if(o){delete o.ratio;valider()}}
  /* Champs du panneau. Rend false si la valeur est refusée ; l'ancienne reste. */
  function regler(champ,texte){
   const o=choisi();if(!o)return true;
   if(champ==='nom'){(o.kind==='bat'?V.premiere(V.membres(o)):o).nom=texte.slice(0,60)||D.NOMS[o.kind];valider();return true}
   if(champ==='toit'){couvrir(o,texte);valider();return true}
   const v=lire(texte);let bon=v!==null;
   const entre=(k,a,b)=>{if(v>=a&&v<=b)o[k]=v;else bon=false};
   if(bon){
    if(typeof champ==='number'){const dit=fixerLongueur(o,champ,v);if(typeof dit==='string'){valider();return dit}bon=dit===null}
    else if(champ==='largeur'){const [a,b]=VO.LARGEURS;if(!o.milieu||v<a||v>b)bon=false;else{const r=VO.voie(o.milieu,v);if(r.refus){valider();return r.refus+' L’ancienne largeur est conservée.'}o.pts=r.pts;o.largeur=v}}
    else if(champ==='h1')entre('h1',2,12);
    else if(champ==='h')entre('h',2,o.kind==='arbre'?30:8);
    else if(champ==='ret')entre('ret',.2,12);
    else if(champ==='pente')entre('pente',5,60);
    else if(champ==='z0')entre('z0',0,60);
    else if(champ==='hs')entre('hs',C.SOUS_SOL.mini,C.SOUS_SOL.maxi);
    else if(champ==='ratio'){if(!ratioPossible(v))bon=false;else if(v!==C.ratioDe(o,ratio()))o.ratio=v}
    else if(champ==='ang'){const c=o.kind==='bat'?pivot(o):centre(o.pts),w=v*Math.PI/180-(((angle(o.pts)+Math.PI/2)%Math.PI+Math.PI)%Math.PI-Math.PI/2);bouger(o,a=>tour(a,w,c))}
   }
   return conclure()?bon:DEPASSE;
  }

  /* La règle du RDJ, pour tout le projet : seul ce qui diffère de celle de départ est écrit. */
  function reglerRdj(champ,v){
   if(!relief.actif()||v===null||v<Z.LIMITES[champ][0]||v>Z.LIMITES[champ][1])return false;
   const r={...E.S.rdj,[champ]:v};for(const k of Object.keys(r))if(r[k]===Z.REGLE[k])delete r[k];if(Object.keys(r).length)E.S.rdj=r;else delete E.S.rdj;valider();return true;
  }
  /* Les réglages de la pente, pour l'objet choisi. Rend false si la valeur est refusée ; l'ancienne reste.
   * Sans altitude choisie, un bâtiment suit le point haut du sol sous lui, et un parking son milieu. */
  function reglerPente(champ,v){
   const o=choisi();if(!o||!relief.actif())return false;
   const bat=o.kind==='bat',b=bat?relief.batiment(o):relief.niveau(o),[mini,maxi]=Z.LIMITES.alt;
   const vrai=(k,oui)=>{if(!bat)return false;if(oui)o[k]=true;else delete o[k];return true};
   const altitude=z=>{const x=Math.round(z*100)/100;if(!(x>=Math.max(mini,b.bas-12)&&x<=Math.min(maxi,b.haut+12)))return false;o.alt=x;return true},suivre=()=>{delete o.alt;return true};
   const bon={
    alt:()=>v!==null&&altitude(v),monter:()=>altitude((bat?b.rdc:relief.altParking(o))+v),
    haut:()=>bat?suivre():altitude(b.haut),milieu:()=>bat?altitude(Z.rond(b.milieu)):suivre(),bas:()=>altitude(bat?Z.rond(b.bas):b.bas),
    // Le rez-de-jardin ajouté : sa hauteur, le retirer, le remettre, le compter.
    hj:()=>{if(!bat||v===null||v<Z.LIMITES.hj[0]||v>Z.LIMITES.hj[1])return false;if(v===o.h)delete o.hj;else o.hj=v;return true},
    oter:()=>vrai('sansRdj',true),mettre:()=>vrai('sansRdj',false),compter:()=>vrai('rdjCompte',v),
    // Le bord d'un remblai : un talus de terre au départ, ou un mur.
    mur:()=>{if(bat)return false;if(v)o.mur=true;else delete o.mur;return true}
   }[champ]();
   valider();return bon;
  }

  E.S=depart();E.sel=E.S.objs.find(o=>o.kind==='bat').id;E.avant=JSON.stringify(E.S);
  return{etat:E,plans,vues,biblio,site,complete,parcelles,situer,ouvrirTerrain,enregistrerTerrain,remettreTerrain,synchroniser,variante,contenance,voisins,poserVoisins,poserRelief,montrerRelief,relief,obj,choisi,bats,terrains,axe,valider,annuler,retablir,reprendre,vider,exemple,prendre,supprimer,dupliquer,separer,derniereCoupe,reinitialiser,memeBatiment,suite,mesurer,fixerLongueur,SEUL,etage,choisirEtage,contourNiveau,contourCommun:commun,modifiables,tirerEtage,simplifierEtage,memeSorte,reprendreContour,appliquerAussi,etirer,bouger,pivot,nomDe,enToutesLettres,unites:()=>V.unites(bats()),voisines:V.voisines,poser,planter,finirTrace,couches,visible,placerCouche,sauter,recouvert,cliquerVoie,voieVers,pointDedans,conclure,limiter,garde,resterDedans,bande,retournerBande,attacherBande,cliquerBande,basculerParcelle,niveaux,hauts,retraitAttique,supprimerCoin,couperAuMilieu,couper,regler,ratio,reglerRatio,reprendreRatio,dimensions,places,bilan,info,rdjDeCote,sousSols,reglerPlaces,reglerPente,reglerRdj,acces};
 }

 const api={creer,lettre,lire};
 if(node)module.exports=api;
 else root.MaquetteProjet=api;
})(typeof window==='undefined'?globalThis:window);
