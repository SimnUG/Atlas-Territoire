'use strict';
// Une structure de tableau, son millésime et son dénominateur ne suffisent
// pas à établir qu’un chiffre réellement affichable a été reçu.
const numeric=row=>Number.isFinite(row?.value);
function hasFigures(data){
 if(Object.values(data.sections||{}).some(s=>
  Object.values(s||{}).some(area=>area?.rows?.some(numeric))))return true;
 if(Object.values(data.series||{}).some(series=>series?.some(numeric)))return true;
 if(Object.values(data.concentration||{}).some(area=>Object.values(area||{}).some(numeric)))return true;
 if(Number.isFinite(data.median?.annual)||Object.values(data.composition||{}).some(Number.isFinite))return true;
 return Object.values(data.profiles||{}).some(profile=>
  Object.values(profile?.deciles||{}).some(d=>Number.isFinite(d?.monthly))||
  Object.values(profile?.composition||{}).some(Number.isFinite));
}
function qualify(data){
 const available=hasFigures(data);
 return {...data,statut:available?'disponible':'indisponible',
  partiel:available&&Boolean(data.errors?.length)};
}
module.exports={hasFigures,qualify};
