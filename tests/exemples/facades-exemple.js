/* L'exemple du road book « Façades et styles », lu dans la maquette de référence. Il ne sert qu'aux tests : Atlas ne le charge jamais. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {tour}=require('../../public/maquette-3d/geometrie'),D=require('../../public/maquette-3d/donnees'),P=require('../../public/maquette-3d/plans');
const page=fs.readFileSync(path.join(__dirname,'../../docs/reference/facades-styles-reference.html'),'utf8');
const ligne=page.split('\n').find(l=>l.trim().startsWith('const EXEMPLE={'));
const PLANS=JSON.parse(ligne.trim().replace(/^const EXEMPLE=/,'').replace(/;$/,''));
/* Le bâtiment A d'Atlas et le bâtiment B ajouté dans la référence, avec les numéros que portent les plans. */
function batiments(){
 const ids=[...new Set(PLANS.variantes.flatMap(v=>v.plans.map(p=>p.bat)))];let i=0;
 const neuf=(kind,pts,plus)=>({id:kind==='bat'?ids[i++]:-1,kind,pts,n:3,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,...plus});
 const a=D.exemple(neuf).objs.find(o=>o.kind==='bat');
 return[a,neuf('bat',[[31,35.5],[57,35.5],[57,46.5],[31,46.5]].map(p=>tour(p,-.1)),{nom:'Bâtiment B',toit:'pente',n:2,pente:38})];
}
/* Les plans des deux variantes : « A, balcons dehors » et « B, balcons creusés ». */
function plans(bats){const p=P.creer({batiments:()=>bats});p.charger(PLANS);return p}
module.exports={PLANS,batiments,plans};
