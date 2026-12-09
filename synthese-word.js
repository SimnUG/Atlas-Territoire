'use strict';
/* Export A4 fixe, tableaux Word éditables, graphiques en images conservées.
 * Aucun indicateur simulé ; mêmes valeurs pour DOCX et PDF.
 */
const {
 Document,Packer,Paragraph,TextRun,HeadingLevel,ImageRun,AlignmentType,
 Table,TableRow,TableCell,WidthType,TableLayoutType,BorderStyle,
 VerticalAlign,ShadingType
}=require('docx');
const MAX_PARTS=120,MAX_IMG=180,MAX_PARA=36000;
const PAGE_WIDTH=11906,PAGE_HEIGHT=16838;
const MARGIN=650,CONTENT_WIDTH=PAGE_WIDTH-2*MARGIN;
// Budget utile en twips. L'en-tête et les sources sont intégrés dans le calcul.
const PAGE_BUDGET=PAGE_HEIGHT-2*MARGIN-240;
const TEXT_COLOR='273246',ACCENT='E84C66',PALE='F3F5F9';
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
   for(const table of p.tables||[]){
    if(!Array.isArray(table?.rows)||table.rows.length>1500)throw Error('Tableau de synthèse invalide');
   }
  }
 }
 if(parts>MAX_PARTS||images>MAX_IMG)throw Error('Document trop volumineux pour cet hébergement');
 return data;
}
function imageData(img){
 if(!img?.png||typeof img.png!=='string')return null;
 if(!/^[A-Za-z0-9+/=]+$/.test(img.png)||img.png.length>2400000)throw Error('Image de graphique invalide ou trop volumineuse');
 const data=Buffer.from(img.png,'base64');
 if(data.length<8||data.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('Le graphique doit être au format PNG');
 const width=Math.max(1,Number(img.width)||460),height=Math.max(1,Number(img.height)||180);
 return {data,width,height};
}
function wordImage(img,maxWidth,maxHeight=340){
 const source=imageData(img);if(!source)return null;
 const factor=Math.min(maxWidth/source.width,maxHeight/source.height,1.8);
 const width=Math.max(1,Math.round(source.width*factor));
 return new ImageRun({
  type:'png',data:source.data,
  transformation:{width:Math.round(width),height:Math.max(1,Math.round(width*source.height/source.width))},
  altText:{title:'Graphique Atlas Territoires',
   description:'Graphique représentant les données officielles de la rubrique sélectionnée',
   name:'Graphique'}
 });
}
const borders={top:{style:BorderStyle.NONE},bottom:{style:BorderStyle.NONE},
 left:{style:BorderStyle.NONE},right:{style:BorderStyle.NONE},
 insideHorizontal:{style:BorderStyle.NONE},insideVertical:{style:BorderStyle.NONE}};
function chartRow(imgs,maxHeight=340){
 const cellWidth=Math.floor(CONTENT_WIDTH/2);
 const cells=imgs.map(img=>{
  const run=wordImage(img,280,maxHeight);
  return new TableCell({
   width:{size:cellWidth,type:WidthType.DXA},verticalAlign:VerticalAlign.CENTER,
   margins:{top:25,bottom:25,left:25,right:25},
   borders,
   children:[new Paragraph({alignment:AlignmentType.CENTER,
    spacing:{before:0,after:0},keepLines:true,
    children:run?[run]:[new TextRun('Graphique indisponible')]})]
  });
 });
 while(cells.length<2)cells.push(new TableCell({
  width:{size:cellWidth,type:WidthType.DXA},borders,
  children:[new Paragraph('')]
 }));
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths:[cellWidth,CONTENT_WIDTH-cellWidth],
  layout:TableLayoutType.FIXED,borders,
  rows:[new TableRow({cantSplit:true,children:cells})]
 });
}
function dataTable(table,{compact=false}={}){
 const source=table.rows.filter(row=>Array.isArray(row)&&row.length>0&&row.length<=12);
 if(!source.length)return null;
 const cols=Math.max(...source.map(row=>row.length));
 const base=Math.floor(CONTENT_WIDTH/cols);
 const columnWidths=Array.from({length:cols},(_,i)=>i===cols-1?CONTENT_WIDTH-base*(cols-1):base);
 const rows=source.map((cells,index)=>new TableRow({
  cantSplit:true,
  tableHeader:index===0,
  children:Array.from({length:cols},(_,c)=>new TableCell({
   width:{size:columnWidths[c],type:WidthType.DXA},
   verticalAlign:VerticalAlign.CENTER,
   shading:index===0?{fill:PALE,type:ShadingType.CLEAR}:undefined,
   margins:{top:compact?22:48,bottom:compact?22:48,left:60,right:60},
   children:[new Paragraph({spacing:{after:0},keepLines:true,children:[
    new TextRun({text:string(cells[c]??'',270),bold:index===0,size:compact?(cols>6?12:14):(cols>6?14:16),color:TEXT_COLOR})
   ]})]
  }))
 }));
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths,layout:TableLayoutType.FIXED,rows
 });
}
// Estimation conservatrice permettant de choisir la densité et de réserver
// la place des illustrations avant de construire les paragraphes Word.
function estimatePart(part){
 const tableRows=(part.tables||[]).reduce((sum,t)=>sum+(t.rows||[]).length,0);
 const maxCols=Math.max(1,...(part.tables||[]).flatMap(t=>(t.rows||[]).map(r=>r.length)));
 const imageUnits=(part.images||[]).reduce((sum,im)=>sum+
  Math.min(7000,Math.round(Math.min(460,(Number(im.height)||200)*350/Math.max(1,Number(im.width)||350))*20)),0);
 const textUnits=(part.paragraphs||[]).reduce((sum,p)=>sum+Math.max(210,Math.ceil(String(p).length/105)*210),0);
 return {tableRows,maxCols,imageUnits,textUnits,
  compact:tableRows>14||part.images.length>2||imageUnits+textUnits+tableRows*260>PAGE_BUDGET-1700};
}
function sourceParagraph(value){
 const sourceSize=value.length>170?10:value.length>115?11:13;
 return new Paragraph({children:[new TextRun({
  text:value,size:sourceSize,color:'687386',italics:true
 })],keepLines:true,spacing:{after:35}});
}
function partHeading(title,index,{pageBreakBefore=false}={}){
 return new Paragraph({text:index+' '+string(title,240),
  heading:HeadingLevel.HEADING_2,pageBreakBefore,
  spacing:{before:0,after:90},keepWithNext:true,keepLines:true});
}
function bodyParagraph(value,compact){
 return new Paragraph({children:[new TextRun({text:value,size:compact?15:18,color:TEXT_COLOR})],
  spacing:{after:compact?35:65},keepLines:true});
}
function docChildren(data){
 const address=string(data.address,240),city=string(data.commune,110),code=string(data.code_insee,10);
 const content=[
  new Paragraph({text:'ATLAS TERRITOIRES',style:'Subtitle',alignment:AlignmentType.CENTER,spacing:{after:100}}),
  new Paragraph({text:'SYNTHÈSE DES DONNÉES',heading:HeadingLevel.TITLE,
   alignment:AlignmentType.CENTER,spacing:{after:120}}),
  new Paragraph({text:address||city||'Étude territoriale',
   alignment:AlignmentType.CENTER,spacing:{after:60}}),
  new Paragraph({text:code?'Commune INSEE : '+code:'',alignment:AlignmentType.CENTER,spacing:{after:90}})
 ];
 let partNumber=0;
 for(const [gi,g] of data.groups.entries()){
  for(const [pi,part] of g.parts.entries()){
   const number=(gi+1)+'.'+(pi+1);
   // Chaque sous-partie commence sur une page neuve.
   content.push(new Paragraph({text:(gi+1)+'. '+string(g.title,170),
    heading:HeadingLevel.HEADING_1,pageBreakBefore:true,
    spacing:{before:0,after:90},keepWithNext:true,keepLines:true}));
   content.push(partHeading(part.title,number));
   partNumber++;
   const layout=estimatePart(part);
   const compact=layout.compact;
   // Pour les contenus courants, Word les maintient sur une page A4.
   // Un contenu dépassant physiquement la page n'est jamais tronqué :
   // Word le poursuit dans une annexe portant le même numéro de sous-partie.
   let consumed=1450,hasContent=false,annex=0;
   const pageLimit=PAGE_BUDGET-150;
   const append=(item,units,label)=>{
    if(consumed+units>pageLimit&&consumed>1450){
     annex++;
     content.push(partHeading(part.title+' — suite intégrale '+annex,number,{pageBreakBefore:true}));
     consumed=950;
    }
    content.push(item);consumed+=units;hasContent=true;
   };
   const sourceParagraphs=[];
   for(const paragraph of part.paragraphs){
    const value=string(paragraph,MAX_PARA);if(!value)continue;
    if(/^(sources?|références?)\s*:/i.test(value)){sourceParagraphs.push(value);continue}
    const estimated=Math.max(230,Math.ceil(value.length/(compact?110:95))*230);
    append(bodyParagraph(value,compact),estimated);
   }
   for(let i=0;i<part.images.length;i+=2){
    const group=part.images.slice(i,i+2);
    const maxH=compact?260:360;
    const estimated=Math.max(620,...group.map(im=>
     Math.round(Math.min(maxH,(Number(im.height)||180)*280/Math.max(1,Number(im.width)||400))*20)+140));
    append(chartRow(group,maxH),estimated);
   }
   for(const table of part.tables||[]){
    const original=table.rows.filter(row=>Array.isArray(row)&&row.length>0&&row.length<=12);
    if(!original.length)continue;
    const rowBudget=compact?240:325;
    const header=original[0];
    const pageRows=Math.max(2,Math.floor((pageLimit-1100)/rowBudget));
    for(let i=1;i<original.length;i+=pageRows){
     const rows=i===1?original.slice(0,1+pageRows):[header,...original.slice(i,i+pageRows)];
     append(dataTable({rows},{compact:true}),rows.length*rowBudget+140);
    }
    if(original.length===1)append(dataTable({rows:original},{compact:true}),rowBudget+140);
   }
   for(const value of sourceParagraphs){
    append(sourceParagraph(value),Math.max(170,Math.ceil(value.length/145)*160));
   }
   if(!hasContent)content.push(new Paragraph({
    text:'Données officielles non disponibles pour cette sous-partie.',italics:true
   }));
  }
 }
 if(!partNumber)content.push(new Paragraph('Aucune sous-partie sélectionnée.'));
 return content;
}
async function generate(input){
 const data=validate(input);
 const doc=new Document({
  creator:'ATLAS Territoires',
  title:'Synthèse des données — '+(string(data.commune,110)||string(data.code_insee,10)),
  description:'Synthèse A4 des données sélectionnées dans ATLAS Territoires',
  sections:[{
   properties:{page:{size:{width:PAGE_WIDTH,height:PAGE_HEIGHT},
    margin:{top:MARGIN,right:MARGIN,bottom:MARGIN,left:MARGIN}}},
   children:docChildren(data)
  }],
  styles:{default:{document:{run:{font:'Aptos',size:19,color:TEXT_COLOR},
   paragraph:{spacing:{after:85}}}}}
 });
 return Packer.toBuffer(doc);
}
module.exports={generate,validate,imageData,PAGE_WIDTH,PAGE_HEIGHT,CONTENT_WIDTH};
