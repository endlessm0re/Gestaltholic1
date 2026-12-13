import test from 'node:test';import assert from 'node:assert/strict';import worker from '../src/worker.js';
import {LEGAL_DOCUMENT_VERSIONS,legalDocumentContent} from '../src/prelaunch.js';
const origins=['https://gestaltholic.com','https://www.gestaltholic.com'];
const env={ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',DB:{prepare(){throw Error('DB must not be used');}},ASSETS:{fetch(){throw Error('assets must not be used');}}};
const req=(origin,path,method='GET')=>new Request(origin+path,{method});
test('prelaunch approval is explicit and fails closed on both domains',async()=>{for(const origin of origins)for(const flag of [undefined,'false',true,'TRUE','1'])for(const path of ['/','/privacy','/terms'])assert.equal((await worker.fetch(req(origin,path),{...env,PUBLIC_LEGAL_APPROVED:flag})).status,503);});
test('approved prelaunch pages are multilingual, self-contained and do not access DB or assets',async()=>{for(const origin of origins)for(const lang of ['ka','en','ru'])for(const path of ['/','/privacy','/terms']){const r=await worker.fetch(req(origin,path+'?lang='+lang),env);assert.equal(r.status,200);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);const body=await r.text();assert.match(body,new RegExp('<html lang="'+lang+'"'));assert.match(body,/href="\/privacy(?:\?lang=[a-z]+)?"/);assert.match(body,/href="\/terms(?:\?lang=[a-z]+)?"/);assert.doesNotMatch(body,/<script|<form|<iframe|Local draft/);}});
test('privacy draft accurately describes OAuth, email-code sign-in, opt-in notices and Resend in every translation',async()=>{
 const expected={
  ka:[/openid email/,/10 წუთი/,/ნაგულისხმევად გამორთულია/,/მკაფიო თანხმობის/,/რეალური წერილები არ იგზავნება/,/რეალური ადგილები/],
  en:[/openid email/,/expires after 10 minutes/,/off by default/,/explicitly opt in/,/do not send real emails/,/processing locations/],
  ru:[/openid email/,/10 минут/,/по умолчанию отключены/,/явного согласия/,/реальные письма не отправляются/,/фактические места обработки/]
 };
 for(const [lang,patterns] of Object.entries(expected)){
  const r=await worker.fetch(req(origins[0],'/privacy?lang='+lang),env),body=await r.text();
  assert.match(body,/Resend/);assert.match(body,new RegExp('name="legal-document-version" content="'+LEGAL_DOCUMENT_VERSIONS.privacy+'"'));
  for(const pattern of patterns)assert.match(body,pattern,`${lang}: ${pattern}`);
 }
});
test('privacy and booking terms publish explicit language-specific draft versions',async()=>{
 for(const [path,key] of [['/privacy','privacy'],['/terms','terms']])for(const lang of ['ka','en','ru']){
  const body=await (await worker.fetch(req(origins[0],path+'?lang='+lang),env)).text();
  assert.match(body,new RegExp('name="legal-document-version" content="'+LEGAL_DOCUMENT_VERSIONS[key]+'"'));
  const content=legalDocumentContent(key,lang);
  assert.ok(content.includes(LEGAL_DOCUMENT_VERSIONS[key]));assert.ok(content.includes(`"language":"${lang}"`));
 }
 assert.notEqual(legalDocumentContent('terms','ka'),legalDocumentContent('terms','ru'));
});
test('prelaunch pages refuse writes and HEAD has no body',async()=>{for(const path of ['/','/privacy','/terms']){const r=await worker.fetch(req(origins[0],path,'POST'),env);assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET, HEAD');const h=await worker.fetch(req(origins[0],path,'HEAD'),env);assert.equal(h.status,200);assert.equal(await h.text(),'');}});
test('publication never unlocks old assets, demo, customer APIs, administrator APIs or other origins',async()=>{for(const origin of origins){for(const path of ['/account/','/booking','/booking.html','/index.html','/policies.html','/booking.js','/admin-dashboard.js','/api/auth/google/start','/api/auth/google/callback','/api/booking/slots','/privacy/extra','/terms/extra','/prelaunch','/privacy%2f','/Privacy','/booking-server.js'])assert.equal((await worker.fetch(req(origin,path),env)).status,503,path);for(const path of ['/admin/','/api/admin/access-check','/api/booking/admin/create-range'])assert.equal((await worker.fetch(req(origin,path),env)).status,503,path);}for(const origin of ['https://another.example','http://gestaltholic.com'])assert.equal((await worker.fetch(req(origin,'/privacy'),env)).status,503);assert.equal((await worker.fetch(req(origins[0],'/privacy'),{...env,ENVIRONMENT:'local'})).status,503);});
test('local legal preview is labeled and does not replace the existing local home',async()=>{const e={...env,ENVIRONMENT:'local',PUBLIC_LEGAL_APPROVED:'false',ASSETS:{fetch:async()=>new Response('existing home')}};const origin='http://127.0.0.1:8787';for(const path of ['/prelaunch','/privacy','/terms']){const r=await worker.fetch(req(origin,path+'?lang=en'),e);assert.equal(r.status,200);assert.match(await r.text(),/Local draft/);}assert.equal(await (await worker.fetch(req(origin,'/'),e)).text(),'existing home');});
test('unrecognized language cannot inject markup and defaults to Georgian',async()=>{const r=await worker.fetch(req(origins[0],'/privacy?lang=%3Cscript%3E'),env);assert.match(await r.text(),/<html lang="ka">/);});
