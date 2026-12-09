'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('public/synthese-donnees.js','utf8');
test('Le moteur de capture n’apparaît jamais derrière la synthèse',()=>{
 assert.match(source,/stage\.id='atlas-synthese-capture-stage'/);
 assert.match(source,/clip-path:inset\(100%\)/);
 assert.match(source,/clonedStage\.style\.clipPath='none'/);
 assert.match(source,/finally\{stage\.remove\(\)\}/);
});
test('Le document Word ne dépend pas du moteur de capture visuelle PDF',()=>{
 assert.match(source,/if\(format==='pdf'\)\{/);
 assert.match(source,/if\(format==='docx'&&\(!data\|\|data\.querySelector\('\.sy-data-wait'\)\)\)/);
});
