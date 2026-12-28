import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkTargets} from '../scripts/production-targets.mjs';
import {comparison} from '../scripts/compare-policies.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
test('Production rejects staging bindings, Access, extra build hooks and cron drift',()=>{
 const p=read('wrangler.jsonc'),s=read('wrangler.staging.jsonc');
 checkTargets(p);
 for(const key of ['d1_databases','r2_buckets','build'])assert.throws(()=>checkTargets({...p,[key]:s[key]}));
 for(const change of [{ACCESS_AUDIENCE:s.vars.STAGING_ACCESS_AUDIENCE},{STAGING_TEST_EMAILS:'x'},{ACCESS_ADMIN_EMAILS:'other'}])
  assert.throws(()=>checkTargets({...p,vars:{...p.vars,...change}}));
 for(const change of [{assets:{...p.assets,run_worker_first:false}},{triggers:{crons:[]}},{env:{}},
  {d1_databases:[...p.d1_databases,...s.d1_databases]}])assert.throws(()=>checkTargets({...p,...change}));
});
test('Offline comparison includes both policies in three languages without executable content',()=>{
 const html=comparison();
 assert.equal(html.match(/<summary>A ·/g).length,6);
 assert.equal(html.match(/SHA-256 [a-f0-9]{64}/g).length,6);
 assert.equal(html.match(/C · Local preview replacement/g).length,6);
 assert.doesNotMatch(html,/<script|<iframe|<form/i);
});
