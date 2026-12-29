import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/schedule-entry.js';

const env = {
  ...JSON.parse(readFileSync('wrangler.jsonc')).vars,
  GOOGLE_CLIENT_ID:'fixture', GOOGLE_CLIENT_SECRET:'fixture',
  AUTH_RATE_LIMIT_SECRET:'x'.repeat(36), DB:{prepare(){throw Error('offline');}}
};
const origin = 'https://gestaltholic.com';
const send = (path, method, config=env, host=origin) =>
  worker.fetch(new Request(host+path, {method}), config);

for (const method of ['GET','HEAD']) {
  test(method+' allows indexing of the six canonical public URLs', async () => {
    for (const path of ['/','/services']) for (const lang of ['ka','en','ru']) {
      const url = path+'?lang='+lang;
      const r = await send(url,method);
      assert.equal(r.status,200);
      assert.equal(r.headers.get('x-robots-tag'),null);
      assert.ok(r.headers.has('content-security-policy'));
      const body = await r.text();
      if (method==='HEAD') assert.equal(body,'');
      else {
        assert.ok(body.includes('rel="canonical" href="'+origin+url+'"'));
        assert.doesNotMatch(body,/<meta[^>]*noindex/i);
      }
    }
  });

  test(method+' keeps other pages, aliases and extra parameters excluded', async () => {
    for (const path of ['/','/services','/privacy','/terms','/account/','/admin/',
      '/services/?lang=en','/services.html?lang=en','/?lang=de','/?lang=en&ref=x',
      '/?lang=ka&lang=en','/sitemap.xml','/unknown']) {
      const r = await send(path,method);
      assert.match(r.headers.get('x-robots-tag') || '',/noindex/,path);
    }
    for (const r of [
      await send('/?lang=en',method,env,'https://www.gestaltholic.com'),
      await send('/?lang=en',method,{...env,PUBLIC_LEGAL_APPROVED:'false'}),
      await send('/?lang=en',method,{...env,PRODUCTION_PUBLIC_SITE_ENABLED:'false'}),
      await send('/?lang=en',method,{...env,ENVIRONMENT:'staging'})
    ]) assert.match(r.headers.get('x-robots-tag') || '',/noindex/);
  });
}
