import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {validateScheduleRelease} from '../scripts/public-release.mjs';
import {spawnSync} from 'node:child_process';
const read=p=>readFileSync(p,'utf8');
test('Production schedule rejects accidental or malformed news activation',()=>{
 const config=JSON.parse(read('wrangler.jsonc'));
 const validate=flag=>validateScheduleRelease({...config,vars:{...config.vars,PRODUCTION_NEWS_ENABLED:flag}},JSON.parse(read('public-review.json')),JSON.parse(read('google-review.json')));
 for(const flag of ['true',true,false,'',null])assert.throws(()=>validate(flag),/Keep news disabled/);
 assert.equal(validate('false'),'admin-schedule');
});
test('Optional news SQL is repeatable without changing existing schema or rows',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  for(const name of readdirSync('migrations').filter(n=>n.endsWith('.sql')).sort())db.exec(read('migrations/'+name));
  const schema=()=>db.prepare("SELECT * FROM sqlite_schema WHERE tbl_name!='practice_news' ORDER BY name").all();
  const before=schema();
  const sql=read('scripts/news-schema.sql');
  db.exec(sql);
  db.exec("INSERT INTO practice_news VALUES('sample','2026-12-22','0','{}',0)");
  db.exec(sql);
  assert.deepEqual(schema(),before);
  assert.equal(db.prepare('SELECT id FROM practice_news').get().id,'sample');
  assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'13');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
});
test('Local readiness report distinguishes build success from launch clearance',()=>{
 for(const strict of [false,true]){
  const result=spawnSync(process.execPath,['scripts/readiness.mjs',...(strict?['--require-launch']:[])],{encoding:'utf8'});
  assert.equal(result.status,strict?1:0,result.stderr);
  assert.match(result.stdout,/NOT CLEARED FOR LAUNCH/);
 }
});
