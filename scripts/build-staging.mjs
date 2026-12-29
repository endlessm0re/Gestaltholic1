// Isolate origin and identity changes from the checksum-reviewed production modules.
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const config=JSON.parse(readFileSync('wrangler.staging.jsonc','utf8'));
assert.equal(config.name,'gestaltholic-staging');
assert.equal(config.main,'src/staging-entry.js');
assert.equal(config.vars.ENVIRONMENT,'staging');
assert.deepEqual(config.routes,[{pattern:'staging.gestaltholic.com',custom_domain:true}]);
assert.deepEqual(config.d1_databases,[{binding:'DB',database_name:'gestaltholic-staging-db',
 database_id:'2e899aa4-78b2-49ea-be77-529236befe2a',migrations_dir:'migrations'}]);
assert.deepEqual(config.r2_buckets,[{binding:'MEDIA',bucket_name:'gestaltholic-staging-media',jurisdiction:'eu'}]);
assert.deepEqual(config.assets,{directory:'./public',binding:'ASSETS',run_worker_first:true});
assert.deepEqual(config.triggers,{crons:['*/5 * * * *']});
assert.equal(config.workers_dev,false);
assert.equal(config.preview_urls,false);
assert.equal(config.vars.STAGING_ACCESS_AUDIENCE,'e4777024467eb8e677b8e700405b82754d278250eac73d788ba20ee95c67ba7a');
const host='https://staging.gestaltholic.com';
function once(source,before,after){
 assert.equal(source.split(before).length,2,'Review staging adaptation for '+before);
 return source.replace(before,after);
}
mkdirSync('.staging-app',{recursive:true});
for(const file of readdirSync('src')){
 if(!file.endsWith('.js')||file.startsWith('staging-'))continue;
 let code=readFileSync('src/'+file,'utf8').replaceAll('\r\n','\n');
 if(file==='access.js')code=once(code,"['https://gestaltholic.com','https://www.gestaltholic.com']",JSON.stringify([host]));
 if(file==='auth.js'){
  const start=code.indexOf('const productionCallbacks = new Map([');
  const end=code.indexOf('\n]);',start);
  assert.ok(start>=0&&end>start);
  code=code.slice(0,start)+'const productionCallbacks = new Map([["'+host+'","'+host+'/api/auth/google/callback"]]);'+code.slice(end+4);
  code=once(code,'if (!isProductionEmail(googleIdentity.email)) return bad();',
   'if (!isProductionEmail(googleIdentity.email) || !env.testUsers.has(googleIdentity.email.toLowerCase())) return bad();');
  code=once(code,"if (!user) return bad();\n          return redirect('/account/',",
   "if (!user) return bad();\n          return redirect(env.afterGoogle?.(user) || '/account/',");
  code=once(code,'if (!account) return null;', 'if (!account || !env.testUsers.has(account.email.toLowerCase())) return null;');
 }
 // Staging has no public webhook behind Access. Keep production webhook requirements intact.
 if(file==='notifications.js'){
  code=once(code,"if(!webhookSecretBytes(e.RESEND_WEBHOOK_SECRET))throw Error('Production notification webhook secret is not configured');",
   "if(typeof e.stagingAllowed!=='function'||typeof mockFetch!=='function')return {processed:0};");
  code=once(code,'SELECT n.id,n.appointment_id,n.slot_id','SELECT n.id,n.created_at,n.appointment_id,n.slot_id');
  code=once(code,'current_slot_id,s.starts_at\n','current_slot_id,s.starts_at,s.ends_at\n');
  code=once(code,'const message=previewMessage(n);\n  try{',
   "const message=e.stagingMessage(n,previewMessage(n));\n  try{");
  code=once(code,'if(!n||!notificationStillValid(n,t)){',
   "if(!n||!notificationStillValid(n,t)||!e.stagingAllowed(n,n.audience==='customer'?n.customer_email:n.recipient_email)){");
 }
 // Adapt metadata and sitemap URLs only. Keep the indexing allowlist production-only.
 if(file==='public-site.js'||file==='worker.js')code=once(code,'https://gestaltholic.com',host);
 writeFileSync('.staging-app/'+file,code);
}
