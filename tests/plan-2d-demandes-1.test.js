'use strict';
/* Road book Plan 2D, étape 5 : demandes tirées au hasard sur l'exemple, première et deuxième moitié. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {demandes}=require('./exemples/series');

test('Granulométrie : 110 demandes au hasard au R+1 de l’exemple, moitié 1',()=>{const n=demandes({n:110,graine:1});assert.ok(n>=100,n+' niveaux composés')});
