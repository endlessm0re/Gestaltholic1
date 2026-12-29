import { copy } from './public-copy.js';

// Render only the practice pages. Never fetch or filter demo HTML.
const pages = new Set(['/', '/index.html', '/services', '/services/', '/services.html']);
const assets = new Set([
  '/style.css', '/garden.css', '/appearance.css', '/appearance.js',
  '/practice.css', '/practice.js', '/circle_people_transparent.png',
  '/type/Lora_400Regular.woff', '/type/Lora_400Regular_Italic.woff',
  '/type/NotoSansGeorgian-Bold.woff', '/type/NotoSansGeorgian-Regular.woff',
  '/type/NotoSerifGeorgian-Regular.woff', '/type/Nunito_400Regular.woff', '/type/Nunito_700Bold.woff'
]);
export const isPublicPagePath = path => pages.has(path);
export const isPublicAssetPath = path => assets.has(path);
const names={ka:'ქართული',en:'English',ru:'Русский'};
const skip={ka:'მთავარ შინაარსზე გადასვლა',en:'Skip to main content',ru:'Перейти к основному содержанию'};
const types = [['individual','indiv',75], ['couples','couples',130], ['group','group',60]];
const themeSwitch = `<button class="theme-switch" type="button" hidden aria-pressed="false" aria-label="მუქი რეჟიმი">
<svg aria-hidden="true" viewBox="0 0 24 24" class="night-icon"><path d="M20.8 13.8A9.1 9.1 0 0 1 10.2 3.2a9 9 0 1 0 10.6 10.6Z"/></svg>
<svg aria-hidden="true" viewBox="0 0 24 24" class="day-icon"><circle cx="12" cy="12" r="4.45"/><path d="M12 1.8v2.3m0 15.8v2.3M1.8 12h2.3m15.8 0h2.3M4.8 4.8l1.6 1.6m11.2 11.2 1.6 1.6M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6"/></svg>
</button>`;

function home(t, lang, action) {
  return `<section class="hero-section"><div class="container hero-grid">
    <div class="hero-content">
      <div class="hero-badge-wrap"><span class="hero-badge">${t.hero_badge}</span></div>
      <h1 class="hero-title">${t.hero_title}</h1>
      <p class="hero-subtitle">${t.hero_subtitle}</p>
      <div class="hero-cta-group">${action}</div>
      <p class="signature">${t.name}</p>
    </div>
    <div class="hero-visual-card">
      <div class="circle-illustration-container"><div class="circle-backdrop"></div>
        <img class="circle-art" src="/circle_people_transparent.png" fetchpriority="high" alt="">
      </div>
      <div class="visual-card-modalities">${types.map(([id,key]) =>
        `<a class="modality-chip ${id}" href="/services?lang=${lang}#${id}">${t['service_'+key+'_title']}</a>`).join('')}</div>
    </div>
  </div></section>
  <section class="container practice-section">
    <div class="practice-intro"><span class="section-tag">${t.pillars_tag}</span>
    <h2 class="section-title">${t.pillars_title}</h2><p>${t.pillars_subtitle}</p></div>
    <div class="philosophy-grid">${[1,2,3,4].map(i => `<article class="philosophy-card">
      <h3>${t['pillar'+i+'_title']}</h3><p>${t['pillar'+i+'_desc']}</p></article>`).join('')}</div>
  </section>`;
}

function services(t, action) {
  return `<section class="container practice-section">
    <div class="practice-intro"><span class="page-badge">${t.name}</span>
      <h1 class="page-title">${t.services}</h1><p>${t.adults}</p></div>
    <div class="modalities-grid">${types.map(([id,key,price]) => `
      <article class="modality-card ${id}" id="${id}">
        <h2 class="card-title">${t['service_'+key+'_title']}</h2>
        <p class="card-desc">${t['service_'+key+'_desc']}</p>
        <div class="card-pricing"><span class="price-amount">${price} GEL</span>
        ${id==='group' ? `<span class="price-duration">${t.per}</span>` : ''}</div>
        <div class="modality-card-actions">${action}</div>
      </article>`).join('')}</div>
    <div class="practice-policy"><h2>${t.terms}</h2><p>${t.policy}</p><p>${t.payment}</p></div>
  </section>`;
}

