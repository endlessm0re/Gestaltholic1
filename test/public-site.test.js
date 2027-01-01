import {checkProduction} from '../scripts/public-release.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleRequest} from '../src/worker.js';

const origins=['https://gestaltholic.com','https://www.gestaltholic.com'];
const open={ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_PUBLIC_SITE_ENABLED:'true'};
const ready={PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_BOOKING_ENABLED:'true',GOOGLE_CLIENT_ID:'fixture',
  GOOGLE_CLIENT_SECRET:'fixture',AUTH_RATE_LIMIT_SECRET:'fixture-'.repeat(5),DB:{prepare(){throw Error('No DB access expected')}}};
function request(path,options={},method='GET',origin=origins[0]){
  return handleRequest(new Request(origin+path,{method}),{...open,...options});
}
const ASSETS={fetch(r){
  return new Response(readFileSync(new URL('../public'+new URL(r.url).pathname,import.meta.url)));
}};

test('redesign needs both explicit switches and an approved production origin',async()=>{
  for(const origin of origins){
    for(const key of ['PRODUCTION_PUBLIC_SITE_ENABLED','PUBLIC_LEGAL_APPROVED']){
      for(const value of ['false',undefined,true,'TRUE']){
        const env={[key]:value};
        assert.equal((await request('/services',env,'GET',origin)).status,503);
        assert.equal((await request('/practice.js',env,'GET',origin)).status,503);
        const home=await request('/',env,'GET',origin);
        assert.equal(home.status,key==='PUBLIC_LEGAL_APPROVED'?503:200);
        assert.doesNotMatch(await home.text(),/practice\.js/);
      }
    }
    assert.equal((await request('/services',{},'GET',origin)).status,200);
  }
  for(const origin of ['https://other.test','http://gestaltholic.com','https://gestaltholic.com.example.test'])
    assert.equal((await request('/',{},'GET',origin)).status,503);
  assert.equal((await request('/',{ENVIRONMENT:'unknown'})).status,503);
  assert.ok(['locked','public-only','google-only','admin-schedule','customer-booking'].includes(checkProduction()));
});

test('public production HTML is independent of the demo and works without auth in three languages',async()=>{
  for(const [lang,name,notice] of [['en','Nata Mamuladze','temporarily unavailable'],['ka','ნატა მამულაძე','დროებით მიუწვდომელია'],['ru','Ната Мамуладзе','временно недоступна']]){
    for(const path of ['/','/services','/services/','/services.html']){
      const page=await request(path+'?lang='+lang);
      assert.equal(page.status,200);
      const html=await page.text();
      assert.ok(html.includes('<html lang="'+lang+'">')&&!html.includes(name)&&html.includes(notice));
      assert.ok(html.includes('<span>Gestaltholic</span>'));
      for(const place of {ka:['პლეხანოვი','ვაკე'],en:['Plekhanovi','Vake'],ru:['Плеханови','Ваке']}[lang]) assert.ok(html.includes(place));
      assert.match(html,/mailto:gestaltholic@gmail\.com/);
      assert.doesNotMatch(html,/undefined|demo-note|data-cms|adminModal|testimonials|790|60\+|firebase|booking\.js|booking\.html|i18n\.js|tel:|instagram|newsSection|contact@gesthaltholik|<script>| style=/i);
      assert.match(html,/theme-switch/);
      assert.doesNotMatch(page.headers.get('Content-Security-Policy'),/unsafe-inline|https:/);
      if(path!=='/')for(const value of ['75 GEL','130 GEL','60 GEL','18','24','5–8'])assert.ok(html.includes(value));
      for(const [,link] of html.matchAll(/href="(\/[^"]*)"/g)){
        const response=await request(link,{ASSETS});
        assert.equal(response.status,200,link);
        if(link.includes('#'))assert.ok((await response.text()).includes('id="'+link.split('#')[1]+'"'));
      }
    }
  }
  assert.match(await (await request('/?lang=%3Cbad%3E')).text(),/<html lang="ka">/);
});

test('public CSS, fonts and artwork load independently, private and demo assets stay closed',async()=>{
  const html=await (await request('/')).text();
  const css=await (await request('/appearance.css',{ASSETS})).text();
  const fonts=[...css.matchAll(/url\('([^']+)'\)/g)].map(m=>m[1]);
  assert.equal(fonts.length,7);
  for(const path of [...fonts,...Array.from(html.matchAll(/src="([^"]+)"/g),m=>m[1])]){
    assert.equal((await request(path,{ASSETS})).status,200);
  }
  for(const path of ['/main.js','/booking.js','/i18n.js','/policies.html','/admin-design.css','/booking-server.js',
    '/booking-client.js','/admin/','/admin-dashboard.css','/account/','/api/admin/me','/api/booking/slots','/type/other.woff']){
    assert.equal((await request(path)).status,503,path);
  }
  const fallback={ASSETS:{fetch:()=>new Response('demo',{headers:{'Content-Type':'text/html'}})}};
  assert.equal((await request('/practice.js',fallback)).status,404);
});

test('pages and assets reject writes, support HEAD and preserve language redirects',async()=>{
  for(const path of ['/','/index.html','/services','/services/','/services.html','/practice.js','/appearance.css']){
    assert.equal((await request(path,{},'POST')).status,405);
    const r=await request(path,{ASSETS},'HEAD');
    assert.equal(r.body,null);
    assert.equal(r.status,path==='/index.html'?308:200);
  }
  assert.equal((await request('/index.html?lang=ru')).headers.get('Location'),'/?lang=ru');
});

test('booking links require configuration and lead only to transformed customer pages',async()=>{
  for(const change of [{DB:null},{PRODUCTION_BOOKING_ENABLED:'false'},{PRODUCTION_AUTH_ENABLED:'false'}]){
    assert.doesNotMatch(await (await request('/',{...ready,...change})).text(),/href="\/booking.html"/);
  }
  for(const path of ['/','/services'])assert.match(await (await request(path,ready)).text(),/href="\/booking\.html"/);
  for(const path of ['/booking.html','/booking']){
    const assets={fetch(r){return r.url.endsWith('.html') ? Response.redirect(origins[0]+'/booking',308) : new Response(readFileSync('public/booking.html'))}};
    const page=await request(path,{...ready,ASSETS:assets});
    assert.equal(page.status,200);
    const html=await page.text();
    assert.match(html,/booking-client.js/);
    assert.doesNotMatch(html,/booking-server|booking-optimistic/);
    assert.equal((await request(path)).status,503);
  }
});
