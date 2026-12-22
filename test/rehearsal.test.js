import test from 'node:test';
import assert from 'node:assert/strict';
import {backup,DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mailFixture} from '../scripts/mail-fixture.mjs';
import {pageHeaders} from '../scripts/appointment-fixture.mjs';
import {example,headers} from '../scripts/news-fixture.mjs';
import worker from '../src/notification-entry.js';

test('Combined rehearsal: book, pause mail, publish news, resume, restore a disposable snapshot',async t=>{
 const attempted=[];
 t.mock.method(globalThis,'fetch',async()=>{attempted.push(true);throw Error('Unexpected network call');});
 const f=await mailFixture();
 const dir=mkdtempSync(join(tmpdir(),'gestaltholic-rehearsal-'));
 t.after(()=>{f.sql.close();rmSync(dir,{recursive:true,force:true});});
 const opts={headers:pageHeaders('alice')};
 const send=(action,data)=>f.alice('/api/booking/'+action,data,opts);
 const slot=(await (await send('snapshot')).json()).slots[0];
 assert.equal((await send('preferences',{email_notifications:true,reminder_notifications:true,language:'en',consent:true})).status,200);
 const booking={slot_id:slot.id,terms_language:'en',confirm_adult:true,accept_terms:true};
 assert.equal((await send('create',booking)).status,201);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='false';
 await f.tick();
 assert.equal(f.messages.length,0);
 const path=join(dir,'offline.sqlite');
 const state=db=>db.prepare('SELECT id,slot_id,status FROM appointments ORDER BY id').all();
 const saved=state(f.sql);
 assert.ok(saved.length);
 await backup(f.sql,path);
 f.sql.exec(readFileSync('scripts/news-schema.sql','utf8'));
 f.env.PRODUCTION_NEWS_ENABLED='true';
 assert.equal((await f.send('/admin/news/publish',example,{headers})).status,201);
 assert.ok((await (await f.send('/?lang=en')).text()).includes(example.enTitle));
 assert.deepEqual(state(f.sql),saved);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='true';
 await f.tick();await f.tick();
 assert.equal(f.messages.length,1);
 assert.equal((await worker.fetch(new Request('https://gestaltholic.com/booking'),f.env)).status,503);
 const restored=new DatabaseSync(path,{readOnly:true});
 try{
  assert.deepEqual(state(restored),saved);
  assert.equal(restored.prepare("SELECT 1 FROM sqlite_schema WHERE name='practice_news'").get(),undefined);
  assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{restored.close();}
 assert.deepEqual(attempted,[]);
});
