import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {legalDocumentSnapshot} from '../src/prelaunch.js';
import {preview,labels} from '../scripts/policy-preview.mjs';

const source=readFileSync('review/version-c.json','utf8').replaceAll('\r\n','\n');
const archive=JSON.parse(source);
test('C is preserved independently of active booking versions',()=>{
 assert.equal(createHash('sha256').update(source).digest('hex'),'e66bcda24267ec91fce131c9b6472b9a83ff82a3f53d871dd6a851846a51e208');
 assert.equal(archive.copies.length,6);
});
for(const lang of ['ka','en','ru'])for(const kind of ['terms','privacy']){
 test('C matches reviewed preview and preserves historical sections '+kind+' '+lang,()=>{
  const item=archive.copies.find(c=>c.kind===kind&&c.language===lang);
  const original=JSON.parse(legalDocumentSnapshot(kind,lang,item.baseVersion).content).sections;
  const w=labels[lang];
  original[1]=kind==='terms'?[w[1],w[2]]:[w[6],w[7]];
  assert.deepEqual(item.sections,original);
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const html=preview(lang);
  for(const [title,body] of item.sections)assert.ok(html.includes('<h3>'+esc(title)+'</h3><p>'+esc(body)+'</p>'));
 });
}
