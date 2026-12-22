import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from '../scripts/policy-preview.mjs';
import {finalDocuments} from '../src/appointments-entry.js';
import {legalDocumentSnapshot} from '../src/prelaunch.js';
for(const lang of ['ka','en','ru'])test('Policy comparison preserves source and release lock '+lang,()=>{
 const before=legalDocumentSnapshot('terms',lang);
 const html=preview(lang);
 assert.equal(html.match(/<section>/g).length,16);
 assert.equal(html.match(/<details>/g).length,2);
 assert.match(html,/Google/);
 assert.doesNotMatch(html,/<script|<form/);
 assert.deepEqual(legalDocumentSnapshot('terms',lang),before);
 assert.equal(finalDocuments(),false);
});
