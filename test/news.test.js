import test from 'node:test';
import assert from 'node:assert/strict';
import {newsFixture,example,headers} from '../scripts/news-fixture.mjs';
const publish='/admin/news/publish';
test('News gates, administrator session, Access and request origin',async()=>{
 const {send,env}=await newsFixture();
 for(const extra of [{Cookie:''},{'Cf-Access-Jwt-Assertion':''},{Origin:'https://example.org'},{'X-News':''}])
  assert.equal((await send(publish,example,{headers:{...headers,...extra}})).status,403);
 assert.equal((await send('/admin/news',undefined,{headers:{Cookie:''}})).status,403);
 delete env.PRODUCTION_NEWS_ENABLED;
 assert.notEqual((await send(publish,example,{headers})).status,201);
 assert.doesNotMatch(await (await send('/')).text(),/#newsSection/);
});
test('Translated cards, escaped text, public image and removal',async()=>{
 const {send,files}=await newsFixture();
 for(const patch of [{day:'2026-02-30'},{enTitle:''},{photo:'abc',kaAlt:'a',enAlt:'a',ruAlt:'a'},{ruText:'x'.repeat(1501)}])
  assert.equal((await send(publish,{...example,...patch},{headers})).status,400);
 const data={...example,photo:'/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5/ooooA//2Q==',kaAlt:'ა',enAlt:'A',ruAlt:'А',enText:'<script>alert(1)</script>'};
 assert.equal((await send(publish,data,{headers})).status,201);
 for(const l of ['ka','en','ru']){
  const page=await (await send('/?lang='+l,undefined,{headers:{Cookie:'','Cf-Access-Jwt-Assertion':''}})).text();
  assert.ok(page.includes(example[l+'Title']));
  assert.ok(page.includes('#newsSection'));
  if(l==='en')assert.match(page,/&lt;script&gt;/);
  assert.ok((await (await send('/admin/news?lang='+l)).text()).includes('id="newsForm"'));
 }
 const id=[...files.keys()][0].split('/')[1].split('.')[0];
 assert.equal((await send('/news-image/'+id)).status,200);
 assert.equal((await send('/admin/news/remove',{id},{headers})).status,204);
 assert.equal(files.size,0);
 assert.equal((await send('/news-image/'+id)).status,404);
 assert.doesNotMatch(await (await send('/?lang=en')).text(),/Open meeting/);
});
test('The news container overrides the legacy orange gradient in both themes',async()=>{
 const {send}=await newsFixture();
 const html=await (await send('/?lang=ka')).text();
 assert.match(html,/<main\b[^>]*>[\s\S]*<section class="section container" id="newsSection"/);
 const css=await (await send('/practice.css')).text();
 assert.match(css,/main #newsSection\.section\s*\{[^}]*background:\s*none;/);
});
