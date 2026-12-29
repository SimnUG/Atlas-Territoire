'use strict';
/* Export A4 fixe, tableaux Word éditables, graphiques en images conservées.
 * Aucun indicateur simulé ; mêmes valeurs pour DOCX et PDF.
 */
const {
 Document,Packer,Paragraph,TextRun,HeadingLevel,ImageRun,PageBreak,AlignmentType,
 Table,TableRow,TableCell,WidthType,TableLayoutType,BorderStyle,
 VerticalAlign,ShadingType
}=require('docx');
const MAX_PARTS=120,MAX_IMG=180,MAX_PARA=36000;
const PAGE_WIDTH=11906,PAGE_HEIGHT=16838;
const MARGIN=650,CONTENT_WIDTH=PAGE_WIDTH-2*MARGIN;
// Budget utile en twips. L'en-tête et les sources sont intégrés dans le calcul.
const PAGE_BUDGET=PAGE_HEIGHT-2*MARGIN-240;
const TEXT_COLOR='4D2328',ACCENT='C45E42',PALE='FAF0DF';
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
 const factor=Math.min(maxWidth/source.width,maxHeight/source.height,1);
 const width=Math.max(1,Math.round(source.width*factor));
 return new ImageRun({
  type:'png',data:source.data,
  transformation:{width:Math.round(width),height:Math.max(1,Math.round(width*source.height/source.width))},
  altText:{title:'Graphique Atlas',
   description:'Graphique représentant les données officielles de la rubrique sélectionnée',
   name:'Graphique'}
 });
}
const borders={top:{style:BorderStyle.NONE},bottom:{style:BorderStyle.NONE},
 left:{style:BorderStyle.NONE},right:{style:BorderStyle.NONE},
 insideHorizontal:{style:BorderStyle.NONE},insideVertical:{style:BorderStyle.NONE}};
