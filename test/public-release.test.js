import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { privateGates, reviewDigest, validateRelease } from '../scripts/public-release.mjs';
import { handleRequest } from '../src/worker.js';
import { publicVersions } from '../src/information-pages.js';
import { LEGAL_DOCUMENT_VERSIONS,legalDocumentSnapshot } from '../src/prelaunch.js';

const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
const locked={PUBLIC_LEGAL_APPROVED:'false',PRODUCTION_PUBLIC_SITE_ENABLED:'false'};
const open={PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_PUBLIC_SITE_ENABLED:'true'};
const candidate=(changes={})=>({...config,main:'src/worker.js',vars:{...config.vars,PRODUCTION_BOOKING_ENABLED:'false',...open,PRODUCTION_AUTH_ENABLED:'false',PRODUCTION_ADMIN_ENABLED:'false',...changes}});
const reviewed={approved:true,sha256:reviewDigest()};
const origins=['https://gestaltholic.com','https://www.gestaltholic.com'];
const request=(origin,path,method='GET',extra={})=>handleRequest(new Request(origin+path,{method}),{
  ...candidate().vars,...extra
});

test('release accepts only locked or explicitly reviewed public-only settings',()=>{
 assert.equal(validateRelease(candidate(locked),null),'locked');
 assert.equal(validateRelease(candidate(),reviewed),'public-only');
 for(const review of [undefined,{...reviewed,approved:false},{...reviewed,approved:'true'},{...reviewed,sha256:'0'.repeat(64)}]){
  assert.throws(()=>validateRelease(candidate(),review),/approval/);
 }
 for(const gate of Object.keys(open)){
  for(const value of [undefined,false,true,'false','TRUE','1']){
   assert.throws(()=>validateRelease(candidate({[gate]:value}),reviewed),/flags/);
  }
 }
 for(const gate of privateGates){
  for(const value of ['true',false,undefined]){
   assert.throws(()=>validateRelease(candidate({[gate]:value}),reviewed),/locked/);
  }
 }
 for(const change of [{workers_dev:true},{preview_urls:true},{routes:[]},{assets:{...config.assets,run_worker_first:false}}]){
  assert.throws(()=>validateRelease({...candidate(),...change},reviewed));
 }
});

test('public-only pages display the site notices in three languages and keep booking drafts private',async()=>{
 for(const origin of origins)for(const lang of ['ka','en','ru']){
  for(const page of ['privacy','terms']){
   const path='/'+page+'?lang='+lang;
   const response=await request(origin,path);
   assert.equal(response.status,200);
   const html=await response.text();
   const snapshot=legalDocumentSnapshot(page,lang,publicVersions[page]);
   assert.ok(html.includes(snapshot.sha256));
   assert.ok(html.includes('lang="'+lang+'"'));
   assert.match(html,/gestaltholic@gmail\.com/);
   if(page==='privacy')assert.match(html,/Cloudflare[\s\S]*Gmail/);
   assert.doesNotMatch(html,/draft-v|<script|<form|Resend|<iframe/);
   for(const [,href] of html.matchAll(/href="(\/[^"]*)"/g)){
    const target=href.replaceAll('&amp;','&');
    assert.equal((await request(origin,target)).status,200,target);
   }
   const draft=legalDocumentSnapshot(page,lang,LEGAL_DOCUMENT_VERSIONS[page]);
   assert.equal((await request(origin,path+'&version='+draft.version+'&sha256='+draft.sha256)).status,404);
   assert.equal((await request(origin,path+'&sha256=bad')).status,404);
   assert.equal((await request(origin,path+'&version='+snapshot.version+'&version='+draft.version)).status,404);
   assert.equal((await request(origin,path,'HEAD')).body,null);
   assert.equal((await request(origin,path,'POST')).status,405);
   const params=new URLSearchParams({document:page,language:lang,version:draft.version,sha256:draft.sha256});
   assert.equal((await request(origin,'/api/legal-document?'+params)).status,404);
  }
 }
});

test('both hosts keep accounts, payments, bookings, webhooks and demo files closed with credentials present',async()=>{
 let touches=0;
 const unexpected=()=>{touches++;throw Error('Unexpected binding access');};
 const env={DB:{prepare:unexpected},MEDIA:{get:unexpected},ASSETS:{fetch:unexpected},
  GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',AUTH_RATE_LIMIT_SECRET:'x'.repeat(64),
  AUTH_OTP_SECRET:'y'.repeat(64),RESEND_API_KEY:'fixture',RESEND_WEBHOOK_SECRET:'fixture'};
 for(const origin of origins){
  for(const path of ['/','/services','/services.html','/privacy','/terms']){
   assert.equal((await request(origin,path,'GET',env)).status,200);
  }
  for(const path of ['/booking','/booking.html','/account/','/admin/','/api/auth/status','/api/booking/snapshot',
   '/api/booking/admin/privacy/retention-review','/admin-dashboard.js','/booking-client.js','/booking.js',
   '/community.html','/policies.html','/i18n.js','/main.js']){
   assert.equal((await request(origin,path,'GET',env)).status,503,path);
  }
  for(const path of ['/api/booking/admin/resolve','/api/booking/create','/api/auth/email/start','/api/webhooks/resend']){
   assert.ok([404,503].includes((await request(origin,path,'POST',env)).status),path);
  }
 }
 assert.equal(touches,0);
});
