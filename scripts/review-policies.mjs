import {legalDocumentSnapshot} from '../src/prelaunch.js';
import {finalDocuments} from '../src/appointments-entry.js';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
for(const kind of ['privacy','terms']){
 for(const lang of ['ka','en','ru']){
  const doc=legalDocumentSnapshot(kind,lang);
  assert.equal(createHash('sha256').update(doc.content).digest('hex'),doc.sha256);
  const sections=JSON.parse(doc.content).sections;
  assert.ok(sections.length&&sections.every(pair=>pair.length===2&&pair.every(v=>typeof v==='string'&&v.trim())));
  console.log(lang,doc.version,sections.length,'sections',doc.sha256);
 }
}
console.log(finalDocuments()?'Version labels are final. Check release safeguards separately.':'DRAFT — production booking stays blocked.');
