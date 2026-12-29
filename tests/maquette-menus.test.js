'use strict';
/* Road book « Nouveau menu » : tous les boutons d'avant sont là, une seule fois, à leur nouvelle place. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const page=fs.readFileSync('public/maquette-3d.html','utf8'),dossier='public/maquette-3d/';
const lire=f=>fs.readFileSync(dossier+f,'utf8');
/* Le morceau de page qui suit une balise, jusqu'à sa fermeture. */
function morceau(debut){
 const i=page.indexOf(debut);assert.ok(i>=0,debut);const nom=debut.match(/^<(\w+)/)[1],r=new RegExp('<(/?)'+nom+'\\b','g');r.lastIndex=i;
 for(let n=0,m;(m=r.exec(page));){n+=m[1]?-1:1;if(!n)return page.slice(i,m.index)}
 assert.fail('non fermé : '+debut);
}
const attributs=(t,a)=>[...t.matchAll(new RegExp(' '+a+'="([^"]+)"','g'))].map(m=>m[1]);

/* Identifiants et outils de la page avant le nouveau menu. */
const IDS='annuler annuler2 aide aide2 cadrer cadrer2 comparer cp_fermer cp_liste cp_titre c_bat c_cotes c_log c_mob c_poi c_rec c_surf c_ter c_tout dessin etages etiq finir mes nord origine p_projet plan props props2d ratio ratioAvis ratioSaisie refus refus2 retablir retablir2 scene scene2d secours secours2 sources stop stop2 titreTotal total total2d v2d v3d var variante variantes vface vplan z2moins z2plus zmoins zplus'.split(' ');
test('Chaque bouton et chaque case d’avant existe encore, une seule fois',()=>{
 const ids=attributs(page,'id');for(const i of IDS)assert.equal(ids.filter(x=>x===i).length,1,i);
 assert.equal(new Set(ids).size,ids.length,'aucun identifiant en double');
 for(const [a,l] of [['data-outil','arbre choisir mesurer parcelles separer'],['data-forme','barre l maison plot u'],['data-trace','bat parking terrain vert voirie'],
  ['data-o','ascenseur baignoire balcon canape choisir cloison cuisine douche escalier fenetre grille lavabo lit logement mesurer mur parking placard place pmr porte poteau rampe rangee table wc']])assert.equal(attributs(page,a).sort().join(' '),l);
});
test('Le bouton « Perspective » est juste avant « Plan 2D »',()=>assert.match(page,/<button class="bt persp-bt" id="vpersp"[^>]*>.*<span>Perspective<\/span><\/button>\n<button class="plan2d" id="v2d"/));
test('Les groupes d’outils : le rangement validé par Simon',()=>{
 const noms=id=>[...morceau(`<div class="boite" id="${id}"`).matchAll(/<button [^>]*>.*?<\/svg>(.*?)<\/button>/g)].map(m=>m[1]).join(', ');
 for(const [id,l] of Object.entries({g_bat:'Barre, En L, En U, Plot, Maison, Forme libre, Séparer',g_ext:'Parking, Voirie, Espace vert, Arbre',g_ter:'Parcelles, Mon terrain, Rester dans le terrain',g_mur:'Cloison, Mur',g_ouv:'Porte, Fenêtre, Balcon',g_circ:'Escalier, Ascenseur',g_park:'Place, Rangée, Place PMR, Rampe, Poteau, Porte de parking, Ouverture grillagée',g_mob:'Lit, Canapé, Table, Cuisine, Baignoire, Douche, WC, Lavabo, Placard'}))assert.equal(noms(id),l,id);
 // Seuls dans la barre : Choisir, Mesurer et, en 2D, Logement.
 const seuls=t=>[...t.replace(/<div class="boite"[\s\S]*?<\/div>/g,'').matchAll(/<button data-\w+="(\w+)"/g)].map(m=>m[1]).join(' ');
 assert.equal(seuls(morceau('<div class="outils" role="toolbar"')),'choisir mesurer');assert.equal(seuls(morceau('<div class="outils outils2d"')),'choisir mesurer logement');
});
test('Le bandeau : nom, chiffres, affichage, et des boutons nommés pour tous',()=>{
 assert.deepEqual(attributs(morceau('<div class="boite" id="m_projet"'),'id').slice(1),['mes','variante']);
 for(const i of ['ratio','p_projet','total','titreTotal','total2d'])assert.ok(attributs(morceau('<div class="boite" id="m_bilan"'),'id').includes(i),i+' dans le bilan');
 assert.equal([...morceau('<div class="boite" id="m_afficher"').matchAll(/type="checkbox"/g)].length,12); // dont « Sous-sols », ajoutée avec les parkings, « Altitudes du terrain » et « Courbes de niveau », avec le relief
 // Un bouton sans texte porte un nom lisible.
 for(const [b,t] of [...page.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(m=>[m[1],m[2].replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,'').trim()]))if(!t&&!/id="var"/.test(b)&&!/m_bilan/.test(b))assert.match(b,/aria-label="[^"]+"/,b);
 // Chaque menu commande une boîte qui existe, fermée au départ.
 for(const id of [...page.matchAll(/class="bt"[^>]*aria-controls="(\w+)"/g)].map(m=>m[1]))assert.match(page,new RegExp(`<div class="boite" id="${id}"[^>]* hidden>`),id);
});
test('Les onglets de la fiche ne laissent aucun champ de côté',()=>{
 assert.deepEqual(attributs(morceau('<div class="onglets" id="onglets"'),'data-tab'),['volume','style','surfaces','relief']);assert.match(page,/id="ongletPente"[^>]* hidden>Pente</); // « Pente », caché en terrain plat
 assert.deepEqual(attributs(morceau('<div class="onglets" id="onglets2"'),'data-tab'),['composer','logements','niveau']);
 const p=lire('panneau.js'),style=lire('style-menu.js'),q=lire('plan-panneau.js'),g=lire('plan-programme.js');
 for(const i of ['nom','nm','np','p_h1','p_h','p_toit','p_ret','p_pente','p_z0','p_ang','p_ratio','ratioProjet','couper','dupli','suppr','niveaux','facades'])assert.match(p,new RegExp(`id="${i}"|champ\\('${i}'`),i);
 for(const i of ['st_menu','st_regler','st_tous','st_comparer','st_var','st_allege','st_remettre'])assert.ok(style.includes(`id="${i}"`),i);
 for(const i of ['q_nom','q_usage','q_log','q_type','q_pres','q_pieces','q_suppr','q_ok','q_cote','q_charn','q_tourner','q_dup','q_3d','q_bat'])assert.ok(q.includes(`id="${i}"`),i);
 for(const i of ['g_ok','g_balcon','g_conseil','g_resume','g_bilan'])assert.ok(g.includes(`id="${i}"`),i);
});
test('Le fichier des menus est vérifié au démarrage et protégé par le mot de passe',()=>{
 assert.ok(fs.readFileSync('scripts/check-syntax.js','utf8').includes('public/maquette-3d/menus.js'));
 const auth=require('../site-auth'),e={...process.env};process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 try{for(const f of ['menus.js','menus.css']){let code=200;auth.allow({url:'/maquette-3d/'+f,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,f)}}
 finally{for(const k of ['ATLAS_PUBLIC_ACCESS','ATLAS_PRIVE_MOT_DE_PASSE'])if(e[k]===undefined)delete process.env[k];else process.env[k]=e[k]}
});
