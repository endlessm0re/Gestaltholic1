import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {googleRequest} from '../src/google-entry.js';
import {googleDigest,validateGoogleRelease,privateGates,reviewDigest} from '../scripts/public-release.mjs';
const config=JSON.parse(readFileSync('wrangler.jsonc'));
const candidate={...config,main:'src/google-entry.js',vars:{...config.vars,PRODUCTION_BOOKING_ENABLED:'false',PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_ADMIN_ENABLED:'false'}};
const env={...candidate.vars,GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',AUTH_RATE_LIMIT_SECRET:'x'.repeat(36),DB:{prepare(){throw Error('offline');}}};
const get=(path,e=env,host='gestaltholic.com',method='GET')=>googleRequest(new Request('https://'+host+path,{method}),e);
test('Google release requires a matching checksum and keeps other features off',()=>{
  const site={approved:true,sha256:reviewDigest()},review=JSON.parse(readFileSync('google-review.json'));
  assert.deepEqual(review,{sha256:googleDigest()});
  assert.equal(validateGoogleRelease(candidate,site,review),'google-only');
  for(const r of [null,{}, {sha256:'old'}])assert.throws(()=>validateGoogleRelease(candidate,site,r));
  assert.throws(()=>validateGoogleRelease(candidate,null,review));
  for(const gate of privateGates.slice(1))assert.throws(()=>validateGoogleRelease({...candidate,vars:{...candidate.vars,[gate]:'true'}},site,review));
});
test('Public navigation, Google account and revised notices render in three languages on both domains',async()=>{
  for(const host of ['gestaltholic.com','www.gestaltholic.com'])for(const lang of ['ka','en','ru']){
    for(const path of ['/','/services','/services/','/services.html','/privacy','/terms','/account/']){
      const r=await get(path+'?lang='+lang,env,host);
      assert.equal(r.status,200,path);
      const text=await r.text();
      assert.ok(text.includes('lang="'+lang+'"'));
      assert.ok(text.includes('/account/?lang='+lang),path);
      assert.doesNotMatch(text,/href="\/(booking|admin)|account\/account.js|\/api\/auth\/email/);
      if(path==='/account/')assert.match(text,/\/api\/auth\/google\/start/);
      if(path==='/privacy')assert.match(text,/Google/);
    }
  }
});
test('Private routes, old drafts, unsupported hosts and malformed configurations stay closed',async()=>{
  for(const path of ['/admin/','/booking','/account/account.js','/api/auth/email/start','/api/booking/snapshot','/privacy?version=privacy-draft-v4','/api/legal-document'])
    assert.ok((await get(path)).status>=400,path);
  assert.equal((await get('/account/',env,'unknown.example')).status,503);
  for(const key of ['GOOGLE_CLIENT_ID','AUTH_RATE_LIMIT_SECRET','PRODUCTION_AUTH_ENABLED',...privateGates.slice(1)]){
    const e={...env,[key]:undefined};
    assert.ok((await get('/account/',e)).status>=400);
    assert.doesNotMatch(await (await get('/',e)).text(),/\/account\//);
  }
  assert.equal((await get('/api/auth/status')).status,503);
  assert.equal(await (await get('/account/',env,'gestaltholic.com','HEAD')).text(),'');
});

import {runInNewContext} from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';
test('Account UI clears identity on page hide, reloads the session and confirms logout',async()=>{
  const handlers={},nodes={};
  const listen=(name,callback)=>{handlers[name]=callback;};
  const el=id=>nodes[id]??={addEventListener:listen,dataset:{loggedOut:'done',failed:'failed'}};
  let user={email:'demo@example.test'};
  const requests=[];
  runInNewContext(readFileSync('public/account/google-only.js','utf8'),{
    URL,location:{href:'https://gestaltholic.com/account/?lang=en'},
    window:{addEventListener:listen},
    document:{getElementById:el,documentElement:{lang:'en'},addEventListener:listen},
    async fetch(path,options){
      requests.push([path,options.method]);
      if(path==='/api/auth/logout'){user=null;return Response.json({ok:true});}
      return Response.json({user,environment:'production',google:true});
    }
  });
  await tick();
  assert.equal(nodes.identity.textContent,user.email);
  handlers.pagehide();
  assert.equal(nodes.identity.textContent,'');
  handlers.pageshow({persisted:true});
  await tick();
  assert.equal(nodes.signed.hidden,false);
  await handlers.click();
  assert.deepEqual(requests.at(-2),['/api/auth/logout','POST']);
  assert.equal(nodes.signin.hidden,false);
  assert.equal(nodes.signed.hidden,true);
  assert.equal(nodes.identity.textContent,'');
  assert.equal(nodes.status.textContent,'done');
});
