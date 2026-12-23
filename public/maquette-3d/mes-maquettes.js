/* La liste « Mes maquettes » de l'écran Adresse : ouvrir, renommer, copier, télécharger, supprimer, recharger. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),B=window.MaquetteBibliotheque,{enM2}=window.MaquetteCalculs;
 const biblio=B.creer({stockage:()=>localStorage});
 const nb=v=>Math.round(v).toLocaleString('fr-FR'),s=n=>n>1?'s':'';
 const el=(nom,texte,classe)=>{const e=document.createElement(nom);if(texte)e.textContent=texte;if(classe)e.className=classe;return e};
 const dire=t=>{$('avisMaquettes').textContent=t;$('avisMaquettes').hidden=!t};
 let renommee=null; // maquette dont le nom est en cours de saisie

 /* Petit plan vu de dessus, le nord en haut : de quoi reconnaître le terrain et comparer deux variantes. */
 function plan(f){
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),p=f.S.objs.flatMap(o=>o.pts);
  svg.setAttribute('aria-hidden','true');if(!p.length)return svg;
  const b=[0,1].map(i=>p.reduce(([a,z],q)=>[Math.min(a,q[i]),Math.max(z,q[i])],[Infinity,-Infinity])),c=Math.max(b[0][1]-b[0][0],b[1][1]-b[1][0],10)*1.08;
  svg.setAttribute('viewBox',[(b[0][0]+b[0][1]-c)/2,-(b[1][0]+b[1][1]+c)/2,c,c].join(' '));
  // La limite du terrain passe par-dessus les bâtiments : elle reste visible s'ils en dépassent.
  for(const [k,classe] of [['terrain','terrain'],['vert','vert'],['voirie','voirie'],['parking','parking'],['bat','bat'],['arbre','arbre'],['terrain','limite']])for(const o of f.S.objs.filter(x=>x.kind===k)){
   const e=document.createElementNS(NS,k==='arbre'?'circle':'polygon');e.setAttribute('class','p-'+classe);
   if(o.kind==='arbre'){e.setAttribute('cx',o.pts[0][0]);e.setAttribute('cy',-o.pts[0][1]);e.setAttribute('r',c*.018)}
   else e.setAttribute('points',o.pts.map(([x,y])=>x+','+-y).join(' '));
   e.setAttribute('stroke-width',c*(classe==='limite'?.016:.01));
   svg.append(e);
  }
  return svg;
 }
 function chiffres(f){
  const t=biblio.bilan(f),n=f.S.objs.filter(o=>o.kind==='bat').length;
  return[t.terrain?'Terrain '+nb(t.terrain)+' m²':'Sans terrain',n?n+' bâtiment'+s(n)+', surface de plancher '+enM2(t.plancher):'aucun bâtiment',t.places?t.places+' place'+s(t.places):''].filter(Boolean).join(' · ');
 }
 function quand(f){
  if(!f.modifie)return'Date de modification non enregistrée';
  const d=new Date(f.modifie);return'Modifiée le '+d.toLocaleDateString('fr-FR')+' à '+d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
 }

 function carte(f){
  const li=el('li'),nom=B.nom(f),lieu=B.lieu(f);
  if(renommee===f.id){
   const form=el('form','','renommer'),champ=el('input'),ok=el('button','Enregistrer','bouton');
   champ.value=nom;champ.maxLength=120;champ.setAttribute('aria-label','Nom de la maquette');
   const fermer=()=>{renommee=null;afficher();bouton(f.id,'renommer')?.focus()};
   form.onsubmit=e=>{e.preventDefault();dire(biblio.renommer(f.id,champ.value)?'':'Le nom n’a pas pu être enregistré.');fermer()};
   champ.onkeydown=e=>{if(e.key==='Escape')fermer()};
   form.append(champ,ok);li.append(form);
  }else{
   const a=el('a','','ouvrir'),d=el('div');a.href='/maquette-3d.html?maquette='+f.id;
   d.append(el('strong',nom));if(lieu!==nom)d.append(el('small',lieu));
   d.append(el('small',chiffres(f)),el('small',quand(f)));a.append(plan(f),d);li.append(a);
  }
  const outils=el('div','','outilsliste');
  for(const [action,texte] of [['renommer','Renommer'],['variante','Nouvelle variante'],['telecharger','Télécharger'],['supprimer','Supprimer']]){
   const b=el('button',texte);b.type='button';b.dataset.action=action;b.dataset.id=f.id;b.setAttribute('aria-label',texte+' : '+nom);outils.append(b);
  }
  li.append(outils);return li;
 }
 const bouton=(id,action)=>document.querySelector('[data-id="'+id+'"][data-action="'+action+'"]');
 function afficher(){
  const l=biblio.toutes();
  $('listeMaquettes').replaceChildren(...l.map(carte));$('listeMaquettes').hidden=!l.length;
  $('toutTelecharger').hidden=l.length<2;
  $('noteMaquettes').textContent=l.length?'Enregistrées dans ce navigateur, sur cet appareil seulement. Télécharger un fichier pour les garder à l’abri ou les ouvrir ailleurs.':'Aucune maquette dans ce navigateur. Elles s’enregistrent ici toutes seules dès qu’un terrain est ouvert.';
 }

 const ACTIONS={
  renommer(f){renommee=f.id;afficher();const c=document.querySelector('.renommer input');c.focus();c.select()},
  variante(f){const c=biblio.variante(f);if(c)location.assign('/maquette-3d.html?maquette='+c.id);else dire('La copie n’a pas pu être enregistrée : ce navigateur n’a plus de place.')},
  telecharger(f){B.telecharger([biblio.complete(f)])},
  supprimer(f){
   const vues=biblio.lireVues(f.id),liste=l=>l.length>1?l.slice(0,-1).join(', ')+' et '+l.at(-1):l[0];
   $('questionTexte').textContent='« '+B.nom(f)+' » sera effacée de ce navigateur, avec '+liste(['son dessin',biblio.lirePlans(f.id)&&'ses plans 2D',vues.some(v=>v.ia)&&'ses images réalistes'].filter(Boolean))+'. Pour pouvoir la retrouver plus tard, la télécharger d’abord.';
   $('supprimer').onclick=()=>{biblio.supprimer(f.id);window.MaquetteImages?.retirer(vues.map(v=>v.id).filter(id=>!biblio.vueGardee(id)));$('question').close();dire('');afficher();$('recharger').focus({preventScroll:true})};
   $('question').showModal();
  }
 };
 $('garder').onclick=()=>$('question').close();
 $('listeMaquettes').addEventListener('click',e=>{
  const b=e.target.closest('button[data-action]');if(!b)return;
  dire('');const f=biblio.lire(b.dataset.id);if(f)ACTIONS[b.dataset.action](f);else afficher();
 });
 $('toutTelecharger').onclick=()=>B.telecharger(biblio.toutes().map(biblio.complete));
 $('recharger').onclick=()=>$('fichier').click();
 $('fichier').onchange=async()=>{
  const [fichier]=$('fichier').files;$('fichier').value='';if(!fichier)return;
  try{
   if(fichier.size>50e6)throw Error('Ce fichier est trop gros pour être une sauvegarde de maquettes.');
   const r=biblio.importer(await fichier.text()),n=r.ajoutees.length;
   dire([n?n+' maquette'+s(n)+' ajoutée'+s(n)+'.':'',r.deja?r.deja+' déjà dans la liste.':'',r.abimees?r.abimees+' illisible'+s(r.abimees)+', non ajoutée'+s(r.abimees)+'.':'',r.pleines?r.pleines+' non ajoutée'+s(r.pleines)+' : ce navigateur n’a plus de place.':'',r.plans.length?'Un plan 2D abîmé n’a pas été repris dans '+r.plans.map(n=>'« '+n+' »').join(', ')+' : le bâtiment 3D est intact.':''].filter(Boolean).join(' ')||'Ce fichier ne contient aucune maquette.');
  }catch(e){dire(e.name==='Error'?e.message:'Ce fichier n’a pas pu être lu.')}
  afficher();
 };
 // Une maquette changée dans un autre onglet, ou page rendue par le bouton Précédent.
 addEventListener('storage',e=>{if(!renommee&&(e.key===null||e.key.startsWith(B.PROJET)))afficher()});
 addEventListener('pageshow',e=>{if(e.persisted)afficher()});
 window.MesMaquettes={biblio,afficher,dire};
})();
