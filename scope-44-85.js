'use strict';
/* Périmètre de travail Atlas : 44 et 85. Vérification stricte des codes
 * INSEE pour empêcher un mauvais rattachement communal/EPCI.
 */
const DEPARTEMENTS=['44','85'];
function normalized(code){return String(code||'').trim().toUpperCase()}
function supported(code){
 const value=normalized(code);
 return /^\d{5}$/.test(value)&&DEPARTEMENTS.some(dep=>value.startsWith(dep));
}
function verify(code){
 if(!supported(code)){const error=Error('Atlas Territoires est actuellement limité aux communes de Loire-Atlantique (44) et de Vendée (85).');error.status=422;throw error}
 return normalized(code);
}
function departement(code){return supported(code)?normalized(code).slice(0,2):null}
module.exports={DEPARTEMENTS,supported,verify,departement};
