import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {checkProduction} from './public-release.mjs';
import {scheduleFixture} from './schedule-fixture.mjs';

const hosts=['https://gestaltholic.com','https://www.gestaltholic.com'];
const callbacks=hosts.map(base=>base+'/api/auth/google/callback');
function same(items,expected,label){
 if(!Array.isArray(items)||items.length!==expected.length||!expected.every(v=>items.includes(v)))
  throw Error('Check '+label+' against the production list. Do not include development or Access callbacks.');
}
export function checkClient(client){
 if(!client||typeof client!=='object'||Object.keys(client).some(k=>!['redirect_uris','javascript_origins'].includes(k)))
  throw Error('Use only redirect_uris and optional javascript_origins. Never supply a credentials file.');
 same(client.redirect_uris,callbacks,'redirect URIs');
 if(client.javascript_origins!==undefined&&client.javascript_origins?.length!==0)same(client.javascript_origins,hosts,'origins');
 if(client.javascript_origins!==undefined&&!Array.isArray(client.javascript_origins))throw Error('Invalid origins');
}
export async function verify(){
 const stage=checkProduction();
 assert.ok(stage);
 const {send,env,sql}=await scheduleFixture();
 try{
  const seen=new Set();
  for(const base of hosts){
   const get=path=>send(path,undefined,{base,headers:{Cookie:'','Cf-Access-Jwt-Assertion':''}});
   for(const lang of ['ka','en','ru'])for(const path of ['/','/privacy','/terms','/account/']){
    const r=await get(path+'?lang='+lang);
    assert.equal(r.status,200,path);
    const html=await r.text();
    assert.ok(html.includes('lang="'+lang+'"'),path);
    if(path==='/account/')assert.ok(html.includes('/api/auth/google/start'));
   }
   for(let n=0;n<2;n++){
    const r=await get('/api/auth/google/start');
    assert.equal(r.status,303);
    const url=new URL(r.headers.get('location')),q=url.searchParams;
    assert.equal(url.origin+url.pathname,'https://accounts.google.com/o/oauth2/v2/auth');
    for(const [key,val] of Object.entries({redirect_uri:base+'/api/auth/google/callback',scope:'openid email',response_type:'code',code_challenge_method:'S256',client_id:env.GOOGLE_CLIENT_ID}))
     assert.ok(q.getAll(key).length===1&&q.get(key)===val,key);
    for(const key of ['state','nonce','code_challenge']){
     const value=q.get(key);
     assert.ok(value&&q.getAll(key).length===1&&!seen.has(value),key);
     seen.add(value);
    }
    for(const key of ['client_secret','code_verifier','access_token','refresh_token','access_type'])assert.ok(!q.has(key),key);
    for(const flag of ['Secure','HttpOnly','SameSite=Lax'])assert.ok(r.headers.get('set-cookie')?.includes(flag),flag);
   }
  }
 }finally{sql.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 await verify();
 console.log('Offline schedule fixture and release checks passed. Expected customer callbacks',...callbacks);
 if(process.argv[2]){
  let data;
  try{data=JSON.parse(readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));}
  catch{throw Error('Cannot read redacted settings JSON');}
  checkClient(data);
  console.log('Supplied callback settings match.');
 }
 console.log('Google console status, deployed credentials and real sign-in remain manual checks.');
}
