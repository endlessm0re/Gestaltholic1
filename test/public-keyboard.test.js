import test from 'node:test';
import assert from 'node:assert/strict';
import {productionPublicHtml} from '../src/public-site.js';
import {enhance} from '../src/discovery.js';

const labels = {
  ka: 'მთავარ შინაარსზე გადასვლა',
  en: 'Skip to main content',
  ru: 'Перейти к основному содержанию'
};
for (const page of ['/', '/services']) {
  for (const [lang, label] of Object.entries(labels)) {
    test('Public keyboard navigation ' + page + ' ' + lang, async () => {
      const url = new URL(page + '?lang=' + lang, 'https://example.org');
      const html = productionPublicHtml(url, false);
      const enhanced = await enhance(new Request(url),
        new Response(html, {headers: {'Content-Type':'text/html'}}));
      for (const body of [html, await enhanced.text()]) {
        assert.deepEqual(body.match(/<title>.*?<\/title>/gs), ['<title>Gestaltholic</title>']);
        assert.ok(body.split('<body>')[1].trimStart().startsWith(
          '<a class="practice-skip" href="#practice-content">' + label + '</a>'));
        assert.equal(body.match(/href="#practice-content"/g)?.length, 1);
        assert.equal(body.match(/id="practice-content"/g)?.length, 1);
        assert.match(body, /<main id="practice-content" tabindex="-1">/);
        for (const name of ['ქართული','English','Русский']) {
          assert.equal(body.split('aria-label="' + name + '"').length, 2);
        }
      }
    });
  }
}