function publicMetadata(t, lang, path) {
  const link = code => `https://gestaltholic.com${path}?lang=${code}`;
  const text = path === '/' ? t.hero_subtitle :
    [t.service_indiv_title, t.service_couples_title, t.service_group_title, t.adults].join(' · ');
  const description = text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const alternates = Object.keys(names).map(code =>
    `<link rel="alternate" hreflang="${code}" href="${link(code)}">`);
  return `<meta name="description" content="${description}">
    <link rel="canonical" href="${link(lang)}">
    ${alternates.join('\n    ')}
    <link rel="alternate" hreflang="x-default" href="${link('ka')}">`;
}

export function productionPublicHtml(url, bookingReady) {
  const language = url.searchParams.get('lang');
  const lang = ['ka','en','ru'].includes(language) ? language : 'ka';
  const t = copy[lang];
  const isHome = url.pathname === '/';
  const here = isHome ? '/' : '/services';
  const booking = bookingReady ? `<a class="btn-pill btn-sage" href="/booking.html">${t.book}</a>` : '';
  const action = booking || `<p class="booking-note">${t.unavailable}</p>`;
  return `<!doctype html><html lang="${lang}"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Gestaltholic</title>
    ${publicMetadata(t, lang, here)}
    <script src="/practice.js"></script><script src="/appearance.js"></script>
    <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/appearance.css">
    <link rel="stylesheet" href="/garden.css"><link rel="stylesheet" href="/practice.css">
    </head><body>
    <a class="practice-skip" href="#practice-content">${skip[lang]}</a>
    <header class="site-nav"><div class="container practice-nav">
      <a class="brand-logo" href="/?lang=${lang}"><span class="brand-icon"></span>Gestaltholic</a>
      <nav><a class="nav-link" ${isHome?'aria-current="page"':''} href="/?lang=${lang}">${t.home}</a>
      <a class="nav-link" ${isHome?'':'aria-current="page"'} href="/services?lang=${lang}">${t.services}</a>
      <a class="nav-link" href="#contact">${t.contact}</a></nav>
      <div class="header-tools"><div class="languages" role="group" aria-label="${t.language}">
      ${Object.entries({ka:'ქარ',en:'EN',ru:'RU'}).map(([code,label]) =>
        `<a lang="${code}" aria-label="${names[code]}" hreflang="${code}" ${lang===code?'aria-current="true"':''} href="${here}?lang=${code}">${label}</a>`).join('')}
      </div>${themeSwitch}</div>
    </div></header>
    <main id="practice-content" tabindex="-1">${isHome ? home(t,lang,booking || `<a class="btn-pill btn-sage" href="/services?lang=${lang}">${t.services} →</a>`) : services(t,action)}
    ${isHome ? `<div class="container practice-end"><p>${t.adults}</p>${action}</div>` : ''}</main>
    <footer class="site-footer" id="contact"><div class="container practice-footer">
      <div><h2><span>${t.name}</span></h2>
        <a href="mailto:gestaltholic@gmail.com">gestaltholic@gmail.com</a></div>
      <section class="practice-places">
        <h3><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 1 1 18 0Z"/><circle cx="12" cy="10" r="3"/></svg>${t.locations}</h3>
        <ul><li>${t.plekhanovi}</li><li>${t.vake}</li></ul>
      </section>
      <div class="practice-legal"><a href="/privacy?lang=${lang}">${t.privacy}</a><a href="/terms?lang=${lang}">${t.terms}</a></div>
    </div></footer></body></html>`;
}
