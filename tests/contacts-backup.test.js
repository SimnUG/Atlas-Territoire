'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const backupSource=fs.readFileSync('public/contacts-backup.js','utf8');
function loaded(){
 const sandbox={window:{},Date,JSON,String,Array,Set,Error,URL:{},Blob:function(){}};
 vm.runInNewContext(backupSource,sandbox);
 return sandbox.window.AtlasContactsBackup;
}
const contact={id:'c-1',nom:'Martin Dupont',organisation:'Agence',commune:'Saint-Nazaire',departement:'44',
 email:'contact@example.fr',telephone:'0102030405',information:'Projet à suivre',
 photo:'data:image/jpeg;base64,SGVsbG8='};
test('Contacts : sauvegarde vérifie et conserve la photo',()=>{
 const api=loaded();
 const result=api.validate([contact]);
 assert.equal(result.length,1);
 assert.equal(result[0].photo,contact.photo);
});
test('Contacts : restauration non destructive par identifiant',()=>{
 const api=loaded(),added={...contact,id:'c-2',nom:'Nouveau'};
 const result=api.merge([contact],[{...contact,nom:'Modification non autorisée'},added]);
 assert.equal(result.added,1);
 assert.equal(result.ignored,1);
 assert.equal(result.contacts.length,2);
 assert.equal(result.contacts[0].nom,'Martin Dupont');
});
test('Contacts : fichier sans format ou photo malveillante rejeté',async()=>{
 const api=loaded();
 await assert.rejects(api.read({size:48,text:async()=>JSON.stringify({contacts:[contact]})}),/sauvegarde Atlas Contacts/);
 assert.throws(()=>api.validate([{...contact,photo:'javascript:alert(1)'}]),/Photo/);
});
test('Contacts : interface contient sauvegarde et restauration sans serveur temporaire',()=>{
 const page=fs.readFileSync('public/contacts.html','utf8');
 assert.match(page,/id="backupContacts"/);
 assert.match(page,/id="importContacts"/);
 assert.match(page,/AtlasContactsStorage\?\.restore/);
 assert.match(page,/AtlasContactsBackup\.merge/);
 assert.doesNotMatch(page,/atlas-contacts-test|dpg-dc9cenmq1p3s73d5rf60-a/);
});
