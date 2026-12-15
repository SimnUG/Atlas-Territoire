'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const focus=require('../focus-commune');
const assets=require('../dashboard-assets');
const cache=require('../api-response-cache');
const zlib=require('node:zlib');
function page(path,headers={}){
 const res={writeHead(status,fields){this.status=status;this.headers=fields},end(value){this.body=value}};
 return assets.serve({method:'GET',headers},res,new URL(path,'http://localhost'))?res:null;
}
test('Les repères des quatre communes proviennent des chiffres du Focus, sans données personnelles',()=>{
 const quick=focus.reperes();
 for(const code of ['85160','85191','44109','44184']){
  assert.equal(quick[code].length,4);
  assert(quick[code].every(Number.isFinite));
 }
 assert(Object.keys(quick).length>=450);
 assert.equal(quick['75056'],undefined);
});
test('L’ouverture de l’étude ne dépend pas des cartes, captures ou autres onglets',()=>{
 const {body,headers}=page('/dashboard.html?adresse=adresse-de-controle',{'accept-encoding':'gzip'});
 const html=zlib.gunzipSync(body).toString();
 assert(!html.includes('adresse-de-controle'));
 const initial=html.replace(/<template[^>]*>[\s\S]*?<\/template>/g,'');
 assert(!/leaflet|html2canvas|synthese-pdf|elections-reference|prix-reference/i.test(initial));
 assert(initial.includes('atlasReperes')&&initial.includes('85160'));
 assert.equal(page('/dashboard.html',{'if-none-match':headers.ETag}).status,304);
 const url=initial.match(/src="(\/mockup-live\.js\?atlas=\w+)"/)[1];
 assert.match(page(url).headers['Cache-Control'],/immutable/);
 assert.equal(page(url.replace(/=.*/,'=ancien')),null);
 assert.equal(page('/site-auth.js?atlas=x'),null);
});
test('Seule la vue de programmation communale est partageable',()=>{
 const key=q=>cache.keyOf(new URL('http://localhost/api/indicateurs?code_insee=85160'+q));
 assert(key('&vue=programmation'));
 assert(!key(''));
 for(const param of ['adresse','ban_id','longitude','parcelle'])assert(!key('&vue=programmation&'+param+'=test'));
});
