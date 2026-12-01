'use strict';
/* Génération DOCX à partir des fragments de données déjà rendus
 * sur la plateforme. Pas d'appel tiers ni de chiffres fabriqués.
 */
const {Document,Packer,Paragraph,TextRun,HeadingLevel,ImageRun,AlignmentType,Table,TableRow,TableCell,WidthType}=require('docx');
const MAX_PARTS=120,MAX_IMG=180,MAX_PARA=36000;
const string=(v,n=250)=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').trim().slice(0,n);
function validate(data){
 if(!data||typeof data!=='object'||!Array.isArray(data.groups)||!data.groups.length)throw Error('Aucune rubrique sélectionnée');
 let parts=0,images=0;
 for(const g of data.groups){
  if(!g||!Array.isArray(g.parts))throw Error('Structure des sous-parties invalide');
  parts+=g.parts.length;
  for(const p of g.parts){
   if(!Array.isArray(p.paragraphs)||!Array.isArray(p.images)||p.tables!=null&&!Array.isArray(p.tables))throw Error('Contenu Word invalide');
   if(p.paragraphs.length>1000||p.images.length>24||(p.tables||[]).length>20)throw Error('Une partie dépasse la limite de sécurité');
   images+=p.images.length;
  }
 }
 if(parts>MAX_PARTS||images>MAX_IMG)throw Error('Document trop volumineux pour cet hébergement');
 return data;
}
async function generate(input){
 const data=validate(input);
 const address=string(data.address,240),city=string(data.commune,110),code=string(data.code_insee,10);
 const content=[
  new Paragraph({text:'ATLAS TERRITOIRES',style:'Subtitle',alignment:AlignmentType.CENTER}),
  new Paragraph({text:'SYNTHÈSE DES DONNÉES',heading:HeadingLevel.TITLE,alignment:AlignmentType.CENTER,spacing:{after:220}}),
  new Paragraph({text:address||city||'Étude territoriale',alignment:AlignmentType.CENTER,spacing:{after:100}}),
  new Paragraph({text:code?'Commune INSEE : '+code:'',alignment:AlignmentType.CENTER,spacing:{after:360}})
 ];
 let blockCount=0;
 for(const [gi,g] of data.groups.entries()){
  content.push(new Paragraph({text:(gi+1)+'. '+string(g.title,170),heading:HeadingLevel.HEADING_1,
   spacing:{before:340,after:170},keepWithNext:true}));
  for(const [pi,part] of g.parts.entries()){
   content.push(new Paragraph({text:(gi+1)+'.'+(pi+1)+' '+string(part.title,240),
    heading:HeadingLevel.HEADING_2,spacing:{before:250,after:120},keepWithNext:true}));
   let hasContent=false;
   for(const paragraph of part.paragraphs){
    const value=string(paragraph,MAX_PARA);
    if(!value)continue;
    hasContent=true;content.push(new Paragraph({children:[new TextRun({text:value,size:18})],
     spacing:{after:95}}));blockCount++;
   }
   for(const table of part.tables||[]){
    if(!Array.isArray(table?.rows)||table.rows.length>1500)throw Error('Tableau de synthèse invalide');
    const rows=table.rows.filter(row=>Array.isArray(row)&&row.length>0&&row.length<=12).map((cells,index)=>
     new TableRow({children:cells.map(cell=>new TableCell({
      children:[new Paragraph({children:[new TextRun({
       text:string(cell,270),bold:index===0,size:16
      })]})]
     }))}));
    if(rows.length){
     content.push(new Table({rows,width:{size:100,type:WidthType.PERCENTAGE}}));
     content.push(new Paragraph({text:'',spacing:{after:100}}));
     hasContent=true;
    }
   }
   for(const img of part.images){
    if(!img?.png||typeof img.png!=='string')continue;
    if(!/^[A-Za-z0-9+/=]+$/.test(img.png)||img.png.length>2400000)
     throw Error('Image de graphique invalide ou trop volumineuse');
    const width=Math.max(100,Math.min(490,Number(img.width)||460));
    const height=Math.max(45,Math.min(350,Number(img.height)||180));
    content.push(new Paragraph({children:[new ImageRun({type:'png',data:Buffer.from(img.png,'base64'),
     transformation:{width,height},altText:{title:'Graphique Atlas Territoires',
      description:'Graphique issu des données officielles affichées sur Atlas Territoires',
      name:'Graphique'}})],alignment:AlignmentType.CENTER,spacing:{after:120}}));
    hasContent=true;
   }
   if(!hasContent)content.push(new Paragraph({text:'Données officielles non disponibles pour cette sous-partie.',italics:true}));
  }
 }
 content.push(new Paragraph({text:'Source : ATLAS Territoires — données publiques officielles consultées sur la plateforme. Les valeurs dépendent des millésimes et des niveaux géographiques indiqués dans chaque section.',
   spacing:{before:300},children:undefined}));
 const doc=new Document({
  creator:'ATLAS Territoires',
  title:'Synthèse des données — '+(city||code),
  description:'Synthèse des données sélectionnées dans ATLAS Territoires',
  sections:[{properties:{page:{margin:{top:1050,right:950,bottom:1000,left:950}}},
    children:content}],
  styles:{default:{document:{run:{font:'Aptos',size:19},paragraph:{spacing:{after:95}}}}}
 });
 return Packer.toBuffer(doc);
}
module.exports={generate,validate};
