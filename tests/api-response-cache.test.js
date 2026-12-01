'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const cache=require('../api-response-cache');
test('Cache par commune, EPCI et période — pas par adresse',()=>{
 const a=new URL('https://atlas.test/api/population-insee?code_insee=44109&code_epci=244400404');
 const b=new URL('https://atlas.test/api/population-insee?code_epci=244400404&code_insee=44109');
 const other=new URL('https://atlas.test/api/population-insee?code_insee=44109&code_epci=200000000');
 assert.equal(cache.keyOf(a),cache.keyOf(b));
 assert.notEqual(cache.keyOf(a),cache.keyOf(other));
 assert.equal(cache.keyOf(new URL('https://atlas.test/api/indicateurs?code_insee=44109&adresse=15+rue+test')),null);
 assert.equal(cache.keyOf(new URL('https://atlas.test/api/contexte-foncier?code_insee=44109')),null);
});
test('Ne pas conserver les erreurs et profils incomplets ; conserver une réponse partielle explicitement signalée',()=>{
 const key=cache.keyOf(new URL('https://atlas.test/api/profil-administratif?code_insee=44109'));
 assert.equal(cache.put(key,200,{commune:{code:'44109'},epci:null},'application/json; charset=utf-8'),false);
 assert.equal(cache.put(key,503,{commune:{code:'44109'},epci:{code:'244400404'}},'application/json; charset=utf-8'),false);
 assert.equal(cache.put(key,200,{commune:{code:'44109'},epci:{code:'244400404'}},'application/json; charset=utf-8'),true);
 assert.equal(JSON.parse(cache.get(key).raw).epci.code,'244400404');
 const other=cache.keyOf(new URL('https://atlas.test/api/population-insee?code_insee=44109'));
 assert.equal(cache.put(other,200,{statut:'indisponible'},'application/json; charset=utf-8'),false);
 assert.equal(cache.put(other,200,{exhaustif:false,couverture:'partielle'},'application/json; charset=utf-8'),true);
 assert.equal(cache.get(other).partial,true);
 assert.equal(cache.keyOf(new URL('https://atlas.test/api/prix-dvf?code_insee=44109')),'/api/prix-dvf?code_insee=44109');
 assert.equal(cache.keyOf(new URL('https://atlas.test/api/batiments-fiche?code_insee=44109&id=123')),null);
 assert.ok(cache.stats().bytes>0);
});