function chartRow(imgs,maxHeight=250){
 const single=imgs.length===1;
 const columns=single?1:2,cellWidth=Math.floor(CONTENT_WIDTH/columns);
 const cells=imgs.map(img=>{
  const run=wordImage(img,single?600:310,maxHeight);
  return new TableCell({
   width:{size:cellWidth,type:WidthType.DXA},verticalAlign:VerticalAlign.CENTER,
   margins:{top:15,bottom:15,left:20,right:20},borders,
   children:[new Paragraph({alignment:AlignmentType.CENTER,
    spacing:{before:0,after:0},keepLines:true,
    children:run?[run]:[new TextRun('Graphique indisponible')]})]
  });
 });
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths:single?[CONTENT_WIDTH]:[cellWidth,CONTENT_WIDTH-cellWidth],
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
   margins:{top:compact?12:30,bottom:compact?12:30,left:40,right:40},
   children:[new Paragraph({spacing:{after:0},keepLines:true,children:[
    new TextRun({text:string(cells[c]??'',12000),bold:index===0,size:compact?(cols>6?12:13):(cols>6?13:15),color:TEXT_COLOR})
   ]})]
  }))
 }));
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths,layout:TableLayoutType.FIXED,rows
 });
}
// Le gabarit compte UNE page par rubrique, pas une page par sous-partie.
// Un dépassement exceptionnel est placé sur une page « suite » explicite
// afin de ne perdre aucun chiffre, aucune ligne ni aucun graphique.
function sumGroup(group){
 const parts=group.parts||[];
 const rows=parts.reduce((n,p)=>n+(p.tables||[]).reduce((a,t)=>a+(t.rows||[]).length,0),0);
 const images=parts.reduce((n,p)=>n+(p.images||[]).length,0);
 const paragraphs=parts.reduce((n,p)=>n+(p.paragraphs||[]).length,0);
 return {rows,images,paragraphs,dense:rows>18||images>4||paragraphs>18||parts.length>5};
}
function sourceParagraph(value){
 const sourceSize=value.length>170?10:value.length>115?11:12;
 return new Paragraph({children:[new TextRun({text:value,size:sourceSize,color:'73574D',italics:true})],
  spacing:{after:20},keepLines:false});
}
function bodyParagraph(value,dense){
 return new Paragraph({children:[new TextRun({text:value,size:dense?13:15,color:TEXT_COLOR})],
  spacing:{after:dense?12:28},keepLines:false});
}
function rowHeight(row,columns){
 const maxChars=columns>6?15:columns>4?24:columns>2?38:64;
 const lines=Math.max(1,...row.map(cell=>Math.ceil(String(cell??'').length/maxChars)));
 return Math.max(165,lines*145+25);
}
function imageHeight(image,maxWidth,maxHeight){
 const w=Math.max(1,Number(image?.width)||460),h=Math.max(1,Number(image?.height)||180);
 return Math.max(50,Math.round(h*Math.min(maxWidth/w,maxHeight/h,1)*15)+100);
}
function splitLongParagraph(value,limit=900){
 const result=[];
 let rest=value;
 while(rest.length>limit){
  let end=rest.lastIndexOf(' ',limit);
  if(end<limit*.6)end=limit;
  result.push(rest.slice(0,end));
  rest=rest.slice(end).replace(/^ +/,'');
 }
 if(rest)result.push(rest);
 return result;
}
// Une longue série à 2 ou 3 colonnes utilise autrement la moitié de la
// largeur A4. La répartir en deux bandes verticales conserve 100 % des lignes
// et permet souvent de rester sur une page, sans réduire la police davantage.
function foldNarrowTable(rows){
 if(rows.length<36)return rows;
 const cols=Math.max(1,...rows.map(row=>row.length));
 if(cols>3)return rows;
 const values=rows.slice(1);
 const half=Math.ceil(values.length/2);
 if(half>58)return rows;
 if(rows.some(row=>row.some(value=>String(value??'').length>34)))return rows;
 const header=Array.from({length:cols},(_,i)=>rows[0][i]??'');
 return [
  [...header,...header],
  ...Array.from({length:half},(_,i)=>[
   ...Array.from({length:cols},(_,c)=>values[i]?.[c]??''),
   ...Array.from({length:cols},(_,c)=>values[i+half]?.[c]??'')
  ])
 ];
}
function docChildren(data){
 const address=string(data.address,240),city=string(data.commune,110),code=string(data.code_insee,10);
 const content=[
  new Paragraph({children:[new TextRun({text:'Atlas  |  SYNTHÈSE DES DONNÉES',
   bold:true,size:15,color:ACCENT})],spacing:{after:35}}),
  new Paragraph({text:(address||city||'Étude territoriale')+(code?'  ·  INSEE '+code:''),
   spacing:{after:120}})
 ];
 let groupIndex=0;
 for(const g of data.groups){
  if(!(g.parts||[]).length)continue;
  const density=sumGroup(g),dense=density.dense;
  // Le budget est une estimation prudente, étalonnée en twips.
  // Le Word conserve les blocs intacts ; seules les suites sont paginées.
  const limit=PAGE_BUDGET-650;
  let consumed=groupIndex===0?1050:570,annex=0;
  if(groupIndex>0)content.push(new Paragraph({children:[new PageBreak()],spacing:{before:0,after:0}}));
  content.push(new Paragraph({text:(groupIndex+1)+'. '+string(g.title,170),
   heading:HeadingLevel.HEADING_1,
   spacing:{before:0,after:75},keepWithNext:true,keepLines:true}));
  groupIndex++;
  function nextPage(){
   annex++;
   // Quand le contenu touche déjà le bas de la page, Word passera
   // naturellement à la suivante. Ne jamais insérer un deuxième saut
   // qui provoquerait une page A4 entièrement blanche.
   if(consumed<limit-900)
    content.push(new Paragraph({children:[new PageBreak()],spacing:{before:0,after:0}}));
   content.push(new Paragraph({
    text:string(g.title,170)+' — suite intégrale '+annex,
    heading:HeadingLevel.HEADING_2,
    spacing:{before:0,after:80},keepWithNext:true
   }));
   consumed=650;
  }
  function emit(node,units){
   if(consumed+units>limit&&consumed>1050)nextPage();
   content.push(node);
   consumed+=units;
  }
  for(const [pi,part] of g.parts.entries()){
   const number=groupIndex+'.'+(pi+1);
   emit(new Paragraph({
    text:number+' '+string(part.title,240),
    heading:HeadingLevel.HEADING_2,
    spacing:{before:35,after:55},keepWithNext:true,keepLines:true
   }),410);
   let hasContent=false;
   const sources=[];
   for(const paragraph of part.paragraphs||[]){
    const value=string(paragraph,MAX_PARA);if(!value)continue;
    if(/^(sources?|références?)\s*:/i.test(value)){sources.push(value);continue}
    for(const text of splitLongParagraph(value)){
     const units=230*Math.max(1,Math.ceil(text.length/(dense?108:94)));
     emit(bodyParagraph(text,dense),units);
    }
    hasContent=true;
   }
   // Une planche entière (Focus commune) prend sa page ; les graphiques se partagent la leur.
   const maxImageHeight=part.images[0]?.planche?700:dense?145:density.images>2?190:265;
   for(let i=0;i<part.images.length;i+=2){
    const pair=part.images.slice(i,i+2),maxWidth=pair.length===1?600:310;
    const units=Math.max(...pair.map(img=>imageHeight(img,maxWidth,maxImageHeight)))+90;
    emit(chartRow(pair,maxImageHeight),units);
    hasContent=true;
   }
   for(const table of part.tables||[]){
    const originalRows=(table.rows||[]).filter(row=>Array.isArray(row)&&row.length>0&&row.length<=12);
    if(!originalRows.length)continue;
    const rows=foldNarrowTable(originalRows);
    const header=rows[0],columns=Math.max(...rows.map(row=>row.length));
    // Plusieurs tableaux Word petits, avec leur en-tête répété :
    // aucune valeur n'est supprimée même si le tableau a des centaines de lignes.
    let index=rows.length===1?1:1;
    if(rows.length===1)emit(dataTable({rows:[header]},{compact:true}),rowHeight(header,columns)+100);
    while(index<rows.length){
     const chunk=[header];let units=rowHeight(header,columns)+100;
     while(index<rows.length){
      const size=rowHeight(rows[index],columns);
      if(chunk.length>1&&consumed+units+size>limit-50)break;
      chunk.push(rows[index]);index++;units+=size;
      if(chunk.length>=40)break;
     }
     emit(dataTable({rows:chunk},{compact:true}),units);
    }
    hasContent=true;
   }
   for(const source of sources)emit(sourceParagraph(source),Math.max(145,140*Math.ceil(source.length/140)));
   if(!hasContent)emit(new Paragraph({
    children:[new TextRun({text:'Données officielles indisponibles pour cette sous-partie.',
      italics:true,size:13})],spacing:{after:30}
   }),250);
  }
 }
 return content;
}
async function generate(input){
 const data=validate(input);
 const doc=new Document({
  creator:'Atlas',
  title:'Synthèse des données — '+(string(data.commune,110)||string(data.code_insee,10)),
  description:'Synthèse A4 des données sélectionnées dans Atlas',
  sections:[{
   properties:{page:{size:{width:PAGE_WIDTH,height:PAGE_HEIGHT},
    margin:{top:MARGIN,right:MARGIN,bottom:MARGIN,left:MARGIN}}},
   children:docChildren(data)
  }],
  styles:{default:{
   heading1:{run:{size:32,color:ACCENT}},heading2:{run:{size:26,color:TEXT_COLOR}},
   document:{run:{font:'Aptos',size:19,color:TEXT_COLOR},
   paragraph:{spacing:{after:85}}}}}
 });
 return Packer.toBuffer(doc);
}
module.exports={generate,validate,imageData,PAGE_WIDTH,PAGE_HEIGHT,CONTENT_WIDTH};
