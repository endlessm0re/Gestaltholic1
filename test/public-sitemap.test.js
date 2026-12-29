import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRequest} from '../src/worker.js';

const env = {ENVIRONMENT:'production', PRODUCTION_PUBLIC_SITE_ENABLED:'true', PUBLIC_LEGAL_APPROVED:'true'};
const origin = 'https://gestaltholic.com';
const send = (method='GET', host=origin, config=env) =>
  handleRequest(new Request(host+'/sitemap.xml?ref=ignored', {method}), config);

test('Sitemap lists exactly the six canonical public URLs on either host', async () => {
  for (const host of [origin, 'https://www.gestaltholic.com']) {
    const response = await send('GET', host);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^application\/xml/);
    const xml = await response.text();
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.endsWith('</urlset>'));
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
    assert.equal(urls.length, 6);
    for (const path of ['/', '/services']) for (const lang of ['ka','en','ru']) {
      const url = origin+path+'?lang='+lang;
      assert.ok(urls.includes(url));
      const page = await handleRequest(new Request(url), env);
      assert.ok((await page.text()).includes(`rel="canonical" href="${url}"`));
    }
  }
});

test('Sitemap supports HEAD and rejects writes', async () => {
  const head = await send('HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.match(head.headers.get('content-type'), /^application\/xml/);
  for (const method of ['POST','PUT','DELETE','PATCH']) {
    const response = await send(method);
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
  }
});

test('Sitemap remains unavailable outside approved public origins and settings', async () => {
  for (const key of Object.keys(env)) {
    const response = await send('GET', origin, {...env, [key]:'false'});
    assert.notEqual(response.status, 200);
  }
  assert.notEqual((await send('GET','https://example.org')).status, 200);
});
