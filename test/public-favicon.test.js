import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleRequest} from '../src/schedule-entry.js';

const env = {ENVIRONMENT:'production', PRODUCTION_PUBLIC_SITE_ENABLED:'true', PUBLIC_LEGAL_APPROVED:'true'};
const send = (method, config=env, path='/favicon.ico') =>
  scheduleRequest(new Request('https://gestaltholic.com'+path, {method}), config);

test('Public favicon requests return no content and preserve exclusions', async () => {
  for (const method of ['GET','HEAD']) {
    const response = await send(method);
    assert.equal(response.status, 204);
    assert.equal(response.body, null);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  }
});

test('Favicon handling rejects writes and stays behind public release gates', async () => {
  const write = await send('POST');
  assert.equal(write.status, 405);
  assert.equal(write.headers.get('Allow'), 'GET, HEAD');
  for (const key of ['PRODUCTION_PUBLIC_SITE_ENABLED','PUBLIC_LEGAL_APPROVED']) {
    assert.equal((await send('GET', {...env, [key]:'false'})).status, 503);
  }
  assert.notEqual((await send('GET', env, '/favicon.ico/')).status, 204);
});
