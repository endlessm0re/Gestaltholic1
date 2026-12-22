import test from 'node:test';
import assert from 'node:assert/strict';
import {appointmentFixture} from '../scripts/appointment-fixture.mjs';
import {enhance} from '../src/discovery.js';
test('Public discovery metadata and keyboard navigation preserve release headers',async()=>{
  const {send}=await appointmentFixture();
  for(const page of ['/','/services'])for(const lang of ['ka','en','ru']){
    const r=await send(page+'?lang='+lang+'&ref=private');
    assert.equal(r.status,200);
    const html=await r.text();
    assert.ok(html.includes('rel="canonical" href="https://gestaltholic.com'+page+'?lang='+lang+'"'));
    assert.equal(html.match(/rel="alternate"/g)?.length,4);
    assert.match(html,/name="description" content="[^"]+"/);
    assert.match(html,/href="#practice-content"/);
    assert.match(html,/id="practice-content" tabindex="-1"/);
    assert.match(html,/aria-label="ქართული"/);
    assert.match(r.headers.get('x-robots-tag')||'',/noindex/);
    assert.ok(r.headers.has('content-security-policy'));
  }
  const css=await (await send('/practice.css')).text();
  assert.match(css,/practice-skip:focus/);
  assert.match(css,/prefers-reduced-motion/);
});
test('Private routes and unsuccessful responses stay untouched',async()=>{
  for(const path of ['/account/','/admin/','/booking','/api/auth/status','/']){
    const r=new Response('test',{status:path==='/'?403:200,headers:{'content-type':'text/html'}});
    assert.equal(await enhance(new Request('https://gestaltholic.com'+path),r),r);
  }
});
