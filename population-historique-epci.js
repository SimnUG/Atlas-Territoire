'use strict';
/* Séries historiques des EPCI : tableau INSEE officiel POP T2,
 * "Dossier complet" RP2023, géographie au 01/01/2026.
 * Ne jamais interpoler ou fabriquer les années manquantes.
 */
const YEARS=[1968,1975,1982,1990,1999,2007,2012,2017,2023];
const SOURCE={nom:'INSEE — Dossier complet, POP T2',url:'https://www.insee.fr/fr/statistiques/2011101',millesime:'RP 2023'};
const cache=new Map();
const decode=s=>String(s||'').replace(/&nbsp;|&#160;|&#xA0;/gi,' ')
 .replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
 .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
const plain=s=>decode(String(s||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
 .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
 .replace(/<[^>]*>/g,' ')).replace(/[\u00A0\u202F]/g,' ').replace(/\s+/g,' ').trim();
const number=s=>{
 const t=plain(s).replace(/\s/g,'');
 return /^\d{2,8}$/.test(t)?Number(t):null;
};
function extract(html){
 if(typeof html!=='string'||html.length<100) return [];
 // Le titre POP T2 distingue l'historique de population des tableaux
 // démographiques, logements ou répartition par âge.
 const heading=/POP\s*T2\s*[-–—]\s*Population\s+en\s+historique\s+depuis\s+1968/i;
 const hit=heading.exec(plain(html));
 if(!hit)return [];
 // Préférer un tableau HTML contenant les neuf années et une ligne Population.
 // Les tableaux précédant POP T2 ne doivent pas être considérés.
 const fragments=[...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].map(m=>m[0]);
 const matches=fragments.filter(table=>{
  const text=plain(table);
  return YEARS.every(y=>new RegExp('\\b'+y+'\\b').test(text))&&
   /\bPopulation\b/.test(text)&&/densit[ée]/i.test(text);
 });
 if(!matches.length)return [];
 // Sélectionner la première table compatible avec POP T2.
 const table=matches[0];
 const tr=[...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(x=>x[1]);
 const row=tr.find(raw=>{
  const cells=[...raw.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x=>plain(x[1]));
  return cells.length>=YEARS.length+1&&/^population$/i.test(cells[0]);
 });
 if(!row)return [];
 const cells=[...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x=>x[1]);
 const rowNumbers=cells.slice(1).map(number);
 if(rowNumbers.length<YEARS.length||rowNumbers.slice(0,YEARS.length).some(n=>n===null))return [];
 const series=YEARS.map((year,i)=>({year,value:rowNumbers[i]}));
 if(series.some(x=>x.value<10)||series.at(-1).value<=0)return [];
 return series;
}
async function get(epci){
 epci=String(epci||'');
 if(!/^\d{9}$/.test(epci))throw Error('EPCI invalide');
 const saved=cache.get(epci);if(saved&&saved.until>Date.now())return saved.data;
 const link='https://www.insee.fr/fr/statistiques/2011101?geo=EPCI-'+epci;
 const resp=await fetch(link,{signal:AbortSignal.timeout(20000),headers:{Accept:'text/html','User-Agent':'AtlasTerritoires/1.0'}});
 if(!resp.ok)throw Error('Dossier INSEE HTTP '+resp.status);
 const html=await resp.text();
 const series=extract(html);
 if(series.length!==YEARS.length)throw Error('Série POP T2 non récupérée dans la réponse INSEE');
 cache.set(epci,{data:series,until:Date.now()+12*3600000});
 if(cache.size>240)cache.delete(cache.keys().next().value);
 return series;
}
module.exports={get,extract,YEARS,SOURCE};
