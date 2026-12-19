import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import worker from '../src/worker.js';
import {LEGAL_DOCUMENT_ARCHIVE,LEGAL_DOCUMENT_ARCHIVE_HASHES,LEGAL_DOCUMENT_VERSIONS,legalDocumentContent,legalDocumentSnapshot} from '../src/prelaunch.js';
const origins=['https://gestaltholic.com','https://www.gestaltholic.com'];
const env={ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',DB:{prepare(){throw Error('DB must not be used');}},ASSETS:{fetch(){throw Error('assets must not be used');}}};
const req=(origin,path,method='GET')=>new Request(origin+path,{method});
const sha256=async content=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content))).toString('hex');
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
test('draft legal terms include confirmed prices, age and attendance policies without inventing unresolved terms',()=>{
 const expected={
  ka:[/ნატა მამულაძე/,/ინდივიდუალური სესია — 75 ლარი/,/წყვილის სესია — 130 ლარი/,/ჯგუფური სესია — 60 ლარი/,/18 წლის ან უფროსი/,/არანაკლებ 24 საათით ადრე/,/ვალდებულია გადაიხადოს/,/გადატანის ვადები/,/გადახდის მეთოდები/],
  en:[/Nata Mamuladze/,/individual session — 75 GEL/,/couples session — 130 GEL/,/group session — 60 GEL/,/aged 18 or older/,/at least 24 hours’ advance notice/,/required to pay/,/Rescheduling deadlines/,/payment methods/],
  ru:[/Ната Мамуладзе/,/индивидуальная — 75 GEL/,/парная — 130 GEL/,/групповая — 60 GEL/,/от 18 лет/,/не менее чем за 24 часа/,/обязаны оплатить/,/Сроки переноса/,/способы оплаты/]
 };
 for(const [language,patterns] of Object.entries(expected)){
  const content=legalDocumentContent('terms',language,'booking-terms-draft-v2');
  for(const pattern of patterns)assert.match(content,pattern,`${language}: ${pattern}`);
 }
});
test('current group terms describe preferred attendance, strict capacity and no automatic cancellation in every language',()=>{
 assert.equal(LEGAL_DOCUMENT_VERSIONS.terms,'booking-terms-draft-v5');
 const expected={
  ka:[/60 ლარი თითო მონაწილეზე/,/სასურველი ზომაა 5–8 მონაწილე/,/მკაცრი მაქსიმუმია 8/,/ავტომატურად არ გაუქმდება ან გადაიდება/,/გადახდის მეთოდები/,/თანხის დაბრუნების წესები/],
  en:[/60 GEL per participant/,/preferred group size is 5–8 participants/,/strict maximum of eight/,/will not be automatically cancelled or postponed/,/Payment methods and refund rules/],
  ru:[/60 GEL за участника/,/Предпочтительный размер группы — 5–8 человек/,/строгий максимум — восемь/,/не будет автоматически отменена или перенесена/,/Способы оплаты и правила возврата/]
 };
 for(const [language,patterns] of Object.entries(expected)){
  const content=legalDocumentContent('terms',language);
  for(const pattern of patterns)assert.match(content,pattern,`${language}: ${pattern}`);
 }
 assert.match(legalDocumentContent('terms','en','booking-terms-draft-v3'),/No rule is specified for a group that does not reach five participants/);
});
test('booking and service interfaces explain the preferred group size and strict maximum in all languages',()=>{
 const client=readFileSync(new URL('../public/booking-client.js',import.meta.url),'utf8');
 const local=readFileSync(new URL('../public/booking-server.js',import.meta.url),'utf8');
 const services=readFileSync(new URL('../public/i18n.js',import.meta.url),'utf8');
 for(const source of [client,local]){
  assert.match(source,/სასურველი ჯგუფის ზომაა 5–8 მონაწილე/);
  assert.match(source,/Preferred group size: 5–8 participants/);
  assert.match(source,/Предпочтительный размер группы — 5–8 участников/);
  assert.match(source,/მაქსიმუმი მკაცრად 8 მონაწილეა/);
  assert.match(source,/strict maximum is eight|strict maximum: eight/);
  assert.match(source,/строгий максимум — восемь/);
 }
 assert.match(services,/სასურველი ზომაა 5–8 მონაწილე/);
 assert.match(services,/preferred size is 5–8/i);
 assert.match(services,/Предпочтительный размер — 5–8 человек/);
 assert.match(services,/გადაიდება/);
 assert.match(services,/cancelled or postponed/);
 assert.match(services,/не отменят и не перенесут автоматически/);
});
test('immutable legal archives retrieve exact versioned content by accepted hash in all languages',async()=>{
 for(const [document,versions] of Object.entries(LEGAL_DOCUMENT_ARCHIVE)){
  for(const [version,languages] of Object.entries(versions)){
   for(const language of ['ka','en','ru']){
    const snapshot=legalDocumentSnapshot(document,language,version);
    assert.ok(snapshot);
    assert.equal(snapshot.sha256,LEGAL_DOCUMENT_ARCHIVE_HASHES[document][version][language]);
    assert.equal(await sha256(snapshot.content),snapshot.sha256);
    const params=new URLSearchParams({document,version,language,sha256:snapshot.sha256});
    const archived=await worker.fetch(req(origins[0],`/api/legal-document?${params}`),env);
    assert.equal(archived.status,200);
    assert.deepEqual(await archived.json(),snapshot);
    const page=await worker.fetch(req(origins[0],`/${document}?lang=${language}&version=${version}&sha256=${snapshot.sha256}`),env);
    assert.equal(page.status,200);
    const html=await page.text();
    assert.match(html,new RegExp(`name="legal-document-version" content="${version}"`));
    assert.match(html,new RegExp(`name="legal-document-sha256" content="${snapshot.sha256}"`));
    for(const [,text] of JSON.parse(snapshot.content).sections)assert.ok(html.includes(text));
    for(const targetLanguage of ['ka','en','ru']){
     const targetHash=LEGAL_DOCUMENT_ARCHIVE_HASHES[document][version][targetLanguage];
     assert.ok(html.includes(`href="/${document}?lang=${targetLanguage}&amp;version=${version}&amp;sha256=${targetHash}"`));
    }
   }
  }
 }
});
test('legal archive refuses unknown versions, mismatched hashes, and in-memory overwrites',async()=>{
 const params=new URLSearchParams({
  document:'privacy',version:'privacy-draft-v1',language:'en',sha256:'0'.repeat(64)
 });
 assert.equal((await worker.fetch(req(origins[0],`/api/legal-document?${params}`),env)).status,404);
 params.set('sha256',LEGAL_DOCUMENT_ARCHIVE_HASHES.privacy['privacy-draft-v1'].en);
 params.set('version','privacy-draft-v999');
 assert.equal((await worker.fetch(req(origins[0],`/api/legal-document?${params}`),env)).status,404);
 assert.equal((await worker.fetch(req(origins[0],'/privacy?lang=en&version=privacy-draft-v999'),env)).status,404);
 const closed={...env,PUBLIC_LEGAL_APPROVED:'false'};
 params.set('version','privacy-draft-v1');
 params.set('sha256',LEGAL_DOCUMENT_ARCHIVE_HASHES.privacy['privacy-draft-v1'].en);
 assert.equal((await worker.fetch(req(origins[0],`/api/legal-document?${params}`),closed)).status,404);
 assert.throws(()=>{LEGAL_DOCUMENT_ARCHIVE.privacy['privacy-draft-v1'].en[0][1]='overwritten';},TypeError);
 assert.equal(await sha256(legalDocumentContent('privacy','en','privacy-draft-v1')),LEGAL_DOCUMENT_ARCHIVE_HASHES.privacy['privacy-draft-v1'].en);
});
test('prelaunch pages refuse writes and HEAD has no body',async()=>{for(const path of ['/','/privacy','/terms']){const r=await worker.fetch(req(origins[0],path,'POST'),env);assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET, HEAD');const h=await worker.fetch(req(origins[0],path,'HEAD'),env);assert.equal(h.status,200);assert.equal(await h.text(),'');}});
test('publication never unlocks old assets, demo, customer APIs, administrator APIs or other origins',async()=>{for(const origin of origins){for(const path of ['/account/','/booking','/booking.html','/index.html','/policies.html','/booking.js','/admin-dashboard.js','/api/auth/google/start','/api/auth/google/callback','/api/booking/slots','/privacy/extra','/terms/extra','/prelaunch','/privacy%2f','/Privacy','/booking-server.js'])assert.equal((await worker.fetch(req(origin,path),env)).status,503,path);for(const path of ['/admin/','/api/admin/access-check','/api/booking/admin/create-range'])assert.equal((await worker.fetch(req(origin,path),env)).status,503,path);}for(const origin of ['https://another.example','http://gestaltholic.com'])assert.equal((await worker.fetch(req(origin,'/privacy'),env)).status,503);assert.equal((await worker.fetch(req(origins[0],'/privacy'),{...env,ENVIRONMENT:'local'})).status,503);});
test('local legal preview is labeled and does not replace the existing local home',async()=>{const e={...env,ENVIRONMENT:'local',PUBLIC_LEGAL_APPROVED:'false',ASSETS:{fetch:async()=>new Response('existing home')}};const origin='http://127.0.0.1:8787';for(const path of ['/prelaunch','/privacy','/terms']){const r=await worker.fetch(req(origin,path+'?lang=en'),e);assert.equal(r.status,200);assert.match(await r.text(),/Local draft/);}assert.equal(await (await worker.fetch(req(origin,'/'),e)).text(),'existing home');});
test('unrecognized language cannot inject markup and defaults to Georgian',async()=>{const r=await worker.fetch(req(origins[0],'/privacy?lang=%3Cscript%3E'),env);assert.match(await r.text(),/<html lang="ka">/);});

test('current policy translations cover bank transfers, disruptions and calendar retention',()=>{
 assert.equal(LEGAL_DOCUMENT_VERSIONS.privacy,'privacy-draft-v4');
 for(const [language,bank,emergency,period] of [
  ['ka',/საბანკო გადარიცხვით/,/მიწისძვრა/,/12 კალენდარული/],
  ['en',/bank transfer/,/earthquakes/,/12 calendar/],
  ['ru',/банковск/i,/землетрясение/,/12 календарн/]
 ]){
  const terms=legalDocumentSnapshot('terms',language).content;
  assert.match(terms,bank);
  assert.match(terms,emergency);
  assert.match(legalDocumentSnapshot('privacy',language).content,period);
 }
});
