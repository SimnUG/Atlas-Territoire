'use strict';
/* Road book Plan 2D, étape 5 : bâtiments tirés au hasard, dans toutes les orientations. Aucun refus à cause de la forme. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {contours}=require('./exemples/series');

const formes=['z','biais','trapeze'];
test('Granulométrie, balcons dehors : '+formes.join(', '),()=>{const n=contours({formes,n:22,graine:3});assert.ok(n>=formes.length*22-2,n+' niveaux composés')});
test('Granulométrie, balcons dans l’emprise : '+formes.filter(f=>f!=='maison').join(', '),()=>{const l=formes.filter(f=>f!=='maison'),n=contours({formes:l,n:9,graine:3+10,dedans:true,part:.36});assert.ok(n>=l.length*9-2,n+' niveaux composés')});
